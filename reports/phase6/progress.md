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
- `look_review` on the first sheet: intact clean; rubble flagged as a smooth mound. After the rubble pass
  (low lumpy brick heap, muted colour, green spire fragment, finial, stone arch/block fragments, beams, rocks),
  the intact frames are still clean; the rubble frames now flag "floating polyhedrons" and missing blocks/beams
  at the 130 m showcase distance. The fragments are visible at full resolution but small in the sheet.

## Open

1. **User approval of the campanile sheet** (the prompt requires it). Approve or request another rubble pass.
2. F6.5 director conversation (S5–S7 generated).
3. F6.6 authored sound, F6.7 full run, F6.8 variant, F6.9 docs, `phase6-done`.

## Checks

- `npx tsx --test engine/tests/unit/*.test.ts`: all pass (now includes campanile, frame, probe).
- `bash tools/check.sh golden`: passed after F6.2; Pisa 1.00000.
- `npx tsc --noEmit`: clean.
