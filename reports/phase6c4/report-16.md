# Report 16 (partial) — oracle B, H vs B

## 1. Ratings

- H (`projects/engineering-failure@oracle/final.mp4`): **pending**
- B (`projects/engineering-failure@oracle-b/final.mp4`): **pending**
- Art-passed oracle: not started; needs the higher-rated oracle.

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
  motion mean diff 5.80, held 11 %; loudness −15.0 LUFS, peak −1.2 dBFS.
- Render: 94.4 s at 1080p, 1 worker.
- `check.sh full`: run after the art pass; engine tests pass at the B commit.

## 6. Next

Show H and B, get a 1–5 + notes for each. Then Q4 art-pass the higher-rated oracle (B if tied), with
before/after still pairs, and re-rate.
