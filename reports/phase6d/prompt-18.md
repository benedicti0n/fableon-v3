=== FABLION V3 · PROMPT 18 (Phase 6d: derived sound stage, then the camera/staging solver proven on B + Pisa) ===

Source note: from the Claude Code session the user set up for these handoffs. If prompts from two sources
conflict, stop and ask the user.

Context (HEAD 0661742). Oracle B is rated 8.5/10 ("its good now"), locked and tagged oracle-b-art-v1.
Congratulations, that is the ceiling we needed.
Prompt 17 stopped after R2. Its R1 (sound) and R4–R6 (templates, solver, plan) are this prompt. There is no
"8+ branch" that skips them: the rating gate only decided whether to fix the film before continuing.
Never modify the tagged film's files. All work below writes to new variants or code.
Do NOT tag phase6-done: phase 6 is "AI-directed films at oracle quality", and the director comes in Prompt 19.

HARD RULES
- Do T1→T4 in order without stopping to ask, except for the user's A/B listen in T1, or a blocker you cannot
  fix after 2 honest attempts (then report what you tried).
- No LLM director. LLM ≤ $0.20 (advisory eyes only).
- One feature = one commit, pushed right away. Review images ≤ 1 MB under reports/phase6d/.
- Unchanged: Node 22 + .venv; `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live
  calls; Pisa + plaza golden unchanged; never delete run artifacts.

T1 Event-synced sound as a pipeline stage (S11 "derive cues").
   - engine/scripts/derive_cues.mts reads film.json and writes 11_sfx/cues.json + 10_score score hits, using
     these rules (put the table in docs/AUTHORING.md):
     - flashes[f] → flash + whoosh_cam @f
     - shakes{from,to,gain} → quake bed from..to, level from gain
     - crack rising → dry_crack over the segment
     - each rising collapse/collapseTop segment → stack/crash @from (bigger crash on the final one)
     - detach rising → topple_creak @from, settle @to
     - fx fallingBrick → tok @ (from + 0.85·(progress.to − from)), boing +3 f
     - fx halo → pop + soft pad chord @from
     - fx stars → glock twinkles over the event
     - fx creak → stone_creak @from
     - fx drops → drip ×3 over the event
     - fx dust larger than 20 m → topple_air @from
     - expression change to shock/nervous → one gasp/whoa per shot @ the earliest change
     - expression whistle → whistle instrument @ shot start and +10 f
     - march + move actors → boots/footsteps over the movement
     - beds per shot: busy piazza amb if ≥ 4 actors are visible, wind-only if none
     - score: theme from 0, thins at stage changes, final chord 8 f before the end
   - Non-derivable hits go in an authored 11_sfx/extra_cues.json. For B: bell dong @33, glock rise @263,
     clock bell @727 + soft gulp @732, brass "uh-oh" @444, bell peal 858–882, musicbox 883–996.
   - Coverage check against this list (±3 f), ≥ 90 % required:
     33 bell; 57 topple_creak; 59 gasp; 60 topple_air; 68 crash; 57–95 quake; 116–140 twinkles;
     129 pop+chord; 145 flash+whoosh; 263 glock rise; 312–330 dry_crack; 320/330/341 drips; 402 tok;
     405 boing; 430 stone_creak; 444 uh-oh; 446 whoa; 471/481 whistle; 474–510 footsteps; 565/592
     stone_creak; 664 groan; 672 settle; 727 clock bell; 732 gulp; 762/778/794 crashes; 808 big crash;
     806–827 quake; 828 flash; 858–882 bell peal; 988 final chord.
   - Unit tests for the rules. S11 uses it by default, cached by input hash.
   - New variant engineering-failure@oracle-b-sound: the SAME video frames as oracle-b-art-v1, with only the
     audio re-derived and re-mixed (−15 LUFS / −1 dBTP, voice on top). No re-render: mux the existing picture.
   - Let the user listen to v1 and the new sound back to back, and record which they prefer plus a rating.
     If they prefer the new sound, tag oracle-b-art-v2 (v1 stays tagged).
T2 Shot templates from evidence (docs/exemplars/shot-templates.md).
   - Express each of B's 15 shots (tools/oracle/venice_oracle.py) and Pisa's 15 shots as
     {template, primary, secondary, backdrop, side/azimuth hint, move}.
   - Derive each template's numbers ONLY from those 30 shots: distance in subject heights, camera height,
     fov, look height as a fraction of subject height, foreground offsets (distance, lateral), push/crane
     rates.
   - B's templates: hero_low_wide, wide_with_crowd_foreground, close_low_small_subject, establishing_aerial,
     low_group_with_backdrop, insert_wall_lowangle, two_shot, close_reaction,
     foreground_actor_crowd_crossing + push_in_reveal, forced_perspective, group_reaction_with_backdrop,
     crane_reveal, medium_on_ledge → crane_out. Map Pisa's shots onto these, and add a template only when
     Pisa needs one.
T3 Camera + staging solver (core/camera/solver.ts replaces the stub; new core/staging/place.ts;
   deterministic, DOM-free).
   - Input: template + roles + backdrop + side hint, plus the scene's piece boxes (library-derived) and the
     cast's figure boxes.
   - Output: cam keys, and actor positions where the template stages them (two_shot spacing, foreground
     group, crowd lanes, ledge/anchor placement).
   - Constraints:
     - 9:16 projection fit (vertical AND horizontal fov);
     - headroom; no head-cut;
     - clearance ≥ 1.5 m; occlusion raycasts; no camera inside a piece;
     - backdrop visible;
     - consecutive shots not the same template + azimuth.
   - Infeasible → {reason, suggestion}.
   - REPRODUCTION TESTS (the acceptance):
     (a) B: from shot-templates.md alone, regenerate B's 15 shots (cameras + template-staged actors) on B's
         scene. Per shot: camera position error ≤ 12 % of subject distance, look direction ≤ 6°, fov ±5°;
         machine checks pass. Sheet: reports/phase6d/b-vs-solver.jpg (B still | solver still).
     (b) Pisa: the same for Pisa's 15 shots on the Pisa scene. Sheet: reports/phase6d/pisa-vs-solver.jpg.
     Target: ≥ 13/15 within tolerance for each. A miss gets a template-number fix from evidence, never a
     per-shot special case. Report every per-shot error.
T4 `fablion plan --from-templates <templates.json>`: story cards → templates → solver → shots/cast/tracks/fx.
   - Run it on B's template list as variant engineering-failure@solver-b.
   - Render stills + a draft film; compare with B (sheet + short_qa).
   - No LLM. This is the exact path the director will drive in Prompt 19.

ACCEPTANCE: T1 coverage ≥ 90 % with tests + the user's sound preference recorded; T2 documented from
evidence; T3 reproduction (a) and (b) ≥ 13/15 within tolerance, with misses explained; T4 draft renders
QA-clean; `bash tools/check.sh full` + `swift test` pass.

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 18 ===
1. Sound: coverage table, the user's preference + rating (verbatim), tag if any
2. Commits: `git log --oneline 0661742..HEAD` + pushed HEAD SHA
3. T2 template table (numbers + source shots)
4. T3 per-shot reproduction errors for B and Pisa + sheet paths; infeasible cases + suggestions
5. T4 solver-b sheet + QA + how it differs from B
6. Costs, render times; open issues (be candid)
=== END REPORT 18 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 19" to
"=== END PROMPT 19 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

=== END PROMPT 18 ===