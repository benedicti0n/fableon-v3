# Phase 6b plan — director quality

Prompt 10 saved at `reports/phase6/prompt-10.md` (HEAD `3bbcf6d` at receipt). Phase 6 is **not** tagged.

## Why

The first AI film is mechanically clean but far below Pisa: no Venice set, no cat/characters, seven near-identical
wide shots, no visible crack, copied score, failed variant. Phase 6b makes story the first-class output.

## Work order (one commit each)

1. **F6b.1 Story exemplar + rubric**
   - `docs/exemplars/pisa-plan.md` (exact 15-row table from Prompt 10).
   - `docs/STORY_RUBRIC.md` (concrete action, line nouns on screen, characters ≥60%, shot-size mix,
     no 3 similar consecutive shots, identifiable setting, joke/reaction, day light, fog, subject sizes).
   - A validator + unit tests for `05_shots/cards.json` (structured cards; plan.md generated).
2. **F6b.2 Venice library**
   - Pieces: `pavedSquare`, `arcadeRow`, `basilica`, `waterPlane`.
   - Characters: `cat` (sit/walk/look_up/flee, calm/alarmed), Venetian 1902 outfits (boater suit, dress,
     official frock/top hat, caretaker apron/cap), `pigeons` flock fx.
   - Same acceptance as campanile: tests, showcase sheet, vision check, user OK, catalog.
3. **F6b.3 Director v2**
   - Step 0: story cards -> rubric validator -> text critic (1–5 story/joke/characters/variety), revise 2x.
   - Then beats/shots/scene/tracks/cast/fx from cards; consistency validator; exemplar + rubric in cached system.
4. **F6b.4 Vision critic loop**
   - S8 renders 2 stills/shot; critic scores against cards; fixes applied as JSON edits; changed shots re-render;
     max 3 rounds; save rounds; user approves.
5. **F6b.5 Authored score**
   - Tests for high-level events (onsets on grid ±2 ms, no clipping, deterministic); remove Pisa time-scaled score;
     cues derive + card moments; mix from shots/beats.
6. **F6b.6 Remake + variant**
   - Balanced main film from cards; gemini-all variant from S5; keep every artifact; compare + ratings;
     `reports/phase6b/vs-pisa.jpg`.
7. **Checks + tag** `phase6-done` only when acceptance is met.

## Current state

- HEAD `3bbcf6d` (plus the prompt/plan commit). `check.sh full` 18/18 in 222 s; `swift test` 26; unit 22.
- Main film exists but is rejected for quality. Its artifacts and LLM logs are kept.
- The failed variant folders were deleted before Prompt 10; do not delete future failures.
- Phase 5 tag remains `phase5-done`.

## Progress

- F6b.1 done: exemplar, rubric, card schema, validator, tests, plan_md/story_check.
- F6b.2 done: cat, pavedSquare, basilica, arcadeRow, Venetian outfits, pigeon, waterPlane; showcases.
- F6b.3 started: director card step. The first Venice plan.json has 9 cards and passes the rubric:
  cat hook + ghost, aerial setting, crack/pigeon, blind official, evacuation, wall peel, collapse, cat callback.
  Shot JSON exists BUT the first cards->shots pass is broken: the 9-card plan produced extreme close-ups
  (wall/floor), not the card actions. The plan passes the rubric; the shots do not follow it. The working
  7-shot film data was restored, and the first story plan is kept at
  `reports/phase6b/first-story-plan.{json,md}`. The consistency validator + text critic must gate before the
  film JSON is replaced.
