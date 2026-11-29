=== FABLION V3 · PROMPT 10 (Phase 6b: director quality — story first, Pisa-level shots) ===

Context: Report 9 is partial (HEAD 3bbcf6d, no tag). The pipeline works (QA clean, probes pass), but the AI-made
engineering-failure film is far below Pisa quality:
- No Venice: a lone campanile on a green lawn, with no paved square, basilica, arcades, canal, crowd or pigeons.
- No characters: the hook is the cat, and the cat never appears; no officials, evacuation or caretaker.
- 7 near-identical "frame the campanile from 100–300 m" shots: no close-ups, the crack shot shows nothing,
  one shot crops into fog, and a random sunset sits on the setting line.
- The score is Pisa's arrangement time-scaled (not authored; hits off the beats).
- The gemini-all variant failed and its folders were deleted.
Root cause: the director only had to satisfy geometry probes, not storytelling, and the library lacks Venice
pieces and the cat. Phase 6b makes the director plan STORY first (like the Pisa film), checks it with a
rubric and a vision critic, adds the missing library items, authors a real score, and remakes the film.

RULES (unchanged): one feature = one commit, pushed right away; review images ≤ 1 MB under reports/phase6b/; Node 22
+ .venv; shell tools as `/bin/bash <script>`; keys never in git/logs/reports; check.sh never makes live calls;
Pisa + plaza golden must stay unchanged. NEVER delete a failed run's artifacts: mark the stage failed and keep
them (including llm logs) for diagnosis.

FEATURES (each one is a commit)
F6b.1 Story exemplar + rubric.
      (a) Add docs/exemplars/pisa-plan.md with EXACTLY this table (the reference for good shots). It is
          the director's main example.
| # | frames | line (beat) | what we see (setting · characters & action) | camera | visual joke / reaction | sound hit |
|---|---|---|---|---|---|---|
| 1 | 0–69 | L0 hook | modern piazza, finished leaning tower; 8 tourists on the lawn, 4 doing the "holding it up" palm pose, others waving | low wide, slow push | the tourist pose itself | ambience, theme tutti |
| 2 | 70–118 | L0 "…जंग ने गिरने से बचाया" | forced perspective: one tourist close to the lens, palm "holding" the tower's edge, laughing | low close, punch on "जंग" | forced perspective | shutter click on the cut |
| 3 | 119–208 | L1 "सन 1173 … पीसा शहर" | WHITE FLASH to 1173: aerial of the town; the first level rises inside scaffold; cathedral, walls, houses; tiny builders | high aerial, glide on "पीसा" | era jump | flash whoosh + button stab |
| 4 | 209–269 | L1 "नया घंटाघर बना रहा था" | base under construction; 4 builders hammering stones, 3 on the scaffold | medium wide, push | busy work | hammer tinks on every strike |
| 5 | 270–313 | L2 "पर मिट्टी नरम थी" | one builder sinks to the knees in mud (mud puff); colleague turns nervous | low medium, punch on "नरम" | the sinking builder | squelch, "whoa", tuba uh-oh |
| 6 | 314–401 | L2 "दूसरी मंज़िल … झुकने लगी" | side view: level 3 completes, then the tower tilts; scaffold crew gasps; creak lines | side wide, camera rolls with the lean | shock faces | stone creak, settle thud, falling glock slide |
| 7 | 402–456 | L3 "तभी पीसा जंगों में उलझ गया" | helmeted spear soldiers march past; builders drop hammers and follow them | medium wide | builders abandon work | timpani on "जंगों", boots on the beat |
| 8–9 | 457–545 | L3 "…सौ साल रुका रहा" | the abandoned tilted stump; scaffold sags, weeds grow; day dissolves to golden | slow push, dissolve | time passing | wind, music box |
| 10 | 546–625 | L4 "मिट्टी दबकर सख़्त हो गई" | 100 years later: an old bearded builder; water squeezes out, ground cracks; his hammer bounces off the hard soil; stars | low medium, punch on "सख़्त" | hammer bounce + dazed | drips, tok + boing, twinkles |
| 11 | 626–702 | L4 "जल्दी बनाते, तो … गिर जाती" | WHITE FLASH "what if": floors stack fast, the tower topples, dust; tape-rewind back | wide | the what-if + rewind | stacking clicks, whoosh, crash, rewind squeal |
| 12 | 703–790 | L5 "फिर ऊपर की मंज़िलें …" | builders return; upper floors stack tilted back | crane up | — | hammers |
| 13 | 791–885 | L5 "… केले जैसी मुड़ी हुई है" | the finished curved tower; a banana pops in beside it with the same curve | low wide | banana | pop + ding |
| 14 | 886–964 | L6 "… भूकंपों से" | modern tourists; earthquake shake; tourists wobble shocked; the tower sways but stands | low wide + shake | wobbling tourists | rumble, gasps, timpani roll |
| 15 | 965–1022 | L6 "बचाती है" | golden; tourists back to the holding pose; crane out over the piazza | crane out | callback to the hook | final chord |
      (b) docs/STORY_RUBRIC.md, enforced by a validator plus the critic:
          - every shot has a CONCRETE visible action;
          - the key visible nouns of its line appear on screen in that shot (e.g. "cat", "crack", "officials",
            "square", "crowd");
          - characters in ≥ 60 % of shots (where plausible);
          - shot sizes: ≥ 1 establishing/aerial, ≥ 2 close/insert, ≥ 3 different sizes;
          - never 3 consecutive shots of the same subject at a similar distance (±30 %);
          - the setting is identifiable from region/era pieces and the ground material;
          - at least one visual joke or reaction per 2 lines; the hook shot shows the hook fact itself;
          - light: day unless the line is about time passing or a mood change (no random sunsets);
          - fog multiplier ≤ 1 except aerials;
          - main subject ≥ 25 % of frame height in medium shots and ≥ 50 % in close shots.
