import { copyFileSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { home, isolated, json } from './mount.mjs';
import { checkPack, writeCards, rebuild, put } from './library.mjs';
import { cases, receiptPath, exportFor, prove } from './proof.mjs';
import { search } from './resolve.mjs';

await isolated(async (ops) => {
  const { root, cli, mount } = ops;
  writeCards();
  const pack = rebuild(ops);
  checkPack(cli, pack);
  const output = join(home, 'pack'),
    proof = join(home, 'proof');
  mkdirSync(output, { recursive: true });
  mkdirSync(proof, { recursive: true });
  const runs = {};
  await mount(pack, async ({ config, call }) => {
    for (const [name, label, raw, status] of cases) {
      const row = await search(call, pack, label, { raw });
      assert.equal(row.decision.status, status, name);
      const bundle = receiptPath(root, name);
      exportFor(cli, config, row, bundle);
      const { verify, cite } = prove(cli, pack, bundle, row);
      const text = readFileSync(bundle, 'utf8');
      assert(!/AppData|\\Users\\|\/Users\/|\/home\/|\/tmp\//i.test(text));
      copyFileSync(bundle, receiptPath(proof, name));
      writeFileSync(join(proof, name + '.verify.json'), verify);
      writeFileSync(join(proof, name + '.cite.json'), cite);
      const terms = json(bundle).receipt.queryResult.plan.textQuery.terms;
      runs[name] = { ...row, terms };
      console.log(
        row.query,
        row.match,
        row.hits.map((h) => h.id).join(','),
        row.decision.status
      );
    }
  });
  copyFileSync(pack.image, join(output, 'sounds.v5'));
  copyFileSync(pack.policy, join(output, 'policy.json'));
  const { sha256, stateRoot } = pack.pin;
  put(join(output, 'pin.json'), { sha256, stateRoot });
  put(join(proof, 'runs.json'), runs);
  console.log('Local image SHA256', sha256);
});
await import('./page.mjs');
