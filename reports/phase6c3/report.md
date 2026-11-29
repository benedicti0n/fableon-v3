# Report 14 — Phase 6c-3 Venice oracle

## 1. Summary

- Oracle film: `projects/engineering-failure@oracle/final.mp4` — 33.200 s, 1080 × 1920, 30 fps, 996 frames.
- QA clean: no black frames, no unplanned white, no frozen spans ≥12 f, no pops; loudness −15.0 LUFS, peak −1.2 dBTP.
- User rating: **pending** — the film is being shown for a 1–5 rating + notes. Record the rating verbatim here when given.
- This is the hand-authored oracle, not a director run. `phase6-done` remains untagged.

## 2. Commits

- Base for this phase: `f1581e9`, `149819f`, `0ef31ff`, `08fea3f`, `b9e2a78`, `f8e18f1`, `e63db90`, `c6be064`.
- This report's commit: see `git log --oneline -1` after the phase commit (engine, schema, docs, project and evidence).
- Pushed to `origin/main`.

## 3. Set v2

- Set: Venice piazza 420 × 420 m, 98 m campanile, basilica east, Procuratie Nuove/Vecchie arcades,
  Doge's palace arcade, Loggetta, south lagoon, water base, four city house rows at ±235 m.
- Procuratie Nuove north face is 16 m from the tower shaft (was 2 m).
- Actors are staged in the open west square, x −90…−128, z −30…8; no actor is inside a wall.
- Top view: `reports/phase6c3/topview.png` (0 cameras inside, 0 with clearance <1.5 m; 15 cameras, 64 actor placements).
  Before view for the c6be064 failure: `reports/phase6c3/topview-before.png`.
- Probe: `reports/phase6c3/probe.json` — 0 issues on all 49 sampled frames, 15/15 shots.

## 4. Campanile states, poses, staging, fx

- States sheet: `reports/phase6c3/states.jpg` — intact, crack zips, north wall detaches, stepped collapse,
  rubble, rebuilt. Every state has a progress track in `06_scene/tracks.json`.
- Pose sheet (close, dedicated film): `reports/phase6c3/poses-close.jpg` — cat sit / look_up / dazed,
  official no-danger wave / shock, point_up, cheer, pigeon peck / takeoff.
- Staging + fx sheet: `reports/phase6c3/staging-fx.jpg` — collapse, stars/halo, falling brick, pigeon
  takeoff, crowd evacuation, detach dust, collapse dust, rubble, cheer.
- Code: `engine/src/core/library/choreo.ts` (`crowd_evacuate`, `reaction`, `point_up`, `cheer`,
  `pigeons_takeoff`, `cat_sit`, `fallingBrick`, `halo`), `toon.ts` gestures, `campanile.ts` detach /
  stepped collapse / rebuilt, `tracks.ts` new state fields, `probe.ts` library-derived boxes.
- Unit test: `engine/tests/unit/choreo.test.ts`; probe test: `probe-boxes.test.ts` (c6be064 shots 3/7/8/11
  inside Procuratie Nuove, 10 inside basilica).

## 5. Oracle per-shot table

All shots pass the pre-render probe (0 inside/clearance/near-lens/subject issues) and QA. Eyes are
DeepSeek V4.1 Flash 1017, advisory only (full list in `reports/phase6c3/eyes.md`).

