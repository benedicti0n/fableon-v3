BEGIN PROMPT
=== FABLION V3 · DS60-v2: Boston Molasses Flood, DeepSeek-only, on the solver path ===

Source: the Claude Code session the user set up for these handoffs. If prompts from two sources conflict,
stop and ask the user.
Unchanged from reports/phase6d/prompt-ds60.md (re-read it): MODELS (profile deepseek-flash-1017, model
deepseek-flash, fallbacks []), the DS0 provider guard (source tools/ds60/env.sh before every command), BUDGETS,
the FAILURE/RETRY POLICY, ARTIFACTS, the HARD/SOFT shot gate, QA, and the NO-GEMINI PROOF.
Project: projects/ds60 (reuse it; S1 research is good and stays cached).

WHAT DS60 v1 TAUGHT (HEAD 6fb2622)
Worked: the guard and audit (121 calls, all deepseek-flash, 0 fallbacks, $0.33), research, a 14-line script,
and a 60.9 s voice.
Failed, 0/16:
(1) PATH B: DeepSeek wrote raw cameras (second time after the Venice 0/9);
(2) 16 shots instead of 26–32, shot-length fails on 13/16, and nothing rejected the plan;
(3) the wrong set: Venice piazzaProps (café umbrellas, flags, columns), a medieval crenellated wall and a green
    lawn in 1919 Boston; the tank is a longBuilding box; no molasses wave;
(4) eyes-error on 7/16 shots;
(5) integrity:
    - OpenCode hand-edited the script to add the newsboy. OpenCode is not DeepSeek, so the script is no longer
      DeepSeek-only;
    - the auto gate (rubric ≥ 4 on every axis) was overridden with humour 2.

NEW RULE: CONTENT AUTHORSHIP
- All film content must come from logged DeepSeek calls (and deterministic tools fed by them). This covers
  script text, story cards, the template list/plan, set and piece choice, the code of new set pieces for this
  film, staging, and extra cues.
- OpenCode may write GENERIC engine/infrastructure code (validators, solver, tags, bug fixes), run commands,
  and pass DeepSeek its validator messages.
- OpenCode must NOT hand-edit any content file, nor write topic-specific piece code.
- To change content: re-call DeepSeek with the requirement in its prompt.
- Gates are never overridden. If DeepSeek cannot meet a gate within its round limit: STOP and report.
- New audit tools/ds60/audit_authorship.py:
  - Every content file in projects/ds60 (02_script, 05_shots, 06_scene, 07_cast, 10_score, 11_sfx) and every
    library-ext piece created for ds60 must byte-match the output of a manifest-recorded stage run whose
    provenance lists DeepSeek call ids.
  - Any post-stage edit = FAIL.
  - The audit goes into no-gemini-proof.md.

V0 PREREQUISITE: finish Prompt 18 T1–T4 first (reports/phase6d/prompt-17.md + Claude's Prompt 18):
- T1 derive_cues stage;
- T2 shot-templates.md from B + Pisa;
- T3 camera + staging solver with the reproduction tests (B ≥ 13/15 and Pisa ≥ 13/15 within tolerance);
- T4 `fablion plan --from-templates`.
If T3's reproduction fails, STOP and report. Do not run DS60 on PATH B again.
V1 PLAN VALIDATOR (generic; engine/scripts/plan_check.mts + wired into S5; unit tests).
- Rejects a plan before any still is rendered when:
  - the shot count is outside the DS1 budget (26–32 for 60 s);
  - a shot is outside 40–110 frames;
  - a cut is not 0–3 f before a word onset;
  - two consecutive shots share template + azimuth (±20°);
  - a shot has no action beat on a word (expression change / fx / track event / movement);
  - the recurring character has no payoff in the final shot;
  - an anachronistic piece/outfit/prop is used (see V2).
- On rejection, its messages go back to DeepSeek (director_shots) for a revision, ≤ 3 rounds. Still failing:
  STOP.
V2 ERA/PLACE TAGS (generic): add tags {era: [from, to], region, style} to every catalog piece, outfit and prop.
- Examples: piazzaProps = Venice/Italy; crenellatedWall = medieval; groundPlane lawn = generic rural/park;
  campanile/basilica/arcadeRow = Venice.
- The director gets a catalog filtered by the story's era + place (Boston 1919: generic + "US 1900s"
  pieces); the V1 validator flags anything outside the filter.
