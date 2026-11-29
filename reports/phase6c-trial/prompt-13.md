=== FABLION V3 · PROMPT 13 (Phase 6c: make the gate pass the golden, wire the solver, re-run) ===

Context: Report 12 (HEAD b9e2a78) got 0/9. A review of the evidence found that most remaining failures are
tooling, not the film:
(1) probe.ts: subjectPoint() returns the actor's feet + 1.2 m (line 76), and the actor box is built upward from
    that point (line 163), so the "head" is checked 1.2 m above the real head. The box is also a 0.9×0.9 m cube,
    but actors are yaw-only billboards, so in a 9:16 close-up the near corners leave the frame and headInside caps
    at 0.5. Reproduced on reports/phase6c-trial/shot_loop_actorfix_shots.json: a feet-anchored box clears shot 4,
    and a flat card box as well clears shots 1 and 6; only shot 9 remains (the cat is out of frame).
    subjectPoint also takes the first matching actor from ANY cast shot and ignores motion (line 72).
(2) ShotLoop.swift:77 still substitutes 3/3/3/3/3 when the eyes call fails. C1 said to remove it.
(3) apply() edits only cams[0]; the mid/end stills are driven by cams[1], so 2 of 3 stills never see the fix.
(4) core/camera/solver.ts is called by nothing; the loop still uses the Swift template().
(5) The stored 1017 calibration is mixed-model (good_30, good_1000, bad_hook were answered by
    gemini-3.1-pro-preview via the old fallback); "gemini-all" ran gemini-3.6-flash, not 3.1-pro. Calibration
    used single frames with no card and no reference; the loop sends strip + card + Pisa reference.
(6) The gate fails the golden: min(5 axes) >= 4 + pisa=true passes 1/6 Pisa frames. Golden 840 (tower + banana,
    no characters) correctly gets characters=1. Pisa yes/no at 7–8/12 is barely above always-"no" (6/12).
Rule for this phase: a check that fails the Pisa golden is a broken check, not a strict one.
Do NOT tag phase6-done.

RULES (unchanged): one feature = one commit, pushed right away; review images <= 1 MB under reports/phase6c/;
Node 22 + .venv; `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live calls;
Pisa + plaza golden unchanged; never delete run artifacts; LLM budget: $5.

FEATURES (each one is a commit)
G1 Probe fixes. Actor box anchored at the feet (at.y), flat (depth <= 0.1 m), sized from the figure (C2
   figureBox × actor scale). The subject position is the actor in the CURRENT shot at frame f (track-aware),
   never the first match across shots. Regression test on shot_loop_actorfix_shots.json: shots 1/4/6 have no
   head-cut; shot 9 still fails (cat out of frame).
G2 Figure boxes (C2 as specified in Prompt 12): card atlas -> docs/catalog.json figureBox per outfit × pose,
   including the head box; the probe and the solver both use it.
G3 Subject roles (C3 as specified) + reject duplicates; migrate Pisa's 15 shots with roles (checks only,
   golden unchanged).
G4 Golden gate invariant (offline, in check.sh full). Render 3 stills for each of Pisa's 15 shots once (sheets
   <= 1 MB under reports/phase6c/golden-gate/) and run every machine check (picture + image checks). Pisa must
   pass 15/15. Any check that fails a Pisa shot is fixed or recalibrated, with the reason recorded. The Phase 6b
   films' shots are run too; record how many still fail.
G5 Eyes v3 = defect veto, not a certificate.
   - Remove the 3/3/3/3/3 default: an eyes failure is retried, then recorded as "eyes-error" and the round fails.
   - Card-conditioned yes/no defects per shot: primary subject missing/unreadable, head cut, camera in/against
     a wall, frame mostly empty lawn/sky, flat single-colour wall, geometry artifacts (polyhedra/hooks), the
     card's action not visible. 1–5 scores are kept as advice only; pisa_quality is logged, never gated.
   - Calibrate in the SAME form as the loop uses: 3-frame strip + card text (+ reference, if the loop sends
     one). Positives: Pisa's 15 shots (G4 strips + their cards). Negatives: >= 15 failing shots from the 6b
     films and trial rounds, each labelled with its true defect. No fallbacks during calibration; record the
     answering model per item; 3 samples per item, majority vote.
   - Pass bar: >= 13/15 Pisa shots with no defect flagged AND >= 13/15 negatives with the correct defect
     flagged. Try deepseek-flash-1017 first, then gemini-3.1-pro-preview. profile check reads the stored record.
     If neither passes, the eyes are advice-only and the gate is machine checks + user approval; say so.
G6 Wire the solver in (C4). ShotLoop calls core/camera/solver.ts (via a small .mts CLI) instead of the Swift
   template(). The solver uses figureBox, raycast occlusion and backdrop visibility, and validates every
   candidate with the probe BEFORE rendering (only probe-clean candidates are rendered). Director fixes change
   template / side / roles (C6 subset), never dist/az deltas; any camera change applies to every cam key of the
   shot. Tests: each template on the Venice + Pisa scenes passes the G1/G4 checks by construction; infeasible
   cases return a usable suggestion.
G7 Re-run (C7): new run id, max 3 rounds, gate = G4 machine checks + G5 veto. Continue to final.mp4 only if
   >= 80 % of shots pass; otherwise stop and report. C5 staging templates and the full director prompt v3 are
   deferred unless the re-run shows staging/story is the main failure.

ACCEPTANCE
- Pisa 15/15 on the machine gate; failed-film shots still fail (rate reported)
- eyes calibration >= 13/15 + >= 13/15 for one model, no fallback, no constant scores (or eyes advice-only, stated)
- G1 regression test passes; solver wired in and tested; Pisa golden unchanged
- re-run per-shot pass rate reported; if >= 80 %: QA-clean final.mp4 + compare + user rating
- `bash tools/check.sh full` + `swift test` pass

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 13 ===
1. Summary: per-shot pass rate; final.mp4 yes/no; user rating
2. Commits: `git log --oneline b9e2a78..HEAD` + pushed HEAD SHA
3. Probe fix: actorfix shots before/after (per check)
4. Golden gate: Pisa per-shot results; checks recalibrated and why; failed-film fail rate
5. Eyes calibration table (model per item, defects flagged, majority, accuracy); gate decision
6. Solver: templates, tests, infeasible cases + suggestions seen
7. Re-run per-shot table: template, rounds, failing checks per round, eyes defects, pass/fail
8. Sheets (paths), costs, compare table
9. Deviations; what still separates the film from Pisa (be candid)
=== END REPORT 13 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 14" to
"=== END PROMPT 14 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

=== END PROMPT 13 ===