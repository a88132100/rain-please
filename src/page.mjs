import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { home, json } from './mount.mjs';
import { clips } from './catalog.mjs';
import { textOf, wave, sha, packAt } from './library.mjs';
import { landscape } from './art.mjs';

function waveform(bytes, columns = 120) {
  const pcm = (bytes.length - 44) / 2;
  return Array.from({ length: columns }, (_, i) => {
    const lo = Math.floor((i * pcm) / columns),
      hi = Math.floor(((i + 1) * pcm) / columns);
    let peak = 0;
    for (let k = lo; k < hi; k++)
      peak = Math.max(peak, Math.abs(bytes.readInt16LE(44 + 2 * k)));
    return Math.max(2, Math.round(96 * (peak / 23197) ** 0.68));
  });
}
const pack = packAt(),
  proof = join(home, 'proof');
const data = {
  pin: pack.pin,
  image: readFileSync(pack.image, 'base64'),
  clips: clips.map((c) => {
    const bytes = readFileSync(wave(c.id));
    const digest = /^SHA256 = ([0-9a-f]{64})$/m.exec(readFileSync(textOf(c.id), 'utf8'))[1];
    assert.equal(sha(bytes), digest);
    return { ...c, digest, wav: bytes.toString('base64'), points: waveform(bytes) };
  }),
  runs: json(join(proof, 'runs.json')),
};
assert.equal(
  data.runs.bare.hits[0].id,
  'crow',
  'Update cover art if the bare result changes'
);
assert.equal(data.runs.rain.decision.id, 'rain');
for (const [name, row] of Object.entries(data.runs)) {
  const bytes = readFileSync(join(proof, name + '.receipt.json'));
  const cite = json(join(proof, name + '.cite.json'));
  const verified = json(join(proof, name + '.verify.json'));
  assert.equal(verified.ok, true);
  assert.equal(verified.receiptId, row.receiptId);
  assert.equal(cite.bundleSha256, 'sha256-' + sha(bytes));
  assert.equal(cite.pack.byteSha256, data.pin.sha256);
  row.file = bytes.toString('base64');
  row.digest = sha(bytes);
}
const read = (file) => readFileSync(join(home, 'web', file), 'utf8');
const page = read('shell.html')
  .replace('/*SHEET*/', () => read('style.css'))
  .replace('%%CROW%%', () => landscape('crow'))
  .replace('%%RAIN%%', () => landscape('rain'))
  .replace('/*APP*/', () => read('app.js'))
  .replace('%%DATA%%', () => JSON.stringify(data).replaceAll('<', '\\u003c'));
const path = join(home, 'index.html');
if (process.argv.includes('--check')) {
  assert.equal(
    sha(readFileSync(path)),
    sha(page),
    'Rebuild the listener with npm run page'
  );
  console.log('Self-contained page matches the 13 WAVs, V5 image and 5 bundles.');
} else writeFileSync(path, page);
