# Report 9 — Phase 6 (partial)

Date: 2026-11-29. Tag: **not applied**. Phase 6 acceptance is not complete.

## 1. Summary

Done:
- F6.1 word ids + anchored beats.
- F6.2 target-relative frame cameras.
- F6.3 DOM-free probes and semantic checks.
- F6.4 campanile set piece, accepted with fixes.
- F6.5 director conversation (beats/shots, scene/tracks, cast/fx), plan.md.
- F6.7 main film: `projects/engineering-failure/final.mp4`, 1080x1920, 33.2 s, QA clean,
  **-15.0 LUFS / -1.2 dBFS**.

Not done:
- F6.6 high-level score events: the score/cues are Pisa's arrangement time-scaled to 33.2 s, not authored
  for Venice.
- F6.8 variant: a gemini-all director run authored 05–07, but S7 `events.mts` failed and probe found 12 issues;
  the variant folders were removed.
- F6.9 docs/tag: partial (this report + `docs/AI.md` director section).

## 2. Commits

`git log --oneline phase5-done..HEAD`:

```
f9c1959 docs: record the final shot plan
35c7ece feat: render the first AI-authored Venice film (F6.7 main)
32edcc9 docs: describe the Phase 6 director
757b6c7 docs: record the director and temporary soundtrack
2a95d30 feat: add the director conversation and author the Venice film data (F6.5)
a68dd42 fix: ground the campanile rubble and add mid-collapse stills
4fccc04 feat: improve the campanile rubble pass
09fd4cf docs: record Phase 6 progress through F6.4
cfe7337 feat: add the campanile set piece and showcase (F6.4)
207570a feat: add DOM-free film probes and semantic checks (F6.3)
6fa9294 feat: add target-relative frame camera keys (F6.2)
668cf1f feat: add word ids and anchored beat resolution (F6.1)
```

HEAD pushed. No `phase6-done` tag.

## 3. Director

`fablion ai director projects/engineering-failure --profile gemini-all` ran one persisted conversation
(`llm/director.jsonl`) with three steps: `director_shots` (beats + shots), `director_scene` (scene + tracks),
`director_cast` (cast + fx). The system prompt carries `docs/AUTHORING.md` + `docs/catalog.json`; the user
prompts carry the approved script, word ids/frames, Pisa excerpts and the exact JSON shape.

Problems: the model emitted booleans in numeric fields and omitted `version` in every document. The command
normalizes versions and track booleans; the authored JSON still needed one manual pass. There is no
validator/probe repair loop yet. The director consumed **S5 $0.2388 / S6 $0.2394 / S7 $0.1635**, including
the failed DeepSeek attempt and the successful Gemini run. Cache hits: none for the director steps.

## 4. Plan (engineering-failure)

| shot | frames | words | camera | subjects |
|---:|---|---|---|---|
| 1 | 0–140 | L0 hook | frame · campanile.top · d160 · az45 · el10 · fov45 | campanile.top |
| 2 | 140–280 | L1 setting | frame · campanile.base · d320 · az20 · el3 · fov50 | campanile, cathedral |
| 3 | 280–420 | L2 crack | frame · campanile.top · d110 · az180 · fov45 | campanile.northCrack |
| 4 | 420–570 | L3 evacuate | frame · [0,40,0] · d240 · az15 · fov40 | campanile |
| 5 | 570–720 | L4 detachment | frame · [0,40,0] · d180 · az0 · fov45 | campanile.northCrack |
| 6 | 720–880 | L5 collapse | frame · campanile.top · d180 · az25 · el5 · fov45 · follow | campanile.top |
| 7 | 880–996 | L6 callback | frame · campanile.base · d40 · az25 · fov50 | campanile.base |

Probe: **0 issues** (subjects inside/size, near-lens, camera-inside).

## 5. New piece: campanile

- `engine/src/library-ext/campanile.ts`, 3,136 triangles, registered and in `docs/catalog.json`.
- Square brick shaft, pilasters, clock, belfry loggia with stone arch surrounds, attic, green spire + finial;
  crack and collapse states; rubble heap, grounded box chunks, spire/arch/beam fragments; anchors
  top/belfry/base/northCrack.
- Review rounds: 1 rejected (smooth orange pyramid/dice); 2 accepted with fixes (low muted-brick heap,
  grounded chunks, mid-collapse 30%/60% stills). Notes: `reports/phase6/campanile-showcase/notes.md`.
- Showcase: `reports/phase6/campanile-showcase/sheet.jpg`.

## 6. Look

- Round 1: 8 stills, crack close-ups were blank walls; cathedral blocked the tower; fixed scene/cameras.
- Round 2: clean wide frames; final look approved (`08_look/APPROVED`).
- Sheets: `reports/phase6/engineering-failure-look.jpg`, `reports/phase6/engineering-failure-qa.jpg`.

## 7. Final

- `projects/engineering-failure/final.mp4`: 1080x1920, 30 fps, 996 frames, 33.2 s, AAC 48 kHz, 16.9 MB.
- QA: no black, frozen, pops or unplanned whites; **-15.0 LUFS / -1.2 dBFS**; motion 1.30.
- Stage time: S5 0.5 s, S6 0.3 s, S7 1.8 s, S8 10.4 s, S9 72.3 s, S10 7.0 s, S11 5.9 s, S12 2.2 s, S13 8.9 s.
- LLM spend (whole project): **$1.2658** — S1 $0.0755, S2 $0.4745, S5 $0.2388, S6 $0.2394, S7 $0.1635,
  S8 $0.0742.

## 8. Variant

Attempted `fablion ai director projects/engineering-failure@gemini-all --profile gemini-all`. The output
validated after boolean/version normalization, but S7 `events.mts` failed and the probe reported 12 issues
(campanile too large in frame, cathedral near-lens). The variant folders were removed; no variant video or
ratings. The main film is unaffected.

## 9. Checks

`bash tools/check.sh full`: **18/18 steps passed in 222 s**, including `probe`, Pisa golden 1.00000 and
plaza. `swift test`: **26 tests**; `npx tsx --test engine/tests/unit/*.test.ts`: **22 tests**; `tsc` clean.

## 10. Deviations / risks

- Score is a time-scaled Pisa arrangement, not the F6.6 high-level event authoring.
- Director output needs a real repair loop; the current normalization is a band-aid.
- The variant did not complete.
- Phase 6 acceptance (F6.6, F6.8, tag) is **not** met.
