# Report 15 — Claude's Venice oracle, applied

## 1. Summary

- Film: `projects/engineering-failure@oracle/final.mp4` — 33.200 s, 1080 × 1920, 30 fps, 996 frames.
- QA clean: black [], white [], frozen [], pops []; −15.0 LUFS, −1.2 dBTP; render 105.7 s on the M1.
- User rating: **pending** — show the film and record the 1–5 + notes verbatim.
- `phase6-done` remains untagged.

## 2. Commits

- Base: `6205f9b` (Report 14 agent oracle).
- Prompt 15 commit(s): engine fixes (crack visibility, bounded hop, tall falling brick, collapse), oracle script and project, report/sheets. See `git log --oneline 6205f9b..HEAD`.

## 3. O1 — Claude's script applied

- Script: `tools/oracle/venice_oracle.py` (Claude's content, plus the O3 detach tracks and the camera/subject
  fixes listed in §7).
- `node engine/scripts/validate.mjs projects/engineering-failure@oracle` → 16 documents pass.
- `probe.mts` → 0 issues (no camera inside/near, subject framing clean on the shots with subjects).
- Contact v1: `reports/phase6c3/oracle_contact_v1.jpg` (3 stills per shot at a+4/mid/b−3).
- Claude's container sheet was not available as a file here; differences are recorded in §7.

## 4. O2/O3 — engine fixes

| fix | change | test |
|---|---|---|
| O2a crack visibility | `campanile.pose` shows segment i only when `crack > i/n`; at 0 no line, at 1 all | `engine/tests/unit/campanile.test.ts` |
| O2b bounded hop | `pose.hop.until` in `PoseDoc`; `hopOffset()` in `core/library/hop.ts`; staging uses it | `engine/tests/unit/hop.test.ts` |
| O2c halo | gold ring with ink outline/glow; `halo` in FX registry + catalog + CANVAS | catalog parity |
| O2c fallingBrick | tall 200 × 1600 card; 0→1 accelerating drop, bounce at 0.85, dust rest; `fallingBrick` in FX registry + catalog | catalog parity |
| O3 detach | north wall + crack pivot out 0–4° at the base, dark gap; `detach` in tracks FIELDS | `campanile.test.ts`; shots 11–13 tracks |
| collapse | top sections drop first (`top = min(1, 1.8c)` when no explicit `collapseTop`), then shaft; no quantised stub | stills + QA |

Brick tuning: `brick2-sheet.jpg` — f393 off the top, f399 falling above the actors, f405 resting between the
official and caretaker. The only adjusted value is the brick card `at`/size in the script; the drawer height
was corrected to 1540/1600 so it rests on the ground.

## 5. O4 — sound

- The Phase 6b authored score and SFX stems are re-used and re-mixed, because the voice, clock and word
  timings are identical (996 frames, 33.17 s).
- Target cue list from Prompt 15 is in `reports/phase6c3/prompt-15.md`; the existing stems are the nearest
  authored match. This is a substitution, not a newly composed cue sheet.
- Mix: −15.0 LUFS, −1.2 dBTP (QA below).

## 6. O5 — render and QA

- Full render on the M1: 105.7 s at 1080p, 1 worker.
- `short_qa.py`: SPECS 1080×1920 30/1, 996 frames, 33.200 s; black []; unplanned white []; frozen [];
  pops []; motion mean diff 5.62, held 9 %; loudness −15.0 LUFS, peak −1.2 dBFS.
- Final contact: `reports/phase6c3/oracle_contact_final.jpg`.
- Vs Pisa: `reports/phase6c3/oracle_vs_pisa.jpg`.
- States: `reports/phase6c3/states.jpg`; poses: `reports/phase6c3/poses.jpg`; staging/fx: `reports/phase6c3/staging-fx.jpg`.

## 7. Deviations from the script

- Added `subjects`/`foreground` to 1–7, 10, 11, 13 so the probe checks framing; Claude's script left them empty.
- Shot 1 look raised to y 40, camera kept at 148 m, to fit the whole tower.
- Shot 2 camera moved to 100 m and look y 32; shot 5 camera moved into the piazza at [−75,−57] with a 70° lens
  so the couple/kid read in the foreground; shot 3 moved closer; shot 10/13 moved into the piazza at 70° so
  the north arcade does not block the tower; shot 11 moved to a 2 m forced-perspective cat.
- Point-up gestures added to the shot 5 couple/kid (the script's `hold` arms were too subtle at that distance).
- Campanile brick repeat 2×6 → 6×18 (the 18× brick-scale fix from the QA review).
- Collapse drops increased so no belfry stub remains on the rubble.
- Sound re-used, as above.
- Shot 5 uses `gesture: point_up` on the couple/kid after the hold arm proved too subtle at 8–10 m.
- Shot 10/13 cameras were moved into the piazza and opened to 70° because the original positions looked
  through the north arcade and showed a wall instead of the tower.
- Shot 2's collapse drops were increased so no belfry stub remains on the rubble.
- Shot 12's reaction hop is 0.05 m to stay under the QA pop threshold.

## 8. What still separates the oracle from Pisa

- Close shots still show flat, repeated brick; the facade has no pilaster shadow, inscriptions or weathering.
- The piazza is wide and sparse; Pisa's density comes from painted facades, props, stalls, trees and crowds.
- The lagoon reads in the aerial and the final crane, but the mid shots are city/stone only.
- The oracle is now a readable, QA-clean 33 s film with a clear collapse cause, a cat payoff and a golden
  rebuild; it is not yet a Pisa-quality texture match.

## 9. Checks and spend

- `bash tools/check.sh full`: all 20 steps pass (golden, DataShort, plaza, crossfade, mutation, audio
  parity, timing, plaza audio, probe, picture, boundaries).
- `swift test`: 26 pass. TS unit: 39 pass.
- Eyes (1017, advisory): `reports/phase6c3/eyes.md`; $0.015 for 15 calls. It still calls the film flat
  vector/3D and asks for hand-painted texture, denser piazza and visible lagoon. This is the honest gap.
- Total Phase 6c LLM spend is about **$0.13** of the $5 cap.

## 10. Handoff

Report sent to the Claude Code sessions. No `phase6-done` tag. Rating pending.
