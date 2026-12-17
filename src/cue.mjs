import { join } from 'node:path';
import { isolated } from './mount.mjs';
import { packAt, checkPack, rebuild } from './library.mjs';
import { labelOf, search } from './resolve.mjs';
import { exportFor, prove } from './proof.mjs';
import assert from 'node:assert/strict';

const args = process.argv.slice(2);
if (!args.length || args.length > 32) {
  console.error('Pass 1–32 labels. Example: node src/cue.mjs 雨 足音 "wood steps"');
  process.exitCode = 1;
} else {
  try {
    const labels = args.map(labelOf);
    const sheet = await isolated(async (ops) => {
      const { cli, root, mount } = ops;
      const pack = packAt();
      checkPack(cli, pack);
      // Completeness matters for shared labels. Check every card before selecting any file.
      assert.equal(
        rebuild(ops).pin.sha256,
        pack.pin.sha256,
        'Catalog does not rebuild the pinned image'
      );
      return mount(pack, async ({ config, call }) => {
        const results = [];
        for (const [i, label] of labels.entries()) {
          const row = await search(call, pack, label);
          const path = join(root, 'cue-' + i + '.json');
          exportFor(cli, config, row, path);
          const { verify } = prove(cli, pack, path, row);
          results.push({
            label,
            query: row.query,
            match: row.match,
            integrity: JSON.parse(verify).integrity,
            ...row.decision,
          });
        }
        return { pack: pack.pin, results };
      });
    });
    console.log(JSON.stringify(sheet, null, 2));
    if (sheet.results.some((row) => row.status !== 'ready')) process.exitCode = 2;
  } catch (error) {
    console.error('No cue sheet written.', error.message);
    process.exitCode = 1;
  }
}
