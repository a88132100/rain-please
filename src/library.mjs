import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { clips } from './catalog.mjs';
import { home, json } from './mount.mjs';

export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const put = (path, value) =>
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
export function card(clip, digest) {
  return [
    '# Sound / ' + clip.id,
    'Clip ID = ' + clip.id,
    'Labels = ' + clip.labels.join(' | '),
    'File = wav/' + clip.id + '.wav',
    'SHA256 = ' + digest,
    'Format = 48000 Hz mono PCM16, ' + Number(clip.duration).toFixed(2) + ' s',
    'Listen = ' + clip.listen,
    'Cut = ' + clip.edit,
    'Origin = Procedural synthesis, Apache-2.0.',
    '',
  ].join('\n');
}
export const wave = (id, base = home) => join(base, 'wav', id + '.wav');
export const textOf = (id, base = home) => join(base, 'cards', id, 'SKILL.md');
export const packAt = (base = home) => ({
  image: join(base, 'pack', 'sounds.v5'),
  policy: join(base, 'pack', 'policy.json'),
  pin: json(join(base, 'pack', 'pin.json')),
});
export function checkPack(cli, pack) {
  const report = JSON.parse(cli('verify', pack.image));
  assert.equal(report.verified, true);
  assert.equal(report.stateRoot, pack.pin.stateRoot);
  assert.equal(sha(readFileSync(pack.image)), pack.pin.sha256);
}

// Stage exactly 13 authored cards in the temporary publisher home. No directory scan
// of the user's project or reliance on the host's default Knolo skills.
export function rebuild({ root, build }, base = home) {
  const source = join(root, 'cards');
  for (const clip of clips) {
    const file = textOf(clip.id, base);
    const expected = card(clip, sha(readFileSync(wave(clip.id, base))));
    assert.equal(readFileSync(file, 'utf8'), expected, clip.id + ' card/audio mismatch');
    mkdirSync(join(source, clip.id), { recursive: true });
    copyFileSync(file, textOf(clip.id, root));
  }
  return build(source);
}
export function writeCards(base = home) {
  for (const clip of clips) {
    mkdirSync(join(base, 'cards', clip.id), { recursive: true });
    writeFileSync(
      textOf(clip.id, base),
      card(clip, sha(readFileSync(wave(clip.id, base))))
    );
  }
}
