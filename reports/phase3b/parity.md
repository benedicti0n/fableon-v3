# Phase 3b parity and regression

## Numeric parity (Node, `npx tsx --test tests/parity/*.test.ts`)

**Camera / kicks / lens / layers** — every frame 0–1022, every shot 1–15:

| quantity | max abs error |
|---|---:|
| cam pos | 0 |
| cam look | 0 |
| cam fov | 0 |
| cam roll | 0 |
| kickAt | 0 |
| dof cInf | 0 |
| focusAt | 0 |
| layersAt | 0 (exact) |

**Tracks** — every field, every frame of every shot (15 × 1023 × 9 fields):

| field | max abs error |
|---|---:|
| built | 8.88e-16 |
| lean | 8.88e-16 |
| curve | 0 |
| fall | 7.11e-15 |
| sway | 2.22e-16 |
| scaffold | 0 |
| decay | 0 |
| weeds | 0 |
| era | 0 |

**Placement** — data `cast.json` + `fx.json` against the TypeScript `stage()` at 60 sample frames
(every shot plus 287–300, 370–400, 426–460, 603–610, 680–702, 827–840, 929–990): **0 mismatches**,
max abs error **8.88e-16** (places/fx keys, positions, scales, sizes; threshold 1e-6).

The Pisa scene was also checked against the reference world by recording every `house()` and `prop()`
call: **229 houses and 72 trees identical in order and arguments**, and the 21 golden stills compare at
1.0, which covers the merged geometry.

## Pisa DataShort golden

`DataShort` renders `projects/pisa/07_cast/film.json` (built entirely from the JSON documents). 21 frames
against `engine/tests/golden/pisa`:

| frame | SSIM | | frame | SSIM | | frame | SSIM |
|---:|---:|---|---:|---:|---|---:|---:|
| 30 | 1.00000 | | 340 | 1.00000 | | 650 | 1.00000 |
| 95 | 1.00000 | | 395 | 0.99979 | | 675 | 0.99998 |
| 160 | 0.99999 | | 430 | 1.00000 | | 685 | 0.99999 |
| 240 | 1.00000 | | 480 | 1.00000 | | 740 | 1.00000 |
| 300 | 1.00000 | | 530 | 0.99999 | | 785 | 0.99996 |
| 600 | 1.00000 | | 610 | 1.00000 | | 840 | 1.00000 |
| 920 | 1.00000 | | 950 | 1.00000 | | 1000 | 1.00000 |

21/21 pass at the 0.999 threshold (minimum 0.99979). Report: `reports/phase3/golden-data/`.

## Whole-video SSIM vs `engine/out/refs/phase3/final.mp4`

- New: `projects/pisa/final.mp4`, 1023 frames, 1080×1920, 30 fps.
- **Mean SSIM 1.00000, minimum SSIM 1.00000** over 1023 frames (`tools/compare_video.sh --ref phase3`).
- Loudness unchanged: **−15.0 LUFS**, peak **−1.1 dBFS** (voice/music/sfx cached from Phase 3).
- QA clean: 1080×1920 30/1, 1023 frames, 34.100 s; `black []`, `unplanned white []`,
  `frozen spans []`, `POPS []`, `SILENCES none`; 0 held frames.

## plaza-demo (JSON only)

`tests/films/plaza-demo/film.json`: 150 frames, 30 fps, silent, no Pisa types. Six golden frames rendered
through `DataShort` with the same pipeline; **6/6 at SSIM 1.00000**, non-blank. Contact sheet:
`reports/phase3b/plaza-demo-sheet.jpg`.

## Checks

`bash tools/check.sh full`: smoke, Pisa golden, DataShort golden, plaza demo, crossfade, mutation, env,
tsc, unit, catalog, parity, swift, boundaries — all pass (94 s). `swift test`: 11 tests pass.
