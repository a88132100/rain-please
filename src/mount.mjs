import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

export const home = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = (tool, command) =>
  join(home, 'node_modules', '@knolo', tool, 'bin', command + '.mjs');
export const json = (path) => JSON.parse(readFileSync(path, 'utf8'));

// Keep every Knolo process away from the host's ordinary home, memory, config and audit folders.
export async function isolated(fn) {
  const root = mkdtempSync(join(tmpdir(), 'crow-'));
  const env = { HOME: root, USERPROFILE: root, TMPDIR: root, TMP: root, TEMP: root };
  for (const key of ['SystemRoot', 'WINDIR', 'PATH', 'LANG'])
    if (process.env[key]) env[key] = process.env[key];
  const options = { cwd: root, env };
  function run(file, ...args) {
    return execFileSync(process.execPath, [file, ...args], {
      ...options,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30000,
    });
  }
  const cli = (...args) => run(bin('cli', 'knolo'), ...args);
  const box = (...args) => run(bin('box', 'knolo-box'), ...args);
  function build(input) {
    const config = join(root, 'box.config.json');
    const managed = join(root, 'managed');
    mkdirSync(managed);
    box(
      'init',
      '--config',
      config,
      '--skills',
      resolve(input),
      '--managed-skills',
      managed,
      '--agent',
      'foley'
    );
    box('build', '--config', config);
    const base = join(root, '.knolo', 'box');
    return {
      image: join(base, 'skills.v5'),
      policy: join(base, 'policy.json'),
      pin: json(join(base, 'pins.json')).scopes.skills,
    };
  }
  async function mount({ image, policy, pin }, use) {
    const config = join(root, 'knolo-mcp.json');
    const audit = join(root, 'audit');
    mkdirSync(audit);
    cli(
      'mount',
      'add',
      'sha256:' + pin.sha256,
      '--path',
      image,
      '--policy',
      policy,
      '--config',
      config,
      '--id',
      'foley',
      '--agent',
      'editor',
      '--audit-dir',
      audit
    );
    const server = spawn(process.execPath, [bin('mcp', 'knolo-mcp'), '--config', config], {
      ...options,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let errors = '',
      sequence = 0;
    server.stderr.setEncoding('utf8').on('data', (str) => (errors += str));
    const lines = createInterface({ input: server.stdout, crlfDelay: Infinity })[
      Symbol.asyncIterator
    ]();
    const stopped = new Promise((resolve) => server.once('close', resolve));
    function send(method, params, id) {
      server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    }
    async function request(method, params) {
      const id = ++sequence;
      const timer = setTimeout(() => server.kill(), 20000);
      try {
        send(method, params, id);
        for (;;) {
          const { value, done } = await lines.next();
          if (done) throw Error('MCP exited or timed out. ' + errors);
          const reply = JSON.parse(value);
          if (reply.id !== id) continue;
          if (reply.error || reply.result?.isError)
            throw Error(JSON.stringify(reply.error || reply.result.content));
          return reply.result;
        }
      } finally {
        clearTimeout(timer);
      }
    }
    try {
      const hello = await request('initialize', {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'rain-please', version: '1.0.0' },
      });
      assert.equal(hello.protocolVersion, '2025-11-25');
      send('notifications/initialized', {});
      const call = async (name, args) =>
        (await request('tools/call', { name, arguments: args })).structuredContent;
      return await use({ config, audit, call });
    } finally {
      server.stdin.end();
      const timeout = setTimeout(() => server.kill(), 2000);
      await stopped;
      clearTimeout(timeout);
    }
  }
  try {
    return await fn({ root, cli, build, mount });
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 });
  }
}
