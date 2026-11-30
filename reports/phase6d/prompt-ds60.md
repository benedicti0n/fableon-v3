BEGIN PROMPT
=== FABLION V3 · DS60: a one-minute film, start to finish, DeepSeek ONLY (no Gemini anywhere) ===

Source: the Claude Code session the user set up for these handoffs. If another prompt (e.g. Prompt 18) is
mid-commit, finish and push that one commit first, then start this. Do not interleave the two prompts' commits.
If prompts from two sources conflict, stop and ask the user.

GOAL
Make a ~60 s vertical Hindi Fablion film on a NEW topic, from idea to QA-clean final.mp4, with every LLM and
vision task done by DeepSeek. The quality bar is oracle B (tag oracle-b-art-v1, rated 8.5/10): word-cut shots,
an action or gag in every shot, varied cameras, dressed sets, synced sound, a callback ending.
The topic must NOT be Pisa, Venice or a bell-tower collapse.

MODELS (exact)
- Profile: config/profiles/deepseek-flash-1017.json. All 13 routes (topics, facts_extract, facts_check, script,
  script_review, director_shots, director_scene, director_cast, new_piece_code, look_review, look_fix, score,
  cues) → model id "deepseek-flash" (DeepSeek V4.1 Flash 1017: provider "deepseek",
  base https://api.deepseek.com/v1, vision true, $0.30 in / $1.20 out per 1M), "fallbacks": [] on every route.
- FORBIDDEN:
  - profile "deepseek-all" (it has gemini-3.6-flash fallbacks);
  - profile "balanced" (the repo default, which routes facts_check / script / script_review to
    gemini-3.6-flash and look_review to gemini-3.1-pro-preview);
  - "gemini-all"; any google/openai/meta model; any fallback list that is not [].
  - Do not use deepseek-v4-pro either (no vision; keep one model for a clean comparison).
- Allowed non-LLM services (they are not language/vision models): Sarvam bulbul:v3 TTS (voice); local
  faster-whisper + stable-ts (word timing); Tavily web search with include_answer=false (raw results only; it is
  already false in Search.swift); the local engine/render/audio tools.

RULES
- One feature = one commit, pushed right away.
- Keys only in the Keychain (service "fablion") or the gitignored .env. Never in git, logs, reports or commit
  messages; Authorization/api-key headers stay redacted.
- check.sh never makes live calls. Pisa + plaza golden unchanged. Never modify oracle-b files or tags. Never
  delete run artifacts.
- Node 22 + .venv; run scripts as `/bin/bash <script>`. CLI: F=orchestrator/.build/debug/fablion
  (`swift build --package-path orchestrator` first).
- Review images ≤ 1 MB, under reports/ds60/.
- Do not tag phase6-done. On success, tag ds60-v1.

BUDGETS (hard)
- DeepSeek LLM: ≤ $3.00 total. At $2.00, finish the current stage, then pause and report the spend by stage.
  Measure with `$F status projects/ds60` (cost sum from the manifest).
- Sarvam: ≤ 3 full voice syntheses + ≤ 20 single-line re-syntheses. Tavily: ≤ 30 searches.
- Wall clock: aim for ≤ 6 h. Render on the M1: expect ~3–4 min for 1800 frames (gl angle, 1 worker).

STEP 0. PREFLIGHT (no live LLM calls)
  git status (clean) ; /bin/bash tools/doctor.sh ; swift build --package-path orchestrator
  $F profile check deepseek-flash-1017          -> must print "profile deepseek-flash-1017 OK"
  $F profile show  deepseek-flash-1017          -> every task line "deepseek/deepseek-flash"
  $F keys test deepseek ; $F keys test sarvam ; $F keys test tavily
- Write tools/ds60/assert_profile.py: load the profile + config/models.json; assert every route's model has
  provider "deepseek" and fallbacks == []; exit 1 otherwise. Run it and keep its output.
- Capability probe. Record the results in reports/ds60/preflight.md:
  - PATH A (preferred) if `$F plan --help` works AND reports/phase6d shows the solver B-reproduction passed
    (Prompt 18 T3/T4);
  - PATH B otherwise (`$F ai director` + `$F ai shot-loop`).
  - SOUND-A if engine/scripts/derive_cues.mts exists (Prompt 18 T1); SOUND-B otherwise (DeepSeek score + cues
    routes).

STEP 1. DS0: HARD PROVIDER GUARD (code; commit "feat: DeepSeek-only provider guard")
- In orchestrator/Sources/FablionCore/LLM.swift: before EVERY attempt (primary and each fallback), read the
  allowed providers from env FABLION_ALLOWED_PROVIDERS (comma list) and/or project.json "ai_allowed_providers".
  If the model's provider is not allowed, throw providerNotAllowed(model, provider) BEFORE any network I/O, and
  log the refusal (no key, no headers).
- Unit tests:
  (a) a gemini route under FABLION_ALLOWED_PROVIDERS=deepseek throws and makes no HTTP request (mock transport);
  (b) a deepseek route passes;
  (c) a deepseek route with a gemini fallback: the fallback is refused even after a primary failure.
- tools/ds60/env.sh: `export FABLION_ALLOWED_PROVIDERS=deepseek` plus the usual env.
  `source tools/ds60/env.sh` before EVERY command below.

STEP 2. DS1: 60-SECOND SUPPORT (code; commit "feat: length-parameterized script/voice/director for any
target")
- prompts/script.md hard-codes "420–470 Devanagari characters" (a 32 s budget). Replace it with
  {{chars_min}}–{{chars_max}}, computed from project target_seconds and config/voice.json:
  chars ≈ (target − lead_s − tail_s − (lines−1)·mean(pause_table_s)) · hindi_chars_per_speech_second at pace
  1.12, ±8 %. For 60 s this is ~13–14 lines and ≈ 700–800 chars. Add {{lines_min}}–{{lines_max}}.
- grep for every 32 s / 7-line / 996-frame / 420–470 assumption (orchestrator, prompts, audio, engine scripts)
  and parameterize it. N-line pauses: extend pause_table_s by repeating its mean.
- The director prompts get {{shots_min}}–{{shots_max}} = 26–32 for 60 s (Pisa's rhythm: ~2 s per shot).
- Tests: a 60 s project computes the right budgets; Pisa (32 s) budgets unchanged; check.sh full passes.

STEP 3. PROJECT
  $F new ds60 --idea "<idea>" --target 60 --profile deepseek-flash-1017 --voice sarvam:aditya --pace 1.12
- Default idea if the user gives none: "a surprising true story with a visible physical cause and effect,
  funny and explainable to everyone, with one recurring character for a callback ending".
- Then set project.json "ai_allowed_providers": ["deepseek"]. Confirm "ai_profile": "deepseek-flash-1017".

USER GATES
Topic pick, script approval, look approval and the final rating are the user's.
If the user says "auto" at the start:
- topic = the highest-scored candidate;
- script approved only if facts_check passes and the rubric is ≥ 4 on every axis;
- look approved only if every shot passes the hard checks and ≥ 90 % pass the soft checks.
Record each decision in reports/ds60/gates.md.

STEP 4. S1 RESEARCH (DeepSeek: topics, facts_extract, facts_check; Tavily raw search)
  $F ai topics projects/ds60      -> 3 candidates, each with why-it-is-showable + gag ideas
  $F pick projects/ds60 topic <n>
  $F ai facts projects/ds60
- Accept only if: ≥ 10 facts, each with a source URL; facts_check passes; dates/numbers cross-checked across ≥ 2
  sources where possible.

STEP 5. S2 SCRIPT (DeepSeek: script, script_review)
  $F ai script projects/ds60      (review loop ≤ 3 rounds) ; $F approve projects/ds60 script
  $F ai rubric projects/ds60
- Hindi, numbers written as words, each line cites fact ids, a hook in line 0, a callback in the last line.
  Character count within the DS1 budget.

STEP 6. S3 VOICE + S4 TIMING (Sarvam + local alignment; no LLM)
  $F run projects/ds60 --only S3 ; $F run projects/ds60 --only S4
- Length control: pace only within [1.0, 1.25]. If total voice + tail is outside 57–63 s at those limits, go
  back to S2 and tighten or extend the TEXT (re-approve). Never push pace outside the range.
- Word timing: every word aligned; cuts and beats land 0–3 frames before their word.

STEP 7. DIRECTION (DeepSeek: director_*, new_piece_code, look_review, look_fix)
Exemplars:
- docs/exemplars/pisa-plan.md, plus docs/exemplars/shot-templates.md if it exists;
- docs/exemplars/venice-oracle-plan.md as the B quality bar. The "never give to a director" rule protects the
  Venice test; this is a different topic, so it is allowed here. Note this in the report.
Plan rules (B's grammar):
- 26–32 shots, each 40–110 frames, cut 0–3 f before a word;
- every shot has an action beat on a word (expression change, fx, a track event or movement), and every line has
  at least one gag;
- no two consecutive shots share template + azimuth (±20°); crowd-foreground wides ≤ 30 % of shots;
- the plan must include: ≥ 1 establishing aerial, ≥ 2 close reactions, ≥ 1 insert, ≥ 1 forced-perspective or
  low-angle hero shot;
- one recurring character with a payoff in the final shot;
- sets dressed so that no lawn/sky-only or flat-wall frame occurs; ≥ 3 pieces within 30 m of every staged
  actor.
PATH A:
- DeepSeek writes story cards → a template list (template, primary/secondary/backdrop, side hint, choreo, fx and
  track events at word refs);
- then: $F plan --from-templates projects/ds60/05_shots/templates.json, and the solver writes
  shots/cast/tracks/fx;
- DeepSeek never writes raw coordinates.
PATH B:
- $F ai director projects/ds60 --profile deepseek-flash-1017, then $F run projects/ds60 --from S5 --to S7;
- raw camera overrides need a stated reason.
New set pieces: ≤ 3 via new_piece_code. Each must pass its probe and a stills sheet before use.
Checks, both paths:
- `npx tsx engine/scripts/probe.mts projects/ds60/07_cast/film.json` must report 0 issues;
- `node engine/scripts/validate.mjs projects/ds60` must pass;
- then `$F ai shot-loop projects/ds60` (≤ 3 rounds per shot; fixes change template/roles/staging, not
  numbers, on PATH A).
Eyes:
- `$F ai calibrate --profile deepseek-flash-1017`, and record the result.
- If DeepSeek fails the calibration bar, the eyes are advisory-only, and the gate is machine checks + the user's
  look approval. Say so.
Shot gate:
- HARD (any one fails the shot): camera inside/clearance < 1.5 m, primary head-cut, primary missing/occluded
  > 10 %, lawn+sky or a flat single colour > 50 % of the frame.
- SOFT: everything else in the picture/image checks.
- Continue to render only if 100 % of shots pass HARD and ≥ 90 % pass SOFT.
- Otherwise, after 3 rounds: STOP before render. Report with the sheets and no final.mp4.

STEP 8. S8 LOOK
- Sheets in reports/ds60/:
  - contact.jpg (3 stills per shot: a+4, mid, b−3);
  - vs-oracle-b.jpg (6 matching beats: hook, reaction, insert, aerial, climax, ending);
  - vs-pisa.jpg.
- `$F ai vision projects/ds60 reports/ds60/contact.jpg` (DeepSeek look_review; advisory).
- Then: $F approve projects/ds60 look

STEP 9. S9 RENDER
  $F run projects/ds60 --only S9     (M1, gl angle, 1 worker, resumable chunks)

STEP 10. S10–S12 SOUND
- SOUND-A: engine/scripts/derive_cues.mts from film.json events + a DeepSeek `cues` call for the non-derivable
  extra_cues.json (bells, stings, musical rises).
- SOUND-B: $F run projects/ds60 --from S10 --to S12 (DeepSeek score + cues routes).
- Coverage check (tools/ds60/cue_coverage.py): every flash, shake, collapse/track jolt, fx event and shock
  expression change has a hit within ±3 frames. ≥ 95 % required; list the misses.
- Mix: −15 LUFS / −1 dBTP, voice on top, music ducked under the voice.

STEP 11. S13 MUX + QA
  $F run projects/ds60 --only S13
- short_qa must be clean:
  - 1080×1920, 30 fps, duration 57–63 s;
  - black [], unplanned white [], frozen spans ≥ 12 f [], pops [];
  - loudness −15 ± 1 LUFS, peak ≤ −1 dBTP.

STEP 12. NO-GEMINI PROOF (reports/ds60/no-gemini-proof.md)
- assert_profile.py output (STEP 0) and the DS0 unit-test results.
- `$F status projects/ds60 --provenance`: one line per LLM call. tools/ds60/audit_calls.py parses the
  project's llm/ usage logs and the manifest, then prints the count per route and model. FAIL if any call has
  provider ≠ deepseek, model ≠ deepseek-flash, or a non-empty fallback_from.
- grep -ri "gemini\|generativelanguage\|googleapis" projects/ds60/llm  -> must be empty.
- The guard's refusal log: must be empty (no blocked attempts). If non-empty, explain which code path tried.
- Costs: per stage, per route, total (DeepSeek), plus Sarvam characters/calls and Tavily searches.

FAILURE / RETRY POLICY
- Transient API errors (timeouts, 429, 5xx): retry the SAME model 3× with backoff (2 s, 8 s, 30 s). Never switch
  model or provider.
- Invalid JSON/schema: the gateway repair loop (≤ 2 repairs), then one fresh call; then the stage fails.
- A stage fails twice → STOP. Report the stage, the error (keys redacted), the last good artifact and the spend.
- Content loops: script ≤ 3 review rounds; facts ≤ 2 regenerations; shots ≤ 3 rounds each; new pieces ≤ 2
  attempts each; QA fix loops ≤ 2 (re-run only the failing stage; the graph is cached).
- Voice: line-level resynthesis for misaligned lines; text changes need script re-approval.
- Render: resume failed chunks; ≤ 2 retries.
- Budget breach: stop at the cap, report. Never silently degrade (no lower resolution, no skipping sound or QA).
- Any refusal from the DS0 guard is a bug: stop and report it. Never bypass the guard.

ARTIFACTS
- projects/ds60/: all stage outputs; final.mp4 is untracked; 13_qa/report.md.
- reports/ds60/: preflight.md, gates.md, topics.md, script.md (Hindi + meaning per line), plan.md (shot table:
  frames, word, template/camera, what we see, gag, sound), contact.jpg, vs-oracle-b.jpg, vs-pisa.jpg,
  calibration.md, cue_coverage.md, no-gemini-proof.md, costs.md, report.md.

ACCEPTANCE
- final.mp4 57–63 s, QA clean, probe 0 issues, 100 % HARD / ≥ 90 % SOFT shot pass.
- No-Gemini proof passes: 0 non-DeepSeek calls, 0 fallbacks, guard tests pass, grep empty.
- DeepSeek spend ≤ $3.00, itemized.
- `bash tools/check.sh full` + `swift test` pass; Pisa/plaza golden unchanged; oracle-b untouched.
- The user rates the film 1–10 with notes (`fablion rate`), recorded verbatim.
  ≥ 7 = oracle-class for an AI-directed film; target 8.5 (B). Tag ds60-v1 if ≥ 7.

REPORT: send to the Claude Code session when done (or when stopped), then wait for the user
=== FABLION V3 · REPORT DS60 ===
1. Outcome: final.mp4 path + duration, or where it stopped and why; the user's rating (verbatim)
2. Commits: `git log --oneline <start>..HEAD` + pushed HEAD SHA
3. Path used (A/B, SOUND-A/B) and why
4. Topic, facts (count, sources), script (lines, chars, pace, voice length)
5. Shot table summary + HARD/SOFT pass rates + rounds per shot; eyes calibration result
6. Cue coverage; QA output
7. No-Gemini proof summary (calls per route/model, fallbacks 0, guard refusals 0)
8. Costs (DeepSeek by stage/route; Sarvam; Tavily); render time
9. Candid gap to oracle B, per shot where relevant
=== END REPORT DS60 ===
END PROMPT