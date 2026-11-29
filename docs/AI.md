# AI gateway and live stages

## Providers, keys, prices

`config/models.json` lists providers (`openai-compatible`, `google`, `sarvam`), models with capability flags
(vision, JSON schema, context, prompt caching, thinking), prices with their source and date, the default
profile, and the search provider. `config/profiles/<name>.json` maps every task to a model and an explicit
fallback list; profiles: `balanced`, `deepseek-all`, `gemini-all`, `muse-all`.

Keys are **never committed**. The live setup reads `FABLION_<ID>_KEY` variables from a gitignored `.env`
through `tools/env.sh`; `fablion keys list` prints ids only and `fablion keys test <id>` checks presence
without printing the value. The old Keychain lookup is still accepted as a fallback by the binary, but no
Keychain item is used here. Provider ids: `deepseek`, `openai`, `google`, `meta`, `sarvam`, `tavily`.

Prices are USD per 1M tokens, verified on **2026-11-29**:

| model | input | output | source |
|---|---:|---:|---|
| `deepseek-v4-pro` | 1.32 | 3.96 | api-docs.deepseek.com/quick_start/pricing (peak; off-peak is half) |
| `deepseek-flash` | 0.30 | 1.20 | api-docs.deepseek.com/quick_start/pricing (peak; off-peak is half) |
| `gpt-5.5` | 5.00 | 30.00 | platform.openai.com/docs/pricing (standard, <272K context) |
| `gpt-5.4-mini` | 0.75 | 4.50 | platform.openai.com/docs/pricing (standard) |
| `gemini-3.6-flash` | 0.75 | 3.75 | ai.google.dev/gemini-api/docs/pricing (standard, through 2026-12-31) |
| `gemini-3.1-pro-preview` | 2.00 | 12.00 | ai.google.dev/gemini-api/docs/pricing (prompts ≤200k) |
| `muse-spark-1.3` | 1.25 | 4.25 | api.meta.ai/pricing (authenticated console) |
| `muse-spark-1.3-contributor` | 0.10 | 0.20 | api.meta.ai/pricing (contributor tier) |

`ModelRouting.check` rejects a model with a missing/zero price, a missing `price_source` URL or date, or a
profile fallback that is not in `config/models.json`.

## Gateway

`FablionCore.LLM` implements OpenAI-compatible, Anthropic and Google adapters over an injectable
`HTTPTransport`. It provides:

- JSON mode / schema validation through `engine/scripts/validate.mjs --schema … --stdin`, with a repair loop
  (max 3 rounds);
- retries with exponential backoff on 429/5xx/timeouts;
- explicit fallbacks: each route may list `fallbacks`; a missing key, transport error, HTTP error, empty
  content (including reasoning-only or `finish=length`) or an unparseable body moves to the next model.
  `completeJSON` validation/repair happens after a model succeeds;
- a response cache keyed by provider + model + params + messages (switching models never reuses answers);
  `useCache: false` / `fablion ai vision … --fresh` forces a live call;
- token/cost accounting and redacted request/response logs under `projects/<id>/llm/` (gitignored);
- per-call provenance: task, stage, provider, model, profile, template hash, tokens, cost, repairs, retries,
  latency, cache flag and `fallback_from` when a fallback answered.

## Provenance in the manifest and status

Every successful stage records the LLM calls it made in `manifest.json` (`StageRecord.usage`). This is the
per-stage provenance: `fablion status <project>` sums models/tokens/cost per stage from the manifest, and
`fablion status <project> --provenance` prints one line per call. Projects whose calls predate the manifest
field can be migrated with `fablion provenance <project>`, which also recomputes cost from the current price
table. The raw `llm/usage.json` remains the append-only call log.

## Prompts and commands

Templates live in `prompts/<task>.md` with `{{variables}}` (`topics`, `facts_extract`, `facts_check`,
`script`, `script_review`, plus Phase 6 placeholders).

```bash
fablion new <id> --idea "<text>" --profile balanced
fablion ai topics <project>          # 01_research/topics.json
fablion pick <project> topic <n>     # 01_research/topic.json
fablion ai facts <project>           # Tavily search + extract/check -> facts.json
fablion ai script <project>          # script + review -> 02_script/script.json
fablion ai rubric <project>          # script_review -> 02_script/rubric.json
fablion ai voice <project>           # Sarvam -> 03_voice/voice.wav + lines/tts
fablion ai timing <project>          # faster-whisper medium -> 04_timing/words.json
fablion approve <project> script
```

`audio/runtime/timing.py` uses the same aligner that produced Pisa: faster-whisper 1.2.1 medium int8,
per-line cut from `a − trim` to `b`, offset `a − trim`, clamped. `tools/timing_calibration.py` gates
Pisa at median ≤ 50 ms and p95 ≤ 120 ms (currently median 0 ms, p95 20 ms).

## Live project

