# Phase 5b live run — Report 8

Date: 2026-11-29. Tag: `phase5-done` (after this report's checks).

## What shipped

- **S1–S4 are real stages.** `project.json` can set `"source": "generated"`; `fablion run <id> --to S4` then
  generates topics/facts, script, voice/ASR and timings. S1 exits 3 until `fablion pick <id> topic <n>` and
  S2 exits 3 until `fablion approve <id> script`. Imported projects keep the validator path.
- **Length and quality control.** `config/voice.json` is wired into S2/S3; S3 refuses pace outside
  `[1.0, 1.25]`, and an over-long script is sent back to S2 instead of being sped up.
- **Rubric.** `fablion ai rubric` stores `02_script/script.meta.json` (rubric, review notes and the script
  SHA-256) and `02_script/rubric.json`. S2 rejects a meta file whose hash does not match `script.json`. The
  approved script scores 4/4/3/4/4/4.
- **Gateway robustness.** Empty content (reasoning-only, `finish=length`, blocked prompts) is an explicit
  error; every profile route has an explicit fallback model; costs are computed from real prices.
- **Provenance per call and per stage.** Each stage records its calls in `manifest.json`; `fablion status`
  sums model/tokens/cost per stage and `--provenance` prints each call. `fablion provenance` backfills older
  projects and recomputes cost from the price table.
- **Real prices with source/date.** `config/models.json` has positive in/out prices and `price_source`
  (URL + date) for all eight models; `profile check` rejects missing or zero prices.
- **Variants and comparison.** `fablion variant` copies only the inputs before the start stage and pins
  `ai_profile`; `fablion compare` writes `reports/compare/<id>.{md,json}` with models, tokens, cost, repairs,
  retries, final-video presence and ratings from `<id>.ratings.json`.
- **Vision smoke test.** `fablion ai vision <project> <sheet> [--fresh]` runs one live `look_review` call.

## Live project — engineering-failure (Venice campanile, 1902)

- Facts: 18 claims / 12 sources; confidence and conflicts checked.
- Script: 7 lines, 450 code points, cat hook, Hindi number words; user-approved.
- Voice: Sarvam `bulbul:v3`, speaker `aditya`, pace **1.234**, **33.17 s / 996 frames**.
- ASR per line: `[0.902, 0.915, 0.897, 0.940, 0.944, 0.821, 0.935]`, min **0.821** (no re-synthesis needed).
- Timings: faster-whisper medium int8, 98 words.
- Cumulative LLM spend: **$0.5735** (S1 $0.0755, S2 $0.4745, vision $0.0235).

## Gates observed live

```
$ fablion run projects/engineering-failure --to S4 --no-doctor
... S1 ...
FAILED: S2 gate: review 02_script/script.json, then run `fablion approve engineering-failure script`.
error: stage S2 is not approved           # exit 3

$ fablion approve projects/engineering-failure script
$ fablion run projects/engineering-failure --to S4 --no-doctor
... S3 voice ... S4 timing ...
```

S1's pick gate was exercised the same way on the first generated run (`fablion pick … topic 3`).

## Cache proof

Second run of the frozen, approved project:

```
S1  cached  0.0s  Research facts
S2  cached  0.0s  Script
S3  cached  0.0s  Voice
S4  cached  0.0s  Word timings
total: 0.0s
```

The Gemini variant shows the same 0.0 s / four-cached result.

## Provenance

`fablion status projects/engineering-failure --provenance` prints each call with stage, task, provider/model,
profile, tokens, cost, latency and template hash. Current per-stage totals:

| stage | models | tokens in/out | cost |
|---|---|---:|---:|
| S1 | deepseek-flash, gemini-3.6-flash | 62,349 / 25,582 | $0.0755 |
| S2 | deepseek-v4-pro, gemini-3.6-flash | 166,689 / 76,169 | $0.4745 |
| S8 | gemini-3.1-pro-preview (vision probe) | 2,256 / 1,584 | $0.0235 |

## Model comparison

`engineering-failure@gemini-all` was generated from S2 with the `gemini-all` profile, then voiced and timed:

| variant | tokens in/out | cost | overall | cost/point |
|---|---:|---:|---:|---:|
| engineering-failure (balanced) | 231,294 / 103,335 | $0.5735 | 3 | $0.1912 |
| **engineering-failure@gemini-all** | 50,923 / 6,321 | $0.0983 | **4** | **$0.0246** |

User verdict: **“gemini is better”**. The rating is stored in `reports/compare/engineering-failure.ratings.json`
and merged by `fablion compare`; other criteria are left blank for a later review.

## Vision

`fablion ai vision projects/engineering-failure /tmp/golden-m1-sheet.png --fresh` returned 21 frame labels
(f30 … f1000) in **7.84 s** for **$0.011748** with `gemini-3.1-pro-preview`; JSON validated against
`schemas/vision.schema.json` and stored in `reports/phase5/vision-smoke.json`.

## Checks

- `bash tools/check.sh full`: **17/17 steps passed in 711 s** (smoke, golden, datashort, plaza, crossfade,
  mutation, validate_all, env, tsc, unit, catalog, parity, swift, audio, timing, plaza_audio, boundaries).
- `swift test`: **22 tests**, including gateway empty-content fallback, usage decoding, price/source
  validation, variant copy rules and compare aggregation.
- `node engine/scripts/validate.mjs`: 24 schemas.
- No live API calls in checks; keys stay in the gitignored `.env`.

## Notes / deviations

- After the price-table change, a forced S1 re-run produced only 7 claims, dropping the 9th-century,
  height and reconstruction facts the approved script references. The committed 18-claim facts file (the
  approved research basis) was restored; the regenerated output is kept for audit as
  `reports/phase5/facts-regenerated-2026-11-29.json`. The project was then frozen as `"source": "imported"`
  so its approved artifacts are stable and the cache proof is honest.
- The final full check took 711 s versus 247 s for the immediately preceding run; the machine was under
  memory pressure (8 GB, 55 browser processes). Every step passed both times.
- `muse-all` still uses Gemini for `look_review` because Muse has no vision capability; `profile check`
  accepts all four profiles.
- Phase 6 still owns the director/generation stages S5–S13.
