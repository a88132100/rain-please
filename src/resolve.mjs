import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clips } from './catalog.mjs';
import { sha, card, wave } from './library.mjs';

// Treat a cue as one label. This is deliberately not a general Knolo expression parser.
// NFKC accepts half-width kana and composes dakuten. Never strip voicing marks.
export function labelOf(value) {
  if (typeof value !== 'string' || value.length > 96 || /[\p{C}\u2028\u2029]/u.test(value))
    throw Error('Expected a single short cue label');
  const label = value.normalize('NFKC').toLowerCase().trim().replace(/ +/g, ' ');
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ]{0,47}$/u.test(label))
    throw Error('Unsupported cue label');
  return label;
}
export const queryFor = (label) => 'sound "' + labelOf(label) + '"';
export const labelsFor = (label) =>
  clips.filter((c) => c.labels.map(labelOf).includes(labelOf(label)));

export function inspect(content, base) {
  const id = /^Clip ID = ([a-z]+)$/m.exec(content)?.[1];
  const clip = clips.find((c) => c.id === id);
  assert(clip, 'Not a catalog card');
  const digest = /^SHA256 = ([0-9a-f]{64})$/m.exec(content)?.[1];
  assert(digest, 'Missing audio hash');
  // Both source and WAV locations are chosen from a local allow-list. Never follow
  // a path or a command supplied by a search hit.
  const expected =
    'source: cards/' +
    id +
    '/SKILL.md\nlocator: lines 1-10\n\n' +
    card(clip, digest).trimEnd();
  assert.equal(content, expected, 'Retrieved card differs from the catalog');
  const audio = readFileSync(wave(id, base));
  assert.equal(sha(audio), digest, 'WAV mismatch for ' + id);
  return { id, sha256: digest, labels: clip.labels, edit: clip.edit };
}

export function decide({ label, query, match, candidates }) {
  label = labelOf(label);
  if (query !== queryFor(label)) return { status: 'unsafe-query' };
  if (match !== 'all') return { status: 'no-exact-hit' };
  const expected = labelsFor(label)
    .map((c) => c.id)
    .sort();
  const exact = candidates.filter((c) => c.labels.some((l) => labelOf(l) === label));
  if (!expected.length) return { status: 'not-a-label' };
  // Cross-check the full local catalog to catch truncated results and homonyms.
  const found = exact.map((c) => c.id).sort();
  if (expected.length !== found.length || expected.some((id, i) => id !== found[i]))
    return { status: 'incomplete' };
  if (exact.length !== 1) return { status: 'ambiguous', choices: expected };
  const { id, sha256, objectId, edit } = exact[0];
  return { status: 'ready', id, objectId, file: 'wav/' + id + '.wav', sha256, edit };
}

// Return the decision with the ordered MCP hits, including useful negative evidence.
export async function search(call, pack, value, { raw = false, base } = {}) {
  const label = labelOf(value);
  const query = raw ? 'sound ' + label : queryFor(label);
  const { hits, receipts } = await call('knolo_search', { query, imageIds: ['foley'] });
  assert.equal(receipts.length, 1);
  const { receiptId, match, stateRoot, imageId } = receipts[0];
  assert.equal(stateRoot, pack.pin.stateRoot);
  assert.equal(imageId, 'foley');
  assert.match(receiptId, /^qr_[a-f0-9]{24}$/);
  const candidates = [];
  for (const hit of hits) {
    assert.equal(hit.stateRoot, stateRoot);
    assert.equal(hit.receiptId, receiptId);
    assert.equal(hit.imageId, imageId);
    assert.equal(hit.match, match);
    const { objectId } = hit;
    const got = await call('knolo_get', { imageId, objectId, stateRoot });
    assert.equal(got.objectId, objectId);
    assert.equal(got.stateRoot, stateRoot);
    assert.equal(got.imageId, imageId);
    candidates.push({ ...inspect(got.content, base), objectId });
  }
  const decision = decide({ label, query, match, candidates });
  return {
    label,
    query,
    match,
    receiptId,
    hits: candidates.map(({ id, objectId }) => ({ id, objectId })),
    decision,
  };
}
