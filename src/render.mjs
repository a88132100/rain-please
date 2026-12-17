import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clips } from './catalog.mjs';
import { wave } from './library.mjs';
import { synth } from './synth.mjs';

// Render to a new folder only. Never replace the pinned WAVs on a reviewer's machine.
const folder = process.argv[2];
if (folder) mkdirSync(folder);
let same = 0;
for (const clip of clips) {
  const rendered = synth(clip);
  if (rendered.equals(readFileSync(wave(clip.id)))) same++;
  else console.warn('Renderer differs from the reference WAV for ' + clip.id);
  if (folder) writeFileSync(join(folder, clip.id + '.wav'), rendered, { flag: 'wx' });
}
console.log(
  same +
    '/' +
    clips.length +
    ' renders are byte-identical to the pinned WAVs on ' +
    process.version
);
if (same !== clips.length) process.exitCode = 1;
