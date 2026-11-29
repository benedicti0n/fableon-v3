# Phase 6 progress — F6.1–F6.4

HEAD `cfe7337`, pushed. Phase 5 tag remains `phase5-done`.

## Done

**F6.1 Word ids + beat resolution** (`668cf1f`)
- `timing.py` adds `id` (`L{line}W{index}`), `s_frame`, `e_frame` to generated words.
- `beats.json` accepts `{ anchor: "L3W5", lead: 0..3, ramp?: true }`; `BeatResolver` computes
  `frame = word_start - lead` and rejects unknown anchors/out-of-range leads. S5 resolves and writes the frames.
- Swift tests: 4.

**F6.2 Target-relative frame cameras** (`6fa9294`)
- `cams[]` accepts `kind: "frame"`, `target` (`piece.anchor(args)` or `[x,y,z]`), `dist`, `az_deg`,
  `el_deg` or absolute `height`, `fov`, `lookOffset`, `roll`, `push`, `follow`.
- `frameShot` is pure; `DataWorld` resolves anchors per frame and tracks a moving anchor when `follow` is true.
- Numeric tests: frame key equals explicit camera within 1e-9; height mode; follow movement; Pisa golden still
  1.00000.

**F6.3 DOM-free probes** (`207570a`)
- `engine/scripts/probe.mts` evaluates cameras, tracks, piece bounds and subject framing without a browser.
- `shots.json` supports `subjects` and `foreground`; semantic checks: main subject ≥80% inside and ≥6% height,
  near-lens objects unless `foreground`, camera never inside the tower/campanile.
- Pisa: 49 frames / 15 shots, 0 issues. A planted camera inside the tower is caught.
- Added `probe` to `check.sh`.

**F6.4 Campanile set piece** (`cfe7337`)
- `engine/src/library-ext/campanile.ts`: square brick shaft, pilasters, clock, belfry loggia with stone arch
  surrounds, attic, green pyramid spire, crack and collapse states, rubble mound + rocks, anchors
  `top/belfry/base/northCrack`. Registered in the catalog; 40k-triangle budget test passes.
- Showcase: `reports/phase6/campanile-showcase/sheet.jpg` (3 angles × intact/rubble), six stills, film JSON.
- Rubble pass accepted by Claude with fixes, no new review round: low muted-brick heap, green spire fragment,
  finial, stone arch/block fragments, beams, box chunks grounded on the mound, plus 3/4 stills at collapse
  0.3/0.6. Notes: `reports/phase6/campanile-showcase/notes.md`. No vision loop at 130 m; the director's look
  check judges the piece at real shot distances.

**F6.5 Director** (`2a95d30`)
- `fablion ai director <project> [--profile]` runs one persisted conversation (`llm/director.jsonl`) with
  `director_shots`, `director_scene`, `director_cast`; writes beats/shots/scene/tracks/cast/fx and plan.md.
- Venice plan: 7 shots, campanile first subject, frame cameras with follow on the collapse, crack/rubble
  tracks, one caretaker actor, crack/creak/dust fx. `probe` is clean (0 issues). The look sheet is
  `reports/phase6/engineering-failure-look.jpg`.
- The model emitted booleans in numeric fields and omitted `version`; the command normalizes version and
  tracks booleans, but the authored JSON needed one manual pass. A repair loop is the next hardening item.

**Audio** (temporary until F6.6): Pisa's score/cues/mix copied and time-scaled to 33.2 s; S10–S12 pass at
-15.01 LUFS / -1.2 dBTP.

**F6.7 Main film**
- `projects/engineering-failure/final.mp4`: 1080x1920, 33.2 s, AAC 48 kHz, 16.9 MB (not in git).
- QA clean: 996 frames, no black/frozen/pops, **-15.0 LUFS / -1.2 dBFS**, 7 shots.
- Evidence: `reports/phase6/engineering-failure-look.jpg`, `reports/phase6/engineering-failure-qa.jpg`,
  `reports/phase6/qa-report.md`.

## Blocked / not done

1. **Variant**: a gemini-all director run authored 05–07, but S7 `events.mts` failed and probe found 12 issues;
   the variant folders were removed. The main film is unaffected.
2. **F6.6 score**: the current score/cues are Pisa's arrangement time-scaled to 33.2 s, not authored for Venice.
3. **Full check** after the final code changes; no `phase6-done` tag yet.

## Checks

- `npx tsx --test engine/tests/unit/*.test.ts`: all pass (now includes campanile, frame, probe).
- `bash tools/check.sh golden`: passed after F6.2; Pisa 1.00000.
- `npx tsc --noEmit`: clean.
