=== FABLION V3 · PROMPT 14 (Phase 6c-3: Venice set + staging + the ORACLE film, authored like Pisa) ===

This SUPERSEDES both Prompt 13 texts: the saved G1–G7 (reports/phase6c-trial/prompt-13.md) and Claude's D1–D8.
G1 and the G5 default-removal are done (thanks: the probe findings were spot on). G2/G3/G4/G6 and the calibrated
eyes veto move to Prompt 15; they are not dropped.

Why this order: four shot-loop re-runs each gave 0/9, and they can't do better:
- the per-frame gate (all scores ≥ 4 + pisa=true) passes only 1/6 real Pisa frames;
- the remaining image failures (flat wall, lawn+sky) come from the plan and the set: 9 uniform 90 f shots
  (one 286 f), no actions, a paved square on a 400 m lawn with buildings 40 m away.
Pisa itself was authored by hand (explicit zoom/dolly keys + stills checks), not solved. So first we build the
Venice film the same way. That measures the engine/library ceiling and gives the user a film to judge. The
solver must later reproduce this kind of framing automatically (Prompt 15).

HARD RULES FOR THIS PROMPT
- NO shot-loop re-runs and NO LLM director. LLM budget ≤ $0.50 (advisory eyes logging only).
- Do O1→O6 in order without stopping to ask. Stop only for the user rating in O5, or a blocker you cannot fix
  after 2 honest attempts (then report what you tried).
- One feature = one commit, pushed right away. COMMIT review images (≤ 1 MB each) under reports/phase6c3/.
  Claude must be able to see every sheet named in the report.
