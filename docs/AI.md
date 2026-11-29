# AI gateway and live stages

## Providers and keys

`config/models.json` lists providers (`openai-compatible`, `google`, `sarvam`), models with capability flags
(vision, JSON schema, context, prompt caching, thinking) and prices, the default profile, and the search
provider. `config/profiles/<name>.json` maps every task to a model; existing profiles: `balanced`,
`deepseek-all`, `gemini-all`, `muse-all`.

Keys are **never committed**. `fablion keys set <id>` stores a key in the macOS Keychain (service `fablion`);
`fablion keys list` prints ids only; `fablion keys test <id>` checks presence. For local development the
same ids can come from `FABLION_<ID>_KEY` environment variables; `tools/env.sh` loads a gitignored `.env`.
Provider ids used here: `deepseek`, `openai`, `google`, `meta`, `sarvam`, `tavily`.

## Gateway

`FablionCore.LLM` implements OpenAI-compatible, Anthropic and Google adapters over an injectable
`HTTPTransport`. It provides:

- JSON mode / schema validation through `engine/scripts/validate.mjs --schema … --stdin`, with a repair loop
  (max 3 rounds);
- retries with exponential backoff on 429/5xx/timeouts;
- a response cache keyed by provider + model + params + messages (switching models never reuses answers);
- token/cost accounting and redacted request/response logs under `projects/<id>/llm/` (gitignored);
- `usage.json` provenance: task, provider, model, profile, template hash, tokens, cost, repairs, retries,
  latency, cache flag.

## Prompts and commands

Templates live in `prompts/<task>.md` with `{{variables}}` (`topics`, `facts_extract`, `facts_check`,
`script`, `script_review`, plus Phase 6 placeholders).

```bash
fablion new <id> --idea "<text>" --profile balanced
fablion ai topics <project>          # 01_research/topics.json
fablion pick <project> topic <n>     # 01_research/topic.json
fablion ai facts <project>           # Tavily search + extract/check -> facts.json
fablion ai script <project>          # script + review -> 02_script/script.json
fablion ai voice <project>           # Sarvam -> 03_voice/voice.wav + lines/tts
fablion ai timing <project>          # faster-whisper medium -> 04_timing/words.json
fablion approve <project> script
```

`audio/runtime/timing.py` uses the same aligner that produced Pisa: faster-whisper 1.2.1 medium int8,
per-line cut from `a − trim` to `b`, offset `a − trim`, clamped. `tools/timing_calibration.py` gates
Pisa at median ≤ 50 ms and p95 ≤ 120 ms (currently median 0 ms, p95 20 ms).

## Live project

`projects/engineering-failure` is the Phase 5 live run: Venice campanile (1902), 12 facts / 15 sources,
7-line Hindi script, Sarvam voice 34.1 s at pace 1.248, 97 word timings.

## Limitations

The `fablion run` S1–S4 stages still validate imported documents; the live research/script/voice/timing
steps are driven by `fablion ai …` (and the script approval gate is `fablion approve`). Phase 6 will move
the director stages onto the same gateway and can fold these commands into the stage graph.

## Stage graph (Phase 5b)

`project.json` may set `"source": "generated"`. Then `fablion run <id> --to S4` executes:

1. **S1**: generates `01_research/topics.json`, stops with exit 3 asking for
   `fablion pick <id> topic <n>`, then runs search/extract/check into `facts.json`.
2. **S2**: generates `script.json` (auto-tighten ≤ 2 rounds), then stops with exit 3 until
   `fablion approve <id> script`.
3. **S3**: Sarvam voice, then per-line ASR (`03_voice/asr_check.json`), re-synthesizing once if a line is
   below 0.80; hard-fails below 0.70.
4. **S4**: faster-whisper timings.

Pisa and plaza-demo remain `"source": "imported"` and keep the validator stages. Re-running a generated
project is fully cached (0.0 s, $0 LLM).

## Voice budget

`config/voice.json` holds the Pisa calibration: **13.686 Hindi chars per speech second** at pace 1.12,
the pause table `[0.45,0.30,0.35,0.35,0.30,0.40]`, lead 0.25 s, tail 1.304 s, and the 8% length budget.
S3 only accepts pace in `[1.0, 1.25]`; a longer script is sent back to S2, never sped up past the ceiling.

## Rubric

`fablion ai rubric <project>` runs `script_review` on the approved script and stores
`02_script/rubric.json` with hook, clarity, humour, showability, fact traceability and Hindi naturalness
(1–5). A score below 3 on hook or showability triggers one revision before approval.

## Variants and comparison

```bash
fablion variant engineering-failure --profile gemini-all --from S2
fablion run projects/engineering-failure@gemini-all --to S4
fablion compare engineering-failure
```

`variant` copies only the approved inputs before the start stage and sets `ai_profile`; every model keeps
its own cache. `compare` writes `reports/compare/<id>.{md,json}` with models, tokens, cost, repairs, retries,
final-video presence and the human rating table. User preference for the Phase 5 run: **gemini-all** over
the balanced profile, with cost per overall point recorded in the report.

## Vision smoke test

`fablion ai vision <project> <contact-sheet.png>` runs one live `look_review` call through the vision
profile, validates the JSON (`schemas/vision.schema.json`) and stores cost/latency in
`reports/phase5/vision-smoke.json`. Gemini 3.1 Pro returned 21 frame labels in 8.7 s; its price is marked
`price_unknown`.
