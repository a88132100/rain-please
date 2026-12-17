import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { json } from './mount.mjs';
import { sha } from './library.mjs';

export const cases = [
  ['bare', '雨', true, 'unsafe-query'],
  ['rain', '雨', false, 'ready'],
  ['steps', '足音', false, 'ambiguous'],
  ['snow', '雪', false, 'no-exact-hit'],
  ['prose', 'window', false, 'not-a-label'],
];
export function receiptPath(dir, name) {
  return join(dir, name + '.receipt.json');
}
export function exportFor(cli, config, row, path) {
  cli('receipt', 'export', row.receiptId, '--config', config, '--out', path);
}
export function prove(cli, pack, path, row) {
  const verify = cli('receipt', 'verify', path, '--pack', pack.image);
  const cite = cli('receipt', 'cite', path, '--pack', pack.image);
  const v = JSON.parse(verify),
    c = JSON.parse(cite),
    b = json(path);
  assert.equal(v.ok, true);
  assert.equal(v.integrity, 'record-and-replay');
  assert.equal(v.decision, 'allow');
  assert.equal(v.principal, 'box:reader');
  assert.equal(v.byteSha256, pack.pin.sha256);
  assert.equal(v.stateRoot, pack.pin.stateRoot);
  assert.equal(c.version, 'knolo-verified-answer-v1');
  assert.equal(c.pack.byteSha256, pack.pin.sha256);
  assert.equal(c.pack.stateRoot, pack.pin.stateRoot);
  assert.equal(c.bundleSha256, 'sha256-' + sha(readFileSync(path)));
  // A valid receipt for a different request, even on this pack, must not pass.
  const r = b.receipt;
  assert.equal(r.imageId, 'foley');
  assert.equal(r.query, row.query);
  assert.equal(r.receiptId, row.receiptId);
  assert.equal(v.receiptId, row.receiptId);
  assert.equal(r.match, row.match);
  assert.equal(r.hitCount, row.hits.length);
  assert.deepEqual(
    r.returned.map((h) => h.objectId),
    row.hits.map((h) => h.objectId)
  );
  if (row.decision.status === 'ready') {
    assert(
      row.hits.some((h) => h.id === row.decision.id && h.objectId === row.decision.objectId)
    );
  }
  return { verify, cite };
}
