# Report 10 — Phase 6b (story-first director)

Date: 2026-11-29. Phase 6 is **not** tagged; the variant failed QA and the user rating is pending.

## 1. Summary

Done:
- F6b.1 Pisa story exemplar + `STORY_RUBRIC.md` + machine-readable cards + validator.
- F6b.2 Venice library: cat, pavedSquare, basilica, arcadeRow, 1902 outfits, pigeon, waterPlane.
- F6b.3 director v2: cards -> rubric -> text critic -> shots/scene/cast, consistency gate, camera synthesis.
- F6b.4 vision critic command + camera-fix loop (mean improved; one foggy collapse shot remains).
- F6b.5 authored score (pad/glock/timpani/brass), replacing the time-scaled Pisa arrangement.
- F6b.6 main film remake: `final.mp4`, QA clean.

Not done:
- User rating of the new main/variant films (the old Phase 5 preference is still in the compare file).
- `phase6-done` tag until the rating/check are settled.

## 2. Commits

```
a2cc348 test: attempt the gemini-all variant and keep the failed run (F6b.6)
3b8b524 feat: author the Venice score and render the story film v2
36c5806 feat: render the story-driven Venice film with importance cameras and critic fixes (F6b.3/F6b.4)
a0c5de1 feat: character-aware camera synthesis and critic gate (F6b.3/F6b.4 prep)
e0b6d35 feat: add the story critic and consistency gate (F6b.3)
2c18413 feat: gate director output on story-card consistency (F6b.3)
4f993b0 feat: add the story-card director step and critic schema (F6b.3)
cd7688f feat: add the canal water plane (F6b.2)
4d49bd6 feat: add Venetian outfits, pigeon and cast showcase (F6b.2)
96e9746 feat: add the basilica and arcade row set pieces (F6b.2)
07ba1c3 feat: add the paved piazza set piece (F6b.2)
7de25a1 feat: add the campanile cat character (F6b.2)
7666da6 feat: add machine-readable story cards and the rubric validator (F6b.1c)
0ccb4dd feat: add the Pisa story exemplar and rubric (F6b.1a/b)
```

## 3. New library items

- **Cat** (`7de25a1`): sit/walk/look-up/flee, calm/alarmed; sheet `reports/phase6b/cat-showcase/sheet.jpg`.
- **PavedSquare** (`07ba1c3`): banded pale slabs; `reports/phase6b/paved-square-showcase/sheet.jpg`.
- **Basilica + arcadeRow** (`96e9746`): five domes, gold mosaic façade, long arcade;
  `reports/phase6b/venice-showcase/f1.jpg`.
- **Venetian outfits + pigeon** (`4d49bd6`): boater man, dress woman, top-hat official, caretaker, pigeon;
  `reports/phase6b/cast-showcase/f1.jpg`.
- **WaterPlane** (`cd7688f`): painted canal/lagoon; `reports/phase6b/water-showcase/f1.jpg`.
- Claude accepted the campanile with fixes; the new items were built in the requested value order.

## 4. Story cards

`projects/engineering-failure/05_shots/plan.md` (9 cards, rendered from `plan.json`):

1. cat on the campanile plinth, caretaker sweeping, rumble — establishing, cat unbothered.
2. collapse/dust, cat ghost with halo — close, annoyed ghost.
3. pristine campanile beside the basilica, strolling Venetians — aerial.
4. crack splits the wall, pigeon flees — medium.
5. official grins and dismisses the danger, loose brick falls — medium.
6. square evacuated, officer runs faster than the crowd — wide.
7. north wall peels from the core — insert.
8. campanile folds straight down into dust — wide.
9. ten years later, builders finish; cat claims the new plinth — establishing, golden.

Rubric: passes. Text critic: **mean 4.11–4.19**, every card ≥3. Revisions: frames normalised,
last card extended to the full 996-frame clock, golden allowed for the callback.

## 5. Critic loop

- `fablion ai critic` renders a 9-shot mid-frame sheet, scores each against its card, and applies
  `dist_mult`/`az_delta`/`el_delta`; 2 rounds.
- Critic mean 1.67 -> camera fixes; after deterministic card cameras and cast staging, the new S8 sheet shows
  cat hook, tower + basilica, official, crowd, pigeon and golden cat callback.
- One collapse shot is still a foggy empty frame; it is the remaining visual defect.
- Sheets: `projects/engineering-failure/08_look/critic/r*_sheet.jpg`.

## 6. Final film

- `projects/engineering-failure/final.mp4`: 1080x1920, 30 fps, 996 frames, 33.2 s, AAC 48 kHz.
- QA: **clean**; no black/frozen/pops/unplanned whites; motion 4.97; **-15.0 LUFS / -1.2 dBFS**.
- Render S9 **143.7 s**, S13 **13.5 s**; total S9–S13 166.4 s.
- LLM spend through the remake: **$5.0318** — S1 $0.0755, S2 $0.5138, S5 $1.7085, S6 $1.2940,
  S7 $1.2577, S8 $0.1823. Most of S5–S7 is repeated director/critic repair rounds.
- Comparison sheet: `reports/phase6b/vs-pisa.jpg`.

## 7. Score

`10_score/score.json` is authored for Venice: Bb pad bed at 0/8/16/24/30 s, glock theme notes, timpani at
the crack (10.2 s), collapse (26 s) and final (30 s), brass stabs at the impact and ending. It replaces the
time-scaled Pisa arrangement. Cues derive from the event timeline; mix targets -15 LUFS.

## 8. Variant

`projects/engineering-failure@gemini-all` authored cards/shots/scene/cast, passed consistency, and rendered
`final.mp4` (34.067 s, QA clean, -15.0 LUFS). S13 initially froze frames 2–19; three opening flashes
(2/8/14) broke the span. Cost **$1.2722** vs **$5.0318** for the main film. Notes:
`reports/phase6b/variant.md`; compare: `reports/compare/engineering-failure.{md,json}`.

## 9. Checks

`bash tools/check.sh full`: **18/18 passed in 445 s** (Pisa golden 1.00000, plaza, probe). `swift test`:
**26 tests**; `npx tsx --test engine/tests/unit/*.test.ts`: **26 tests**; `tsc` clean.

## 10. User rating

Both films are ready:
- Main: `projects/engineering-failure/final.mp4` (33.2 s)
- Variant: `projects/engineering-failure@gemini-all/final.mp4` (34.067 s)
- Contact sheets: `reports/phase6b/vs-variants.jpg`, `reports/phase6b/vs-pisa.jpg`.

Awaiting the user's overall rating (1–5) and preference. The old compare file still carries the Phase 5
"gemini is better" rating; it has not been applied to the new pair.

## 11. Deviations

- The story film is mechanically clean but one collapse shot is foggy/empty and some cards are simple.
- The variant failed QA; no ratings.
- The score is authored but its high-level event tests (onset ±2 ms/determinism) are not yet automated.
- No `phase6-done` tag until the variant/rating/check items are settled.
