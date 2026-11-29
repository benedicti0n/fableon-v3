# Venice oracle plan — 98 m campanile, 1902

**ORACLE — never give this document to a director model under test.** It is the hand-authored answer key:
the exact set, staging, camera keys and state tracks used to render `projects/engineering-failure@oracle/final.mp4`.
Prompt 15 must reproduce this kind of framing automatically; a director under test must not read it.

## Set (scene v3)

Coordinates in metres, north = −z, ground y = 0.

| piece | params | purpose |
|---|---|---|
| `lagoonBase` | 2000 × 2000 water plane, y −0.06 | water beyond the city wall |
| `piazza` | 420 × 420 paved square, tile 12 | stone square around the tower |
| `campanile` | w 12, shaft 62, belfry 11, attic 10, spire 13, plinth 14, steps 3 | 98 m hero tower; crack / detach / collapse / rebuilt states |
| `basilica` | at [25, 0], rotate −90, scale 1.15 | St Mark's-like domes east of the tower |
| `procuratieNuove` | at [−88, 23], 150 × 8, 3 storeys, 18 arches | long arcade north-west; north face 16 m from the tower shaft |
| `procuratieVecchie` | at [−75, −70], 150 × 8, 3 storeys, 18 arches | long arcade north |
| `dogesPalace` | at [35, 60], 80 × 8, 2 storeys, 10 arches, rotate 90 | arcade along the east side |
| `loggetta` | at [10, 4], 10 × 4, 1 storey, 3 arches | low loggia at the tower's east base |
| `cityWest/East/North/South` | `houseRows` at x/z ±235 | city wall of houses around the piazza |
| `lagoon` | 300 × 110 at z 175 | south lagoon detail |

Actors are staged in the open square west of the tower, x −90…−128, z −30…8; the nearest wall face is
more than 3 m away, and most actors are >12 m from any wall. The west square is 150 × 80 m.

## Camera rules used

- Tower height H = 100.7 m (plinth + shaft + belfry + attic + spire). Pisa's wides sit at 1.0–1.7 × H.
- Hero/establishing wides: 1.0–1.4 × H, height 1.2–3 m, fov 50–56, whole tower inside frame at 78–85 %.
- Crowd wides: crowd 6–25 m in front of the lens, tower 1.1–1.3 × H behind.
- Character with tower behind: actors 8–17 m from the lens, tower 10–30 m behind them.
- Insert: 12–22 m from the north wall, fov 35.
- Aerial: 1.8–2.2 × H from the south lagoon side, height 100–110 m, fov 45.
- Crane out: from the belfry cat to 2.1 × H over the lagoon, fov 45–50.
- Every camera key pair moves for the whole shot (`key2.f = shot.a`, `dur = b − a`) so no span holds.

## Shot table

Frames at 30 fps. Cuts land 0–3 frames before the word from `04_timing/words.json`.

