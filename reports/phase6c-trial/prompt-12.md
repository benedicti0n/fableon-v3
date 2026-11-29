=== FABLION V3 · PROMPT 12 (Phase 6c core: fix the checkers, camera solver + shot/staging templates, re-run the 1017 trial) ===

Context: the 1017 trial (Report 11, HEAD 13ba49a) got 0/9 shots passing, but the evidence shows tooling bugs:
(1) the critic returns 3/3/3/3/3 for every shot, every round and both eyes models (images not reaching the model,
    or a default fallback). It is not a working gate;
(2) actor checks use the full 2.16 m CARD as the figure box: shot 1 fails head-cut AND "frame the cat larger" at
    once, which is contradictory for a ~0.4 m cat;
(3) subjects have no roles ("campanile" + "caretaker" must both be fully framed, which is impossible; duplicates
    like ["cat","cat"]);
(4) cameras are still LLM-chosen numbers, so head-cut/scale/inside-campanile never converge.
This phase fixes the checkers, makes camera placement a deterministic SOLVER driven by shot templates, adds
minimal staging templates, then re-runs the 1017 trial. 1017 is confirmed vision-capable (thanks for the live
test). Do NOT tag phase6-done yet.

RULES (unchanged): one feature = one commit, pushed right away; review images ≤ 1 MB under reports/phase6c/;
Node 22 + .venv; `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live calls;
Pisa + plaza golden unchanged; never delete run artifacts; LLM budget for the re-run: $5.

FEATURES (each one is a commit)
C1 Critic fix + calibration.
   - Log the raw critic request (confirm the image parts are attached: count, MIME, byte size) and the raw
     response.
   - Remove any default/fallback score: a missing or invalid score is an error that goes through the repair
     loop, never a 3.
   - Calibration set tests/critic/: 6 good frames (Pisa golden: 30, 95, 300, 600, 840, 1000) + 6 bad frames
     (from the failed films: camera in a wall, hidden character, empty lawn, flat orange wall, cut heads,
     polyhedra hook).
   - The eyes model must score good ≥ 4 and bad ≤ 2 with ≥ 10/12 correct, and must say pisa=yes/no correctly
     on ≥ 10/12.
   - Run the calibration live for deepseek-flash-1017 and gemini-3.1-pro-preview. Record the results.
   - A model that fails the calibration cannot be the eyes (profile check enforces it via a stored calibration
     record).
C2 Figure boxes. For every outfit, animal (cat), prop and fx card, measure the DRAWN figure inside its card:
   - alpha bounds;
   - head box: top 25 % of the figure for bean-head humans; the cat's head from its drawing;
   - feet line, width;
   at each pose/mode (stand, march, sit, hold …). Render a card atlas once and compute it in Python. Store it in
   docs/catalog.json (figureBox per outfit × pose, in metres at scale 1).
   Probes and picture checks use figureBox × actor scale, never the card size. Unit test: shot 1's cat no longer
   gets contradictory failures.
C3 Subject roles. shots.json subjects become {primary: [ids] (1–2), secondary: [ids], backdrop: [ids]}:
   - primary: no head-cut, scale per shot size, ≤ 10 % occluded;
   - secondary: ≥ 60 % visible;
   - backdrop pieces: may extend beyond the frame, but ≥ 30 % of their box must be visible.
   Duplicates are rejected. Migrate Pisa's shots (golden unchanged: checks only).
C4 Camera solver + shot templates (core/camera/solver.ts, DOM-free, deterministic).
   Templates, each with target ranges:
     establishing_aerial, wide_hero_lowangle, wide_with_crowd_foreground, medium_character_with_backdrop,
     two_shot, close_reaction, insert_anchor (e.g. the crack), tracking_side (moving subjects),
     forced_perspective, crane_reveal.
   Each template defines:
   - primary figure height as a fraction of the frame (e.g. medium 0.30–0.45, close 0.55–0.75, insert = anchor
     box 0.40–0.70, wide 0.08–0.20);
   - headroom 0.06–0.12;
   - horizontal placement (thirds); horizon band;
   - camera height and elevation range;
   - backdrop visibility; and a default move (push/creep, glide, crane).
   Inputs from the director: template, primary/secondary/backdrop, azimuth preference (side: left|right|front|
   back or a degree range), mood (low/high).
   The solver searches azimuth/elevation candidates, fits distance and fov analytically to the scale/headroom
   targets, and rejects candidates that fail clearance ≥ 1.5 m, occlusion (raycasts to the primary's
   figureBox), camera-inside, or backdrop visibility. It scores the rest (composition error + move continuity
   with the previous shot) and returns explicit cam keys + the chosen params. If infeasible, it returns
   {infeasible, reason, suggestion} (e.g. "move the caretaker 3 m toward the camera side"); the director acts
   on the suggestion.
   shots.json stores the template request AND the resolved keys; the explicit "frame"/zoom/dolly keys remain as
   an override.
   Tests: each template on the Venice scene + the Pisa scene passes all C2/C3/T2 checks by construction;
   infeasible cases return useful suggestions.
C5 Staging templates (core/library/choreo.ts), with params + timing at beats:
   - crowd_evacuate: N townsfolk walk along a path away from an anchor, staggered starts, side/front view auto;
   - official_warns: an official gestures toward an anchor and the crowd turns to look (expr change at a beat);
   - cat_sit_then_flee: sit → look_up at a beat → flee along a path;
   - reaction: a set of actors switch to shock/relief at a beat with a small hop;
   - pigeons_takeoff: a flock lifts off at a beat;
   - workers_at_work: hammer cycles with SFX derivation.
   Catalog entries with params.
C6 Director prompt v3: the director writes story cards, then for each card picks a shot template + subject roles +
   preferences + choreo templates. It NEVER writes raw camera coordinates (an override needs a stated reason).
   Few-shot: the Pisa exemplar mapped to templates (add docs/exemplars/pisa-templates.md: for each of the 15 Pisa
   shots, the template that best matches).
C7 Re-run the 1017 trial from S5 (variant engineering-failure@deepseek-flash-1017; keep the previous rounds, write
   new ones under round_<k> with a new run id).
   - Per-shot loop (max 3): solver → render 3 stills → C2/C3/T2 checks → calibrated eyes (C1) → director fixes
     (template/subject/choreo changes, not coordinates).
   - Continue to final.mp4 only if ≥ 80 % of shots pass the strict check; otherwise stop and report.
   - Then compare (all three films) + user ratings.

ACCEPTANCE
- the critic calibration passes for the chosen eyes model (≥ 10/12), and there are no constant scores
- figureBox/roles/solver/templates tested; Pisa golden unchanged
- the 1017 re-run: per-shot pass rate reported; if ≥ 80 %, a QA-clean final.mp4 + compare + user rating
- `bash tools/check.sh full` + `swift test` pass

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 12 (Phase 6c core) ===
1. Summary: per-shot pass rate of the re-run; final.mp4 yes/no; user rating
2. Commits: `git log --oneline 13ba49a..HEAD` + pushed HEAD SHA
3. Critic calibration table (model, good/bad scores, accuracy, pisa yes/no accuracy) + root cause of the old 3/3/3
4. figureBox examples (human adult stand, cat sit, official) and how the checks changed
5. Solver: templates implemented, test results, infeasible cases + suggestions seen
6. Re-run per-shot table: template chosen, rounds, failing checks per round, eyes scores, pass/fail
7. Sheets: per-shot first vs last round, full film, vs-pisa (paths)
8. Costs (re-run total + per stage) and the compare table
9. Deviations; what still separates the film from Pisa (be candid)
=== END REPORT 12 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 13" to
"=== END PROMPT 13 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

=== END PROMPT 12 ===