| # | frames | cut to word | camera | machine checks | eyes advice (short) |
|---|---|---|---|---|---|
| 1 | 0–54 | घंटाघर 1.11–1.67 | [−135,1.2,−25]→[0,42,0], fov 50, drift to [−120,2.2,−20] | clean | flat vector fills, tower reads lanky, pigeons too small |
| 2 | 55–95 | ढहा 1.89 | [−125,2.2,−22]→[0,35,0], fov 56 | clean; collapseTop 57→70, collapse 70→95 | top-down collapse reads; ground too blank |
| 3 | 96–144 | बिल्ली 3.87 | [−23,0.7,−14]→[−20,0.6,−12], fov 40 | clean; cat 26–50 % height | rubble dominates; FX cards read; piazza not paved enough |
| 4 | 145–214 | वेनिस 6.27 | [−60,110,170]→[0,30,0], fov 45 | clean | city reads; no clear lagoon; flat texture |
| 5 | 215–285 | पहचान 8.77 | [−125,2.2,−22]→[0,35,0], fov 56 | clean; point_up 263/266/270 | only one foreground character reads; tower flat |
| 6 | 286–352 | दरार 10.6 | [0,30,−22]→[0,32,−6], fov 35 | clean; crack 286→352 | reads as brick texture, not tower context |
| 7 | 353–412 | ख़तरा 13.16 | [−34,1.4,−24]→[−22,1.2,−12], fov 45 | clean; falling brick 395–411 | tower reduced to a brick plane; no domes |
| 8 | 413–470 | ख़तरा देखकर 14.8 | [−31,1.5,−21]→[−22,1.5,−12], fov 40 | clean; creak 413–470 | close wall, not 98 m tower |
| 9 | 471–540 | चौक 17.2 | [−125,2.6,−16]→[0,35,0], fov 56 | clean; evac + pigeons 506 | piazza blank; arcades flat |
| 10 | 541–613 | भारी 20.5 | [−128,1.6,−25]→[0,50,0], fov 50 | clean; cracks 541–613 | no small characters; flat ground |
| 11 | 614–693 | अलग 23.0 | [−17,0.8,−11]→[−12,0.7,−7], fov 50 | clean; detach 614→667 | wall crop, no context |
| 12 | 694–759 | तिरपन 25.7 | [−115,1.7,14]→[−50,30,6], fov 56 | clean | flat digital look; domes underspecified |
| 13 | 760–827 | ढह 28.3 | [−128,1.6,−25]→[0,50,0], fov 50 | clean; collapseTop 760→790, collapse 790→808 | tower shaft too plain; no characters |
| 14 | 828–882 | बनी 30.2 | [−85,3.5,−30]→[−50,6,−12] → [−142,30,−38]→[0,46,0] | clean; rebuilt 1; cheer 877 | flat gray/gold, piazza blue |
| 15 | 883–996 | अमर 32.0 | [0,77.2,11.5]→[0,76.0,7.5] fov 40 → [35,110,210]→[0,60,0] fov 45 | clean; halo 912; side/front cat switch | cat reads; no Venice context |

Cut offsets are 0–3 frames before the word from `04_timing/words.json`. Camera keys move for the whole shot
(`key2.f = shot.a`, `dur = b − a`), which removed all frozen spans.

## 6. Sheets

- Contact (3 stills per shot, final video): `reports/phase6c3/contact-final.jpg` (733 KB).
- Oracle vs Pisa: `reports/phase6c3/oracle-vs-pisa.jpg`.
- States: `reports/phase6c3/states.jpg`.
- Poses: `reports/phase6c3/poses-close.jpg` and in-film `reports/phase6c3/poses.jpg`.
- Staging/fx: `reports/phase6c3/staging-fx.jpg`.
- Each review image is under 1 MB.

## 7. QA, costs, render time

- `short_qa.py`: SPECS 1080×1920 30/1, 996 frames, 33.200 s; black []; white []; frozen []; pops [];
  motion mean diff 4.95, held 6 %; loudness −15.0 LUFS, peak −1.2 dBFS.
- `bash tools/check.sh full`: **all 20 steps pass** (golden, DataShort, plaza, crossfade, mutation,
  audio parity, timing calibration, plaza audio, probe, picture, boundaries).
- `swift test`: 26 pass. TS unit: 37 pass.
- Render on the M1: 84.9 s at 1080p, 1 worker (4 chunks, resumable).
- Score/SFX: Phase 6b authored stems re-mixed to −15 LUFS / −1.2 dBTP (voice and word timings are identical).
- LLM spend: calibration + eyes ≈ **$0.11** of the $5 cap (eyes $0.0127).

## 8. Deviations from the plan

- Shot 3 uses a lower rubble heap (7 m instead of 12 m) so the cat is readable.
- Shot 7/8 put the tower base close behind the officials; the belfry is out of frame, the cracked base reads.
- Shot 4 shows the walled city and domes; the lagoon is not clearly visible from that angle.
- Shot 15 switches from a side cat to a front cat at frame 912 (no turn interpolation in the card engine);
  the halo is above the cat but partly outside the first close framing.
- Flags, café tables and boats from the optional dressing list were not added.
- Score/SFX are the Phase 6b authored stems, not newly composed; the voice/script/beats are the same.

## 9. What still separates the oracle from Pisa

- Texture: Pisa's facades, cobbles, roofs and grass are hand-painted with many value shifts; the oracle's
  brick and paving are repeated flat patterns. The eyes call this out on every shot.
- Density: Pisa has crowds, props, chains, stalls, trees and facade detail in every frame; the Venice piazza
  is large and mostly empty between the actors.
- Set pieces: the campanile is a clean square shaft; Pisa's tower has loggia columns, inscriptions, a
  distinctive base and a real lean. The basilica domes are simplified.
- The oracle is a readable, QA-clean 33 s film with a clear cause/effect story and a cat payoff; it is not
  yet Pisa-quality. The honest next step is the same one Prompt 14 proposed: rate this ceiling, then decide
  whether to invest in texture/density or in the solver/director automation.

## 10. Handoff

Report sent to the Claude Code sessions. No `phase6-done` tag. If the rating is ≥4/5, Prompt 15 automates
the solver, figure boxes, roles and the calibrated defect veto against this oracle. If <4/5, the notes go
into set pieces and texture first.