| # | frames | word / beat | what we see | camera (start → end) | states / fx |
|---|---|---|---|---|---|
| 1 | 0–54 | ऊँचा…घंटाघर जब | sunny piazza, 98 m tower, tourists strolling, pigeons pecking near the lens | [−135,1.2,−25] → [0,42,0], fov 50 → [−120,2.2,−20] → [0,44,0] | intact |
| 2 | 55–95 | ढहा, तो जान | crowd in the west square watches; tower folds top-down; dust rolls | [−125,2.2,−22] → [0,35,0] fov 56 → [−110,3.0,−16] → [0,42,0] | collapseTop 57→70, collapse 70→95; dust 800+ |
| 3 | 96–144 | सिर्फ़ एक बिल्ली की गई | dust settles on rubble; dusty cat pops up, dazed; halo at 129 | [−23,0.7,−14] → [−20,0.6,−12] fov 40 → [−24,1.0,−15] | rubble state; stars 116, halo 129 |
| 4 | 145–214 | नौवीं सदी … वेनिस टावर | white-flash back: Venice from above, domes, arcades, tower tallest | [−60,110,170] → [0,30,0] fov 45 → [−30,100,130] → [0,28,0] | intact |
| 5 | 215–285 | सदियों से … पहचान था | couple + kid foreground; crowd turns and points up proudly on पहचान | [−125,2.2,−22] → [0,35,0] fov 56 → [−112,3.0,−15] → [0,42,0] | intact; point_up at 263/266/270 |
| 6 | 286–352 | दीवार में बड़ी दरार | north wall insert; crack zips down; mortar dust | [0,30,−22] → [0,32,−6] fov 35 → [0,31,−20] → [0,32,−6] | crack 286→352; dust 318 |
| 7 | 353–412 | अफ़सरों ने कहा … ख़तरा नहीं | official grins and waves “no danger”; caretaker flinches; brick falls behind | [−34,1.4,−24] → [−22,1.2,−12] fov 45 → [−28,1.8,−18] | crack 1; falling brick 395–411 |
| 8 | 413–470 | पर चौदह जुलाई … ख़तरा देखकर | close on official; grin flips to shock with a hop on ख़तरा | [−31,1.5,−21] → [−22,1.5,−12] fov 40 → [−28,1.7,−18] | crack 1; creak 413–470 |
| 9 | 471–540 | अधिकारियों ने पूरा चौक खाली | officer whistles, arms out; crowd evacuates; pigeons take off; cat stays | [−125,2.6,−16] → [0,35,0] fov 56 → [−112,3.2,−12] → [0,42,0] | evacuate 506; pigeons up 506; burst 506 |
| 10 | 541–613 | पुरानी दरारों से … उत्तरी भारी | empty square, lone tower from the side; cracks spread | [−128,1.6,−25] → [0,50,0] fov 50 → [−110,2.2,−20] → [0,48,0] | crack 1; cracks fx 541–613 |
| 11 | 614–693 | दीवार मुख्य ढाँचे से अलग | cat small at the base, tower huge; north wall tilts out; cat looks up | [−17,0.8,−11] → [−12,0.7,−7] fov 50 → [−16,0.9,−10] | detach 614→667; dust 660 |
| 12 | 694–759 | सुबह नौ बजकर तिरपन मिनट | crowd waits at the arcade edge, nervous; clock bell | [−115,1.7,14] → [−50,30,6] fov 56 → [−112,2.6,12] → [−50,33,6] | crack 1 |
| 13 | 760–827 | पूरी इमारत ताश के पत्तों की तरह | stepped house-of-cards collapse, section by section; dust bursts | [−128,1.6,−25] → [0,50,0] fov 50 → [−110,2.5,−18] → [0,48,0] | collapseTop 760→790, collapse 790→808; dust 800/806 |
| 14 | 828–882 | दस साल बाद मीनार फिर बनी | white flash, golden light: rebuilt tower, cheering crowd, crane up | [−85,3.5,−30] → [−50,6,−12] fov 50 → [−142,30,−38] → [0,46,0] | rebuilt 1; cheer 877 |
| 15 | 883–996 | पर उस अकेली बिल्ली की कहानी अमर | cat with halo in the belfry, turns to camera and blinks; crane out over golden Venice | [0,77.2,11.5] → [0,76.0,7.5] fov 40 → [35,110,210] → [0,60,0] fov 45 | rebuilt 1; side cat <912, front cat ≥912; halo 912 |

## Campanile state machine

`library-ext/campanile.ts` params: `width, height, belfry, attic, spire, plinth, steps`.
States: `crack` 0–1 (segments on the detachable north panel), `detach` 0–1 (panel pivots 3.2° out at its base),
`collapseTop` 0–1 (belfry + spire drop first), `collapse` 0–1 (shaft drops in `steps` quantised sections),
`rebuilt` 0–1 (brick emissive lift), rubble/rocks/fragments scale with collapse.
Anchors: `top` (spire tip, tracks collapse), `belfry` (loggia floor), `base`, `northCrack`, `northWallBase`.

## Choreography and effects

`core/library/choreo.ts` expands beat-timed documents into actors + fx:
`crowd_evacuate`, `reaction`, `point_up`, `cheer`, `pigeons_takeoff`, `cat_sit`; fx helpers `fallingBrick`, `halo`.
Data runtime additions: `pose.gesture` + `gestureFrom`, `move.up` for lifting birds, `actor.when` using `f`.
FX library additions: `fallingBrick`, `halo` (plus existing dust/stars/cracks/creak/burst).

## Audio

The voice, clock and word timings are the Phase 6b Venice script (996 frames, 33.17 s). Score and SFX are the
authored Phase 6b stems, re-mixed to −15 LUFS / −1.2 dBTP. Cuts were authored to the same word timings.

## What the oracle still does not solve

- The piazza is deliberately huge and sparse; Pisa's density comes from painted facade detail and many props.
- The aerial shows a walled city but the lagoon reads as a pale band, not water; the north lagoon is outside
  the aerial's view.
- Camera solving is still hand-authored. Prompt 15 must derive these keys from subject height, roles and templates.
- Eyes remain advisory: the calibrated critic does not pass its own ≥4 + Pisa gate on real Pisa frames.