F6b.2 Missing library items for Venice. Same acceptance path as F6.4: tests + showcase sheet + vision check +
      user OK, max 3 rounds, "accept with fixes" allowed.
      - Set pieces (new_piece_code):
        - pavedSquare: large pale stone slabs in a herringbone or banded pattern; not grass.
        - arcadeRow: a long 2–3 storey building with a ground-floor arcade, parameterized arches/storeys/length
          (the Procuratie).
        - basilica: 5 domes on drums, an arched façade with gold-ochre mosaic panels.
      - waterPlane: a generic canal/lagoon. Reuse the water shader from the original bridge template (in
        engine/src/reference or the kit); generic piece, no new art style.
      - Characters (new task new_character_code): extend core/toon. Each new outfit/animal gets a showcase
        sheet (front/side, 3 expressions or poses).
        - "cat": a small animal card with poses sit / walk / look_up / flee, expressions calm/alarmed, and the
          same ink style as the bean-head humans.
        - Venetian 1902 outfits: men in boater hats + suits, women in long dresses + hats, officials (frock
          coat + top hat), a caretaker (apron + cap).
        - "pigeons": a flock fx (small cards, flap cycle, take-off on an event).
      Register everything in docs/catalog.json.
F6b.3 Director v2, story first.
      - New step 0: the director writes 05_shots/plan.md as story cards, one row per shot, using EXACTLY the
        exemplar's columns.
      - Validate the cards with the rubric validator, then a text critic pass (task look_review or a "critic"
        route) that scores each card 1–5 on story clarity, visual joke, character use and variety, and returns
        fixes. Revise up to 2 rounds.
      - Then author beats/shots/scene/tracks/cast/fx FROM the cards.
      - Consistency validator: every character, prop and piece named in a card exists in cast/scene for that
        shot; every shot's subjects match its card; every "sound hit" maps to a cue or score hit.
      - The exemplar + rubric + catalog are in the cached system prompt.
F6b.4 Vision critic loop before the user (a minimal Phase 7).
      - S8 renders 2 stills per shot (key moments) and a sheet.
      - The critic (vision) scores each shot against its story card: story readable, characters visible and
        readable, setting identifiable, framing, lighting; 1–5 + fixes in JSON.
      - The director applies the fixes as JSON edits; only the changed shots re-render; max 3 rounds.
      - Then the user approves (or `fablion revise`).
      - Save every round's sheet + scores to 08_look/round_N/.
F6b.5 F6.6 for real.
      - Tests for the high-level score events (onsets on the beat grid ±2 ms, no clipping, deterministic seeds).
      - score.json authored with HIGH-LEVEL events only. The Pisa time-scaled arrangement is removed. Score
        hits land on the card "sound hit" beats.
      - cues.json uses derive rules + the card moments (expand_derive true); mix.json comes from shots/beats.
F6b.6 Remake engineering-failure with director v2 (profile balanced): new library items → story cards (show them to
      the user first; they may edit) → JSON → critic loop → user approval → S9–S13 → final.mp4.
      Then the gemini-all variant from S5: use the same new pieces, fix failures through the repair loop (feed
      events/probe errors back to the director), keep every artifact.
      `fablion compare` + user ratings for both films. Also make a side-by-side sheet: Pisa 21-frame sheet vs
      the new film's 2-per-shot sheet → reports/phase6b/vs-pisa.jpg.

ACCEPTANCE
- the exemplar and rubric are in place; the cards pass the rubric validator and the critic (every card ≥ 3,
  mean ≥ 4)
- the Venice pieces and cat/outfits/pigeons are accepted (user OK)
- the final film shows the cat in the hook, a recognizable St Mark's Square, characters in ≥ 60 % of shots, ≥ 3 shot
  sizes, the crack visible in its shot, and the collapse readable; QA clean; −15 LUFS; the score is authored
  with high-level events
- the variant produces a final.mp4 (or a documented failure with its kept artifacts); compare with user ratings
- the user rates the main film ≥ 4/5 overall
- `bash tools/check.sh full` + `swift test` pass; Pisa/plaza golden unchanged; tag phase6-done pushed

REPORT: send to the Claude Code session when done
=== FABLION V3 · REPORT 10 (Phase 6b) ===
1. Summary (done / not done)
2. Commits: `git log --oneline 3bbcf6d..HEAD` + pushed HEAD SHA
3. New library items: showcase sheet paths, rounds, user verdicts
4. Story cards (paste plan.md) + rubric/critic scores per card + revisions made
5. Critic loop: per round, the sheet path, scores per shot, fixes applied
6. Final film: QA, loudness, render time, `fablion status` costs; the vs-pisa sheet path; the user's rating
7. Score: the high-level events used, the hits vs card beats
8. Variant: result, failures + how repaired, compare table + ratings
9. check.sh full + swift test
10. Deviations; what still separates this film from Pisa quality (be candid)
=== END REPORT 10 ===

HANDOFF PROTOCOL (unchanged): push everything → send the report to the Claude Code session → wait
10 minutes → read Claude's latest reply → run the block from "=== FABLION V3 · PROMPT 11" to
"=== END PROMPT 11 ===" if complete; on "=== STOP: USER ACTION NEEDED ===" stop and show the user; if missing or
incomplete, check again every 5 minutes, 3 times, then tell the user.

=== END PROMPT 10 ===