- Unchanged: Node 22 + .venv; `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live
  calls; Pisa + plaza golden unchanged; never delete run artifacts. Do NOT tag phase6-done.

O1 Venice set v2 (variant engineering-failure@oracle, 06_scene), roughly the real layout. x = east, z = south.
   - campanile at (0,0), scaled to 98.6 m total (e.g. width 12, shaft 50, belfry 11, attic 10, spire 17.6);
   - basilica façade ~25 m east, facing west;
   - Procuratie Nuove: arcadeRow, 3 storeys, along the south edge ~12 m from the campanile, running ~150 m west;
   - Procuratie Vecchie: along the north edge ~70 m away;
   - piazzetta: south of the campanile to the lagoon (waterPlane from ~110 m south), with a long Doge's-palace
     arcade block on its east side;
   - a small Loggetta (low arcade block) at the campanile's east base;
   - paving everywhere people stand. NO lawn visible from any staged position (drop or hide the groundPlane;
     water/paving to the horizon);
   - optional if cheap: flagpoles in front of the basilica, café tables under the arcades.
   Check: ≥ 3 pieces within 30 m of every staged actor.
   Commit: a top-view image + 4 stills from staged eye-level positions.
O2 Campanile states (library-ext/campanile.ts), each with a progress track + stills sheet:
   - crack: zips down the north wall;
   - detach: the north wall face tilts 2–4° out from its base edge, opening a dark gap;
   - stepped collapse ("house of cards"): sections drop top-down with step easing, a dust puff per step;
   - rubble: a heap, after the collapse;
   - rebuilt: intact, bricks a touch brighter.
   Anchors: top, belfry, base, northCrack, plus northWallBase.
O3 Cards and poses (cards.ts), one sheet of all poses:
   - cat: sit (tail swish), look_up, dazed (stars);
   - official: gesture_wave;
   - pigeon: peck, fly;
   - humans: point_up, cheer (arms up), whistle (officer).
O4 Staging + fx (core/library/choreo.ts + library-ext), params + beat timing, catalog entries, a unit test and a
   still each:
   - crowd_evacuate: staggered walk along a path away from an anchor;
   - reaction: a set of actors switch expression at a beat with a small hop;
   - point_up: a group turns and points at an anchor at a beat;
   - cheer;
   - pigeons_takeoff: a flock lifts and scatters at a beat;
   - cat_sit;
   - fx fallingBrick: falls from an anchor, bounces, settles;
   - fx halo: a small gold ring that pops above an actor;
   - optional fx cards: 4–6 playing cards tumbling in the dust.
O5 The ORACLE film. Commit the plan below as docs/exemplars/venice-oracle-plan.md, marked "never give this to a
   director under test".
   - Author it like Pisa (docs/AUTHORING.md flow): explicit cam keys allowed; work shot by shot with stills; fix
     until each shot passes the machine checks AND your own look check against the Pisa sheet.
   - Each cut lands 0–3 f before its word (30 fps, 04_timing).
   - Sound hits from the plan (SFX + score cues).
   - Render, QA (clean), sheets: contact sheet (3 stills per shot) + oracle-vs-Pisa sheet.
   - Log eyes (current model) per shot strip, advisory only.
   - Then show the user final.mp4 and ask for a rating 1–5 plus notes (`fablion rate`). Record it verbatim.
   The camera column describes intent; the template name in brackets is for Prompt 15.

   | # | frames | words | what we see (setting · characters & action) | camera | gag | sound |
   |---|---|---|---|---|---|---|
   | 1 | 0–54 | ऊँचा…घंटाघर जब | sunny busy piazza, the 98 m campanile towering; pigeons pecking in the foreground, tourists strolling | low wide, slow tilt-push toward the belfry on घंटाघर@33 [wide_hero_lowangle] | a foreground pigeon looks up at the tower too | ambience, coos, bell dong @33, theme in |
   | 2 | 55–95 | ढहा, तो जान | from the square's west edge, people in the foreground (backs to camera); on ढहा@57 the tower folds down top-to-bottom, dust rolls across the square, shake | wide over the crowd [wide_with_crowd_foreground] | the crowd's heads snap to shock | rumble, crash, dust whoosh |
   | 3 | 96–144 | सिर्फ़ एक बिल्ली की गई | dust settling on the rubble heap; on बिल्ली@116 a dusty cat pops up, dazed with stars; on गई@129 a halo pops over its head | low close, small push [close_reaction] | ghost-cat halo | pop, twinkles, soft "aww" chord |
   | 4 | 145–214 | नौवीं सदी … वेनिस टावर | WHITE FLASH back: Venice from above, lagoon, domes, arcades, the intact campanile the tallest thing | high aerial, glide on वेनिस@188 [establishing_aerial] | era jump | flash whoosh + stab |
   | 5 | 215–285 | सदियों से … पहचान था | a Venetian couple and a kid in the foreground, townsfolk crossing; on पहचान@263 everyone turns and points up proudly (point_up), smiling | medium wide, tower behind them [wide_with_crowd_foreground] | the kid points the wrong way, then corrects | cheerful theme, pigeons |
   | 6 | 286–352 | दीवार में बड़ी दरार के बावजूद | the brick north wall; on दरार@318 the crack zips down; mortar dust trickles | insert, slow push [insert_anchor] | — | crack zip, trickle |
   | 7 | 353–412 | अफ़सरों ने कहा कि ख़तरा नहीं है | the official, grinning, chest out, waves "no danger" (gesture_wave); the nervous caretaker beside him; on नहीं@395 a brick falls behind the official and bounces; he doesn't notice, the caretaker flinches | medium two-shot, cracked base behind [two_shot] | the brick | tok + boing, tuba blip |
   | 8 | 413–470 | पर चौदह जुलाई को ख़तरा देखकर | creak lines round the tower behind him; on ख़तरा@444 his grin flips to shock with a hop | close, punch on ख़तरा [close_reaction] | grin→shock | stone creak, tuba uh-oh |
   | 9 | 471–540 | अधिकारियों ने पूरा चौक खाली करा दिया | the officer whistles in the foreground, arms out; people hurry out (crowd_evacuate); pigeons take off on चौक@506; on खाली@514 the square is empty except the cat sitting at the tower's base | wide over the officer [wide_with_crowd_foreground] | the cat stays | whistle, footsteps, wing flaps |
   | 10 | 541–613 | पुरानी दरारों से टावर की उत्तरी भारी | the empty square, the lone tower from the side; cracks spread across the north wall | side wide, slow glide [wide_hero_lowangle] | — | wind, creaks |
   | 11 | 614–693 | दीवार मुख्य ढाँचे से अलग हो गई थी | the cat small at the base, the tower huge above; on अलग@667 the north wall tilts out with a dark gap; the cat looks up (look_up) | low, cat near the lens, tower towering [forced_perspective] | the cat's ears flatten | groan, settle thud |
   | 12 | 694–759 | सुबह नौ बजकर तिरपन मिनट पर | the crowd waits at the arcades' edge, nervous, watching the tower; on तिरपन@727 a single clock bell; everyone gulps | wide over the crowd, tower distant [wide_with_crowd_foreground] | synchronized gulp | clock bell, held breath |
   | 13 | 760–827 | पूरी इमारत ताश के पत्तों की तरह ढह गई | the stepped house-of-cards collapse, section by section; dust burst on ढह@808; shake; optional tumbling cards | low wide + shake [wide_hero_lowangle] | house of cards | stacked crashes, rumble, timpani |
   | 14 | 828–882 | दस साल बाद मीनार फिर बनी | WHITE FLASH, golden light: the rebuilt tower; cheering townsfolk (cheer) at the base on बनी@877 | crane up from the crowd [crane_reveal] | — | flash, cheer, bell peal |
   | 15 | 883–996 | पर उस अकेली बिल्ली की कहानी अमर है | the cat with its halo sits proudly in the belfry looking out over Venice; on बिल्ली@912 it turns to camera and blinks | medium on the cat, then crane out on अमर@943 over golden Venice [medium_character_with_backdrop → establishing_aerial] | halo callback | final chord |

O6 Two small fixes for Prompt 15 (no re-run):
   (a) ShotLoop camera changes apply to EVERY cam key of a shot (not cams[0] only);
   (b) remove the score gate (all ≥ 4 + pisa=true). Until Prompt 15's calibrated defect veto, the loop gate is
       the machine checks only, and the eyes are logged as advice.
   Unit tests for both.

ACCEPTANCE
- set/states/poses/staging/fx sheets committed; Pisa + plaza golden unchanged
- oracle final.mp4 QA-clean; contact + vs-Pisa sheets committed; user rating recorded verbatim
- `bash tools/check.sh full` + `swift test` pass; LLM spend ≤ $0.50

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 14 (Phase 6c-3 oracle) ===
1. Summary: user rating (verbatim notes); oracle final.mp4 path; duration
2. Commits: `git log --oneline e63db90..HEAD` + pushed HEAD SHA
3. Set v2: top view + staged-position stills (paths); dressing check
4. Campanile states, poses, staging, fx: sheets (paths); anything not built and why
5. Oracle per-shot table: frames, cut-to-word offset, cam keys used, machine checks, look-check notes,
   eyes caption/scores (advisory)
6. Sheets: contact + vs-Pisa (paths)
7. QA + costs + render time on the M1
8. Deviations from the plan
9. What still separates the oracle from Pisa (be candid: engine, library, set, sound)
=== END REPORT 14 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 15" to
"=== END PROMPT 15 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

=== END PROMPT 14 ===