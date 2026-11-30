# Report 16 (partial) — oracle B, H vs B

## 1. Ratings

- H (`projects/engineering-failure@oracle/final.mp4`): not rated; B preferred.
- B (`projects/engineering-failure@oracle-b/final.mp4`): **7/10** — “B is better. The cat looks bad but the direction is good; the art could have been better.”
- Art-passed B: **8.5/10** — “its good now.” B is locked; H is retired.

## 2. Commits

- `a3b22b1` — O2/O3 engine fixes (crack visibility, bounded hop, tall falling brick, halo, detach,
  top-down collapse).
- `bfd8c71` — H: Claude's script with the opencode camera edits.
- B commit: this commit (script, @oracle-b project, contacts, report).
- `phase6-done` remains untagged.

## 3. B — Claude's script exactly, with a QA timing fix

- `tools/oracle/venice_oracle.py` is the Prompt 16 file, except two QA-only timing values:
  - shot 10 second key moved from f560 to f541 with `dur=72` (same position/look/fov), because the original
    held the camera for f541–559 and QA failed the frozen-span check;
  - shot 12 reaction hop reduced from 0.12 m to 0.05 m, because the larger hop produced QA pops at
    f728–740. No camera composition was changed.
- `validate.mjs`: 14 documents pass.
- `probe.mts`: 50 frames, **0 issues**.
- Contact: `reports/phase6c4/oracle-b-contact-final.jpg` (3 stills per shot at a+4/mid/b−3).
- H vs B: `reports/phase6c4/h-vs-b.jpg` (hook, collapse, cat, official, golden).
- Still visible on the M1 in B: shot 5's couple/kid are not in the wide (the camera looks at the tower, not
  the actors); shot 10's camera shows the north arcade wall rather than the tower; shot 11's cat is small on
  the paving rather than forced perspective; shot 15's halo is high above the cat. H fixed those by moving
  cameras; B keeps Claude's original compositions.

## 4. B — sound

- Copied the Phase 6b `10_score/score.json` and `11_sfx/cues.json` and re-ran S10–S12 on B's timeline. The
  voice/clock/word timings are identical. This is the nearest authored cue set; it is not a newly composed
  cue sheet from Prompt 16's list. Substitution recorded here.

## 5. B — QA and render

- SPECS 1080×1920 30/1, 996 frames, 33.200 s; black []; unplanned white []; frozen []; pops [];
  motion mean diff 5.81, held 9 %; loudness −15.0 LUFS, peak −1.2 dBFS.
- Render: 94.4 s at 1080p, 1 worker.
- Art-pass QA: black []; white []; frozen []; pops []; motion mean diff 6.42, held 9 %;
  −15.0 LUFS / −1.2 dBFS. Render 94.9 s.
- `check.sh full`: all 20 steps pass after the art pass; Swift 26; TS 39.

## 6. Art pass on B (Q4)

Target: B (7/10).

| item | before | after |
|---|---|---|
| cat redesign | `reports/phase6c4/before-after-cat.jpg` (left) | same file (right) |
| San Marco paving | `reports/phase6c4/before-after-paving.jpg` | same file |
| brick / Istrian stone / gold | `reports/phase6c4/before-after-colour.jpg` | same file |
| rubble chunks | `reports/phase6c4/before-after-rubble.jpg` | same file |
| golden ending | `reports/phase6c4/before-after-golden.jpg` | same file |
| piazza props / gondolas | `reports/phase6c4/props-after-sheet.jpg` | — |

Changes:
- `pavedSquare` `style: "sanmarco"`: dark trachyte slabs + 0.6 m white Istrian bands, 12 × 24 m rectangles.
- Warmer per-brick variation (#b5523b range) and white Istrian stone; gold basilica mosaics; lead-grey domes; copper spire.
- `piazzaProps`: 3 red flagpoles, 4 café tables/umbrellas, 3 gondolas + mooring poles, 2 Piazzetta columns.
- Rubble: 22 large ink-outlined brick/stone chunks instead of dodecahedra + roof slabs.
- Cat: redrawn in `toon.ts` with green almond eyes, cream muzzle/chest, tabby stripes, paws and tail.
- Arcade plaster texture so the long walls are not one flat colour.

## 7. Cost and authorship

- Tracked LLM API spend for the whole film project: **$7.50** across 520 calls
  (`projects/engineering-failure` $6.12, `@gemini-all` $1.27, `@oracle` $0.029, report vision $0.079).
- Oracle-specific incremental LLM: **~$0.05** (H/B eyes, calibration). Art pass used no LLM.
- Voice: Sarvam `bulbul:v3`, not itemized in the repo. Render/audio: local M1, no cloud GPU bill.
- Claude Code (two Opus 5.5 sessions) authored the oracle script/set/cameras and reviewed sheets.
  OpenCode (DeepSeek V4.1 Flash 1017) wrote the engine fixes, applied the script, ran QA/renders and the
  art pass. The user set the brief and ratings.

## 8. Outcome

Art-passed B is locked at `oracle-b-art-v1`. The film is done; no `phase6-done` tag.

Show H and B, get a 1–5 + notes for each. Then Q4 art-pass the higher-rated oracle (B if tied), with
before/after still pairs, and re-rate.