V3 EYES-ERROR ROOT CAUSE: log the 7 failed DeepSeek vision calls (image count, MIME, bytes, HTTP status, error
   body; keys redacted). Fix the cause (size limits, format, JSON), re-run
   `$F ai calibrate --profile deepseek-flash-1017`, and record the result. If calibration still fails, the eyes
   are advisory-only (say so).
V4 SCRIPT v2, DeepSeek only:
- Discard the hand-edited script. Re-run S2 with these requirements in DeepSeek's prompt:
  - a recurring newsboy character with a callback in the last line;
  - humour (one light gag per line, visual, never mocking the 21 victims);
  - facts cited per line;
  - the DS1 character budget.
- Review loop ≤ 3 rounds, until the rubric is ≥ 4 on EVERY axis, humour included. Then the S3 voice (Sarvam
  synthesis 2 of 3) and S4 timing (57–63 s, pace within [1.0, 1.25]).
V5 SET DESIGN PASS (DeepSeek: director_scene + new_piece_code).
- DeepSeek lists, per story card, what must be visible, then maps it to era-filtered catalog pieces and writes
  library-ext code for what is missing.
- Expected (DeepSeek decides the details):
  - molassesTank: riveted steel cylinder ≈ 15 m tall, ≈ 27 m diameter, a ladder; states: leak streaks,
    bursting plates;
  - molassesWave: a glossy brown wave volume with a progress track (rise from the tank → travel along a street
    path at ≈ 7.5 m height → flatten into a knee-deep pool);
  - elevatedRailway: the Atlantic Avenue El, girders + a train car; state: girder buckle;
  - North End brick tenement rows (houseRows with a brick style, if it can't be done in catalog params);
  - a harbour wharf (pier + water) with a ship's mast.
- Limits: ≤ 5 new pieces, ≤ 2 attempts each. Each must pass probe boxes (library-derived), a stills sheet
  (reports/ds60/pieces/<id>.jpg) and an advisory DeepSeek look review before the director may use it. OpenCode
  may fix only generic engine bugs these pieces expose, documented as such.
V6 DIRECT ON PATH A:
- DeepSeek story cards → template list (template, roles, backdrop, side hint, choreo, fx/track events at word
  refs) → `$F plan --from-templates` → solver → V1 validator → probe (0 issues) → stills.
- Then `$F ai shot-loop` (≤ 3 rounds; fixes change template/roles/staging/events, never raw numbers).
- Exemplars: pisa-plan.md, shot-templates.md, venice-oracle-plan.md (allowed: different topic).
- Gate: 100 % HARD, ≥ 90 % SOFT, otherwise STOP before render with sheets.
V7 Finish as DS60 STEPS 8–12:
- look sheets (contact, vs-oracle-b, vs-pisa) → look approval (auto rule, never overridden);
- render (M1);
- sound = derive_cues + DeepSeek extra cues, coverage ≥ 95 %;
- mux/QA (57–63 s, clean);
- NO-GEMINI PROOF + AUTHORSHIP AUDIT;
- the user rates 1–10 (verbatim). Tag ds60-v2 if ≥ 7.

BUDGET: DeepSeek ≤ $3.00 for V3–V7 (v1 spent $0.33). Sarvam: this is full synthesis 2 of 3. Commit rules
unchanged (one feature = one commit, pushed; review images ≤ 1 MB under reports/ds60/).
`bash tools/check.sh full` + `swift test` must pass; Pisa/plaza golden and oracle-b untouched. No phase6-done
tag.

REPORT: send to the Claude Code session when done (or stopped), then wait for the user
=== FABLION V3 · REPORT DS60-v2 ===
1. Outcome + the user's rating (verbatim), or where it stopped and why
2. Commits: `git log --oneline 6fb2622..HEAD` + pushed HEAD SHA
3. V0 reproduction results (B, Pisa) with sheet paths
4. V1/V2: plan rejections and DeepSeek revisions (rounds, messages); anachronisms caught
5. V3: eyes-error cause + fix + calibration result
6. V4: script rounds + final rubric (all axes) + voice length/pace
7. V5: pieces built (attempts, sheets, review notes)
8. V6: shot table + HARD/SOFT pass rates + rounds
9. Sound coverage, QA, NO-GEMINI PROOF + AUTHORSHIP AUDIT summary, costs
10. Candid gap to oracle B
=== END REPORT DS60-v2 ===
END PROMPT