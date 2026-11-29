# Venice oracle plan — Claude's verified script

**ORACLE — never give this document or `tools/oracle/venice_oracle.py` to a director model under test.**
This is the hand-authored answer key for `projects/engineering-failure@oracle/final.mp4`.

The generator is the source of truth: `tools/oracle/venice_oracle.py` writes the set, 15 shot cameras,
state tracks, cast and fx. Run it with `HOP_UNTIL=1 NEW_FX=1` after the engine supports bounded hops and
the halo/falling-brick effects.

## Set

- 1400 × 1400 water plane at y −0.4 (`sea`), paved piazza 350 × 190.
- 98 m campanile at the origin (plinth ±7, shaft ±6, belfry floor y 64.2).
- Basilica at [32, −30], rotate −90, scale 1.15.
- Procuratie Vecchie (north), Procuratie Nuove (south-west), Ala Napoleonica (west), Libreria (south),
  Doge's palace (south-east), Loggetta at the tower's east base.
- City land strips north and south, 460 scattered houses in two bands.

## Camera and shot rules

- Two-handled keys: a shot may have a second key at a later frame with `dur` (glide) for a crane or dolly.
- The hook is a 60° low wide; the collapse is seen over the crowd; the reaction is a 40° close-up; the aerial
  is 40° from the south lagoon side; the golden ending cranes from the crowd and then from the belfry cat.
- Every shot cuts on the voice at 30 fps. Flashes at 145 and 828; shakes 57–95 and 806–827; kicks at 57/444.
- Fog 2–4 on the big exteriors.

## Shot table

| # | frames | camera (key 1 → key 2) | action |
|---|---|---|---|
| 1 | 0–54 | [−148,1.5,−30]→[0,40,−2], 60° | busy piazza, tourists, pigeons, tower; slow push |
| 2 | 55–95 | [−100,1.8,−62]→[0,32,0], 60° | collapse folds down from 57; crowd foregound |
| 3 | 96–144 | [6.6,0.7,−26.5]→[6.2,0.6,−23.2], 40° | dazed cat under the rubble; stars 116, halo 129 |
| 4 | 145–214 | [−210,150,265]→[−20,10,−10], 40°; then [−170,128,238] | aerial of Venice and the lagoon |
| 5 | 215–285 | [−75,1.2,−57]→[0,45,0], 70° | couple + kid point up at 263/264/266 |
| 6 | 286–352 | [−12,1.2,−24]→[0,20,−6.2], 55° | crack zips down the north wall 312–330 |
| 7 | 353–412 | [−18.4,1.3,−21.4]→[−14.5,1.3,−17.5], 42° | official waves “no danger”, caretaker flinches; brick falls 393–413 |
| 8 | 413–470 | [−17.6,1.5,−21.4]→[−14.08,1.78,−17.92], 40° | grin → shock at 444, hop |
| 9 | 471–540 | [−30,1.5,−15]→[−8,3.5,−3.5] 50°; cut at 506 to [−5.9,1.6,−10]→[−3.3,1.45,−6.75] 36° | officer whistles, crowd evacuates, cat stays |
| 10 | 541–613 | [−90,1.4,−30]→[0,45,0], 70°; then [−80,1.6,−28] | empty square, lone tower, cracks |
| 11 | 614–693 | [−3.2,0.45,−19.3]→[−1.2,2.3,−6.2], 70° | forced perspective cat at the lens; north wall detaches 664–678 |
| 12 | 694–759 | [−26.6,1.25,−57]→[−31.2,1.45,−62.8], 45° | crowd at the north arcades; clock bell 727 |
| 13 | 760–827 | [−90,1.2,−35]→[0,40,0], 70° | stepped house-of-cards collapse; dust 772–827 |
| 14 | 828–882 | [−30.6,0.9,−31.8]→[−19,9,−20] 60°; crane [−70,42,−76]→[0,52,0] 55° | golden rebuilt tower; cheering crowd |
| 15 | 883–996 | [−4.2,64.95,−8.8]→[−6.5,64.7,−6.5] 38°; crane [−150,110,−210]→[0,40,0] 45° | cat with halo in the belfry; crane out over golden Venice |

## States

`crack` 0–1 (segments on the detachable panel; no line at 0), `detach` 0–1 (north panel pivots out at its
base), `collapse` 0–1 (top sections drop first, then the shaft), `rebuilt` 0–1 (brick emissive lift).

## Choreography and effects

Bounded hops (`pose.hop.until`) for reactions; `hold`/`gesture` for the proud point; `move` for evacuation
and pigeons; `halo` and `fallingBrick` for the cat and the brick; dust, stars, cracks and creak as authored
in the script.

## Audio

The voice, clock and word timings are the Phase 6b Venice script (996 frames, 33.17 s). The Phase 6b
authored score and SFX stems are re-used and re-mixed; the cue list in Prompt 15 is the target, and the
existing stems are the nearest authored match for this cut.

## Candid gap

The set and framing now read as Venice in wides and aerials. Close shots still show large flat brick
patterns and simple pilasters; the crowd and props are sparse compared with Pisa. The oracle is a readable,
QA-clean film, not a Pisa-quality texture match.
