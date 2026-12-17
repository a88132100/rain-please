# Rain, please.

An editor asked for **雨** (rain). Knolo returned a crow. Both the wrong first hit and the right one came from searches reporting `all`. Both receipts verify.

[Open the listening room](https://a88132100.github.io/rain-please/) · [Download the offline listener](https://raw.githubusercontent.com/a88132100/rain-please/main/index.html) · [Get the WAVs](wav/)

[![The first hits for sound 雨 and sound "雨" are a crow and rain. Play both in the listener.](web/listen.png)](https://a88132100.github.io/rain-please/)

Knolo MCP 0.2.4 with @knolo/tools 0.2.4 drops unquoted terms shorter than three characters. The [first query plan](proof/bare.receipt.json) kept only `sound`. The [second](proof/rain.receipt.json) kept `雨` as a phrase. These rankings describe this pinned pack. Different content can change the first hit.

## Try it

Open `index.html` locally. It contains 13 original synthesized 48 kHz mono WAVs, five saved MCP runs and a V5 image. Listen, filter the catalog by label, switch to 繁中 or download a clip. The local file check compares embedded bytes with embedded hashes. The browser plays captured results. Use the CLI below to verify and replay the queries independently.

| Query | MCP match | Returned | Cue sheet |
| --- | --- | ---: | --- |
| [`sound 雨`](proof/bare.receipt.json) | all | 8 | Reject. Crow ranks first and rain is absent. |
| [`sound "雨"`](proof/rain.receipt.json) | all | 1 | Select [rain.wav](wav/rain.wav) after checking the [card](cards/rain/SKILL.md). |
| [`sound "足音"`](proof/steps.receipt.json) | all | 2 | Ask which surface, wood or gravel. |
| [`sound "雪"`](proof/snow.receipt.json) | partial | 8 | Leave snow unassigned. |
| [`sound "window"`](proof/prose.receipt.json) | all | 1 | Leave unassigned. Only the description mentions a window. |

## Reproduce on Node 22 or later

Only dependency installation needs the network. Tested on Windows with Node 22.14.0.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run check
node src/page.mjs --check
node src/cue.mjs 雨 鍵 ガラス カラス "wood steps"
```

The cue command writes JSON. Exit 0 means every clip resolved. Exit 2 leaves at least one label for human review. Try `node src/cue.mjs 足音 雪 window`. Exit 1 indicates invalid input or verification failure. The host quotes each label, checks the receipt, compares complete cards from `knolo_get` against the catalog and hashes the WAV bytes. It uses the full catalog to catch missing alternatives even if search results are capped.

## Check one portable receipt

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/rain.receipt.json --pack pack/sounds.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/rain.receipt.json --pack pack/sounds.v5
```

[Full verify output](proof/rain.verify.json) · [Full cite output](proof/rain.cite.json) · [Pin](pack/pin.json) · [Ordered hits and decisions](proof/runs.json)

```text
sha256     f39f1af87245fe4c0e86e0e02481a6bab7189b27460ae3df4b74e2972645b43f
stateRoot  sha256-a2544b9fcda84672b20cc215760bc7db06cb4f8b228d2ba1c02ba17dbb45d1b2
```

A receipt verifies the integrity of the query record against this image. The citation binds the bundle and pack. Neither establishes the sound's meaning, the editor's intent or authorship. The WAVs live outside the image. Each card pins its WAV by SHA-256.

## Reuse the workflow

- `npm run check` rebuilds the image in a temporary home from an explicit list of cards, compares bytes, verifies and cites each saved bundle, mounts the image locally and replays the cases. It also checks all 52 labels plus five normalization controls.
- `npm run build` regenerates the cards, pack, proof files and page from the checked-in WAVs. It replaces the saved runs. Fresh receipt IDs, timestamps and bundle hashes may differ. Keep the shipped artifacts to verify this release.
- `node src/render.mjs` compares a fresh [synthesis](src/synth.mjs) with all 13 WAVs. Add a new folder name to save the renders. Floating-point math can vary across JS engines. Use the checked-in audio for the published pin.
- Adapt the [catalog](src/catalog.mjs) and [selection rules](src/resolve.mjs) to a new library. If the first hits change, revisit the illustrations and test cases before publishing.

Built with the upstream [pack sharing](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md), [receipt](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) and [verified answer](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/verified-answer.md) workflows. Only authored cards enter the image. There are no user transcripts, host memories, recordings or network services.

Released by RowReceipt with AI assistance under [Apache-2.0](LICENSE), including the synthesized audio, illustrations, card text, pack and code. See [NOTICE](NOTICE).