`projects/engineering-failure` is the Phase 5 live run and is now frozen as `"source": "imported"` after
generation and approval:

- 18 facts / 12 sources (Tavily), confidence and conflicts checked.
- 7-line Hindi script, 450 code points, cat hook, Hindi number words; approved.
- Rubric: hook 4, clarity 4, humour 3, showability 4, fact traceability 4, Hindi naturalness 4.
- Sarvam `bulbul:v3`, speaker `aditya`, pace **1.234**, **33.17 s / 996 frames**.
- faster-whisper medium int8, **98 words**; per-line ASR min **0.821** (all lines ≥ 0.821).
- Cumulative LLM spend: **$0.5735** (S1 $0.0755, S2 $0.4745, two live vision calls $0.0235).

## Stage graph (Phase 5b)

`project.json` may set `"source": "generated"`. Then `fablion run <id> --to S4` executes:

1. **S1**: generates `01_research/topics.json`, stops with exit 3 asking for
   `fablion pick <id> topic <n>`, then runs search/extract/check into `facts.json`.
2. **S2**: generates `script.json` (auto-tighten ≤ 2 rounds), then stops with exit 3 until
   `fablion approve <id> script`. The approval file stores the S2 stage hash.
3. **S3**: Sarvam voice, then per-line ASR (`03_voice/asr_check.json`), re-synthesizing once if a line is
   below 0.80; hard-fails below 0.70.
4. **S4**: faster-whisper timings.

Pisa and plaza-demo remain imported. A generated project can be frozen as `"source": "imported"` once its
script is approved; `engineering-failure` and its Gemini variant are frozen that way. Re-running a frozen
project is fully cached (0.0 s, $0 LLM).

## Voice budget

`config/voice.json` holds the Pisa calibration: **13.686 Hindi chars per speech second** at pace 1.12,
the pause table `[0.45,0.30,0.35,0.35,0.30,0.40]`, lead 0.25 s, tail 1.304 s, and the 8% length budget.
S3 only accepts pace in `[1.0, 1.25]`; a longer script is sent back to S2, never sped up past the ceiling.

## Rubric

`fablion ai rubric <project>` runs `script_review` on the approved script and stores the rubric (hook,
clarity, humour, showability, fact traceability, Hindi naturalness; 1–5) in
**`02_script/script.meta.json`**, together with the script SHA-256 and the review notes. `02_script/rubric.json`
is kept as a focused sidecar. `script.json` stays a bare line array for the renderer; the metadata sidecar is
the "script meta". S2 refuses a stale meta file whose hash no longer matches `script.json`. A score below 3
on hook or showability triggers one revision before approval.

## Variants and comparison

```bash
fablion variant engineering-failure --profile gemini-all --from S2
fablion run projects/engineering-failure@gemini-all --to S4
fablion compare engineering-failure
```

`variant` validates the start stage, copies only the approved inputs before it and sets `ai_profile`; every
model keeps its own cache. `compare` writes `reports/compare/<id>.{md,json}` with models, tokens, cost,
repairs, retries, final-video presence, the per-call provenance totals and ratings merged from
`reports/compare/<id>.ratings.json` (preferred variant, overall score, cost per rating point).

Phase 5 result: the Gemini variant cost **$0.0983** against **$0.5735** for the balanced main run; the user
preferred **gemini-all** (overall 4 vs 3), so its cost per overall point is **$0.0246** vs **$0.1912**.

## Vision smoke test

`fablion ai vision <project> <contact-sheet.png> [--fresh]` runs one live `look_review` call, validates the
JSON (`schemas/vision.schema.json`) and stores cost/latency in `reports/phase5/vision-smoke.json`.
The fresh Phase 5 call returned **21 frame labels in 7.84 s for $0.011748** with Gemini 3.1 Pro.

## Limitations

Phase 6 still owns the director/generation stages (`S5`–`S13`); the live AI work in this phase is S1–S4,
the rubric, variants and the vision probe. `muse-all` keeps Gemini for `look_review` because Muse has no
vision capability.

## Director (Phase 6)

`fablion ai director <project> [--profile <name>]` runs one persisted conversation
(`projects/<id>/llm/director.jsonl`): `director_shots` (beats + shots + frame cameras), `director_scene`
(scene + tracks), `director_cast` (cast + fx). The system prompt carries `docs/AUTHORING.md` and
`docs/catalog.json`; the user prompts carry the approved script, word ids/frames, Pisa excerpts and the exact
JSON shape. Output is schema-checked by `schemas/director_*.schema.json`, written to `05_shots`, `06_scene`
and `07_cast`, and summarized in `05_shots/plan.md`. The S5 beat resolver turns word anchors into frames;
`engine/scripts/probe.mts` then checks subject framing, near-lens objects and camera collisions before render.

The current model sometimes emits booleans in numeric fields; the command normalizes versions and track
booleans, but a repair loop fed by the validator/probe errors is the next hardening step.
