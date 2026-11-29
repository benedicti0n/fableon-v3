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
7-line Hindi script, Sarvam voice 34.5 s at pace 1.913, 146 word timings.

## Limitations

The `fablion run` S1–S4 stages still validate imported documents; the live research/script/voice/timing
steps are driven by `fablion ai …` (and the script approval gate is `fablion approve`). Phase 6 will move
the director stages onto the same gateway and can fold these commands into the stage graph.
