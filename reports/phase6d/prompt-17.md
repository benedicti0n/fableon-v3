=== FABLION V3 · PROMPT 17 (Phase 6d: finish the oracle (synced sound as a stage), then the camera/staging solver proven on B + Pisa) ===

Source note: from the Claude Code session the user set up for these handoffs. If prompts from two sources
conflict, stop and ask the user.

Context (HEAD 5735bcf). B was rated 7/10: "B is better. The cat looks bad but the direction is good; the art
could have been better." The art pass is a real improvement: paving contrast, brick, rubble, props, cat.
Keep it. Two oracle gaps remain:
(a) sound: the event-synced cue list was skipped three times (Phase 6b stems again), so the bell, brick,
    whistle, halo and collapse jolts have no hits;
(b) golden ending: `rebuilt` washes the tower to pale grey-white under a heavy purple grade (S14/S15).
Then the real goal: what Claude did by hand (cameras + staging) becomes code, so a cheap director only picks
templates. B and Pisa are the tests.
Do NOT modify B's cameras or staging. Do NOT tag phase6-done.

HARD RULES
- Do R1→R6 in order without stopping to ask, except for the user rating in R3, or a blocker you cannot fix
  after 2 honest attempts (then report).
- No LLM director in this prompt. LLM ≤ $0.20 (advisory eyes only).
- One feature = one commit, pushed right away. Review images ≤ 1 MB under reports/phase6d/.
- Unchanged: Node 22 + .venv; `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live
  calls; Pisa + plaza golden unchanged; never delete run artifacts.
- If the user's art re-rating (pending now) has notes, do those first, as R0, before R1.

R1 Event-synced sound as a pipeline stage (S11 "derive cues"), not hand-copied stems.
   - New engine/scripts/derive_cues.mts reads film.json and writes 11_sfx/cues.json + 10_score score hits
     using these rules (put the table in docs/AUTHORING.md):
     - flashes[f] → flash + whoosh_cam @f
     - shakes{from,to,gain} → quake bed from..to, level from gain
     - track segment start where crack rises → dry_crack over the segment
     - each collapse/collapseTop segment that rises → stack/crash @from (bigger crash on the final one)
     - detach rising → topple_creak @from, settle @to
     - fx fallingBrick → tok @ (from + 0.85·(progress.to − from)), boing +3 f
     - fx halo → pop + soft pad chord @from
     - fx stars → glock twinkles over the event
     - fx creak → stone_creak @from
     - fx drops → drip ×3 over the event
     - fx dust larger than 20 m → topple_air @from
     - expression change to shock/nervous → one gasp/whoa per shot @ the earliest change
     - expression whistle → whistle instrument @ shot start and +10 f
     - crowd move (march + move) → boots/footsteps over the movement
     - beds per shot: busy piazza amb if ≥ 4 actors are visible, wind-only if none
     - score: theme from 0, thins at stage changes, final chord 8 f before the end
   - Non-derivable hits go in a small authored 11_sfx/extra_cues.json. For B: bell dong @33, glock rise @263,
     clock bell @727 + soft gulp @732, brass "uh-oh" @444, bell peal 858–882, musicbox 883–996.
   - Acceptance: B's derived + extra cues cover ≥ 90 % of Prompt 16's Q2 cue list within ±3 frames. Report
     the per-hit table. Unit tests for the rules. Wire it into the stage graph as S11's default; it stays
     cached by input hash.
R2 Golden ending fix: `rebuilt` = the same brick, only slightly brighter and cleaner, never grey-white.
   Golden grade: warm (sky orange→pink, shadows warm violet at most 30 % strength). Before/after stills at
   832, 879, 912, 993.
R3 Re-render B (art pass + R1 + R2) → short_qa clean → the user rates (1–10, as B was) with notes. Record
   verbatim.
R4 Shot templates from evidence, not invention.
   - docs/exemplars/shot-templates.md: express each of B's 15 shots and Pisa's 15 shots as
     {template, primary, secondary, backdrop, side/azimuth hint, move}.
   - Derive each template's numbers from those 30 shots, using the scripts' own values:
     - camera distance in subject heights;
     - camera height;
     - fov;
     - look height as a fraction of subject height;
     - foreground offsets (distance and lateral, in metres);
     - push/crane rates.
     B already gives:
     - hero_low_wide: 1.5×H, h 1.5, fov 60, look 0.17H;
     - wide_with_crowd_foreground: ~1.0×H, crowd at 5–7 m, lateral ±1.5 m;
     - close_low_small_subject: 2.7 m, h 0.3, fov 30;
     - establishing_aerial: ~350 m, el ~25°, glide −15 %;
     - low_group_with_backdrop: group at 6–8 m, h 0.8, fov 60;
     - insert_wall_lowangle;
     - two_shot: 5.5 m, h 1.3, fov 42, ±0.6 m perpendicular, backdrop 5–10 m behind;
     - close_reaction: 4.9 m, h 1.5, fov 40, push 0.0035;
     - foreground_actor_crowd_crossing + push_in_reveal;
     - forced_perspective: subject 1.8 m, h 0.12, fov 66, pitch ~28°;
     - group_reaction_with_backdrop: 7.5 m, h 1.25, fov 45, oblique 35°;
     - crane_reveal;
     - medium_on_ledge → crane_out.
R5 Camera + staging solver (core/camera/solver.ts + core/staging/place.ts; deterministic, DOM-free).
   - Input: template + roles + backdrop + side hint, plus the scene's piece boxes and the cast's figure boxes.
   - Output: cam keys, and actor positions where the template stages them (two_shot spacing, foreground
     group, crowd lanes).
   - Constraints: 9:16 projection fit (vertical AND horizontal fov), headroom, no head-cut, clearance
     ≥ 1.5 m, occlusion raycasts, backdrop visible, no camera inside, consecutive shots not the same
     template + azimuth.
   - Infeasible → {reason, suggestion}.
   - REPRODUCTION TESTS (the acceptance), each with a side-by-side sheet:
     (a) B: from shot-templates.md alone, regenerate B's 15 shots on B's scene. Per shot: camera position
         error ≤ 12 % of subject distance, look direction ≤ 6°, fov ±5°, and B's machine checks pass.
         Sheet: reports/phase6d/b-vs-solver.jpg.
     (b) Pisa: the same for Pisa's 15 shots on the Pisa scene. Sheet: reports/phase6d/pisa-vs-solver.jpg.
     Report per-shot errors. A shot that misses gets a fix to the template numbers (from evidence), not a
     special case.
R6 `fablion plan --from-templates <templates.json>`: build a film from a template list (story cards →
   templates → solver → shots/cast). Run it on B's template list and render stills (plan = solver output, no
   LLM). This is the path the director will drive in Prompt 18.

ACCEPTANCE: R1 cue coverage ≥ 90 % with tests; R2 stills; B re-rated; templates documented from evidence;
solver reproduction (a) and (b) within tolerance on ≥ 13/15 shots each, with the misses explained; R6 runs;
`bash tools/check.sh full` + `swift test` pass.

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 17 ===
1. Ratings verbatim (art re-rating, R3 re-rating)
2. Commits: `git log --oneline 5735bcf..HEAD` + pushed HEAD SHA
3. R1 per-hit coverage table (+ substitutions)
4. R2 before/after paths
5. R4 template table (numbers + which shots each came from)
6. R5 reproduction errors per shot for B and Pisa + sheet paths; infeasible cases + suggestions
7. R6 output stills path
8. Costs, render times; what still separates B from Pisa (be candid)
=== END REPORT 17 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 18" to
"=== END PROMPT 18 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

=== END PROMPT 17 ===