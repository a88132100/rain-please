import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clips } from '../src/catalog.mjs';
import { isolated, home, json } from '../src/mount.mjs';
import { labelOf, queryFor, labelsFor, inspect, decide } from '../src/resolve.mjs';
import { sha, wave, packAt, checkPack, put, textOf } from '../src/library.mjs';
import { prove } from '../src/proof.mjs';

const proof = join(home, 'proof');
const runs = json(join(proof, 'runs.json'));
const pack = packAt();
const fixture = join(proof, 'rain.receipt.json');

test('natural spelling and width normalize but voicing is retained', () => {
  assert.equal(labelOf('ｶﾞﾗｽ'), 'ガラス');
  assert.equal(labelOf('カ\u3099ラス'), 'ガラス');
  assert.notEqual(labelOf('ガラス'), labelOf('カラス'));
  assert.equal(queryFor('  WOod    steps  '), 'sound "wood steps"');
  assert.equal(queryFor('雨'), 'sound "雨"');
  assert.equal(labelsFor('ﾄﾞｱ')[0].id, 'door');
});
test('no query fragments or path syntax', () => {
  for (const value of [
    '',
    'ＯＲ＂',
    '" OR "雨',
    'a\u2028b',
    '雨\u0000',
    'a\tb',
    '\n',
    '雨\u200b',
    '../sound',
    'x'.repeat(49),
    '“雨”',
    false,
    undefined,
  ])
    assert.throws(() => queryFor(value));
});
test('raw all, partial, prose-only, ambiguous, truncated and duplicate hits never select a WAV', () => {
  function choose(label, candidates, match = 'all', query = queryFor(label)) {
    const decision = decide({ label, candidates, match, query });
    assert(!('file' in decision));
    return decision.status;
  }
  const rain = labelsFor('雨'),
    steps = labelsFor('足音');
  assert.equal(choose('雨', rain, 'all', 'sound 雨'), 'unsafe-query');
  assert.equal(choose('雨', rain, 'partial'), 'no-exact-hit');
  assert.equal(choose('window', rain), 'not-a-label');
  assert.equal(choose('足音', steps), 'ambiguous');
  assert.equal(choose('足音', steps.slice(0, 1)), 'incomplete');
  assert.equal(choose('雨', [...rain, ...rain]), 'incomplete');
  assert.equal(choose('雨', []), 'incomplete');
});
test('all 13 distinct WAVs have a correct card, PCM16 header, finite headroom and silent end points', () => {
  const sums = new Set();
  for (const { id, duration } of clips) {
    const bytes = readFileSync(wave(id));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 16), 'WAVEfmt ');
    assert.equal(bytes.readUInt32LE(4), bytes.length - 8);
    assert.equal(bytes.readUInt16LE(20), 1);
    assert.equal(bytes.readUInt16LE(22), 1);
    assert.equal(bytes.readUInt32LE(24), 48000);
    assert.equal(bytes.readUInt16LE(34), 16);
    assert.equal(bytes.readUInt32LE(40), bytes.length - 44);
    assert.equal(bytes.length, 44 + Math.round(48000 * duration) * 2);
    let peak = 0;
    for (let p = 44; p < bytes.length; p += 2)
      peak = Math.max(peak, Math.abs(bytes.readInt16LE(p)));
    assert(peak > 21000 && peak < 24000, id);
    assert.equal(bytes.readInt16LE(44), 0);
    assert.equal(bytes.readInt16LE(bytes.length - 2), 0);
    const hash = sha(bytes);
    assert(readFileSync(textOf(id), 'utf8').includes('SHA256 = ' + hash));
    sums.add(hash);
  }
  assert.equal(sums.size, 13);
});
test('a swapped WAV fails even when the card is intact. An unexpected file path also fails', async () => {
  await isolated(async ({ root }) => {
    mkdirSync(join(root, 'wav'));
    const content =
      'source: cards/rain/SKILL.md\nlocator: lines 1-10\n\n' +
      readFileSync(textOf('rain'), 'utf8').trimEnd();
    assert.equal(inspect(content).id, 'rain');
    writeFileSync(wave('rain', root), readFileSync(wave('crow')));
    assert.throws(() => inspect(content, root), /WAV mismatch/);
    assert.throws(
      () => inspect(content.replace('wav/rain.wav', '../other.wav')),
      /differs/
    );
  });
});
test('real CLI refuses a modified image and a changed receipt', async () => {
  await isolated(async ({ root, cli }) => {
    const badImage = join(root, 'bad.v5'),
      badReceipt = join(root, 'bad.json');
    const bytes = readFileSync(pack.image);
    bytes[Math.floor(bytes.length / 2)] ^= 1;
    writeFileSync(badImage, bytes);
    assert.throws(() => checkPack(cli, { ...pack, image: badImage }));
    const bundle = json(fixture);
    bundle.receipt.query = 'sound "風"';
    put(badReceipt, bundle);
    for (const verb of ['verify', 'cite']) {
      assert.throws(() => cli('receipt', verb, badReceipt, '--pack', pack.image));
      assert.throws(() => cli('receipt', verb, fixture, '--pack', badImage));
    }
    const out = join(root, 'refused.json');
    assert.throws(() =>
      cli('receipt', 'cite', badReceipt, '--pack', pack.image, '--out', out)
    );
    assert.equal(existsSync(out), false);
  });
});
test('a genuine receipt for another query cannot be substituted, even with a copied receipt id', async () => {
  await isolated(async ({ cli }) => {
    const other = { ...runs.bare, receiptId: runs.rain.receiptId };
    assert.throws(() => prove(cli, pack, fixture, other), /sound/);
    const wrong = { ...runs.rain, hits: runs.bare.hits };
    assert.throws(() => prove(cli, pack, fixture, wrong));
  });
});
