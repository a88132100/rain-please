import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { isolated, json, home } from './mount.mjs';
import { packAt, checkPack, rebuild } from './library.mjs';
import { clips } from './catalog.mjs';
import { search, labelsFor } from './resolve.mjs';
import { prove, cases, receiptPath } from './proof.mjs';

await isolated(async (ops) => {
  const { cli, mount } = ops;
  const pack = packAt();
  const proof = join(home, 'proof');
  const runs = json(join(proof, 'runs.json'));
  checkPack(cli, pack);
  const replica = rebuild(ops);
  assert.deepEqual(
    readFileSync(replica.image),
    readFileSync(pack.image),
    'Rebuild differs from shipped pack'
  );
  assert.deepEqual(json(replica.policy), json(pack.policy));
  console.log('V5 matches all cards and WAV hashes. Rebuilt SHA256', pack.pin.sha256);
  for (const [name] of cases) {
    const row = runs[name];
    const path = receiptPath(proof, name);
    const { verify, cite } = prove(cli, pack, path, row);
    assert.deepEqual(JSON.parse(verify), json(join(proof, name + '.verify.json')));
    assert.deepEqual(JSON.parse(cite), json(join(proof, name + '.cite.json')));
    assert.deepEqual(json(path).receipt.queryResult.plan.textQuery.terms, row.terms);
    console.log('Receipt verified and cited', name, row.receiptId);
  }
  await mount(pack, async ({ call }) => {
    for (const [name, label, raw, status] of cases) {
      const current = await search(call, pack, label, { raw });
      const { terms, receiptId, ...previous } = runs[name];
      const { receiptId: fresh, ...live } = current;
      assert.deepEqual(previous, live, name + ' fresh MCP results');
      assert.equal(live.decision.status, status, name);
      console.log(
        'Live MCP',
        current.query,
        current.match,
        live.hits.length,
        live.decision.status
      );
    }
    const labels = new Set(clips.flatMap((c) => c.labels));
    for (const label of [...labels, 'ｶﾞﾗｽ', 'カ\u3099ラス', 'カラス', 'ＢＥＬＬ', 'ﾄﾞｱ']) {
      const current = await search(call, pack, label);
      const wanted = labelsFor(label);
      if (wanted.length === 1) {
        assert.equal(current.decision.status, 'ready', label);
        assert.equal(current.decision.id, wanted[0].id, label);
      } else {
        assert.equal(current.decision.status, 'ambiguous', label);
        assert.deepEqual(current.decision.choices, wanted.map((c) => c.id).sort());
      }
    }
    console.log(
      labels.size + ' catalog labels plus 5 width, voicing and case controls passed.'
    );
  });
});
