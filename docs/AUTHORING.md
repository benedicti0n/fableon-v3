# Authoring a film

A Fablion film is a folder of JSON documents plus media. `fablion` validates them, assembles
`07_cast/film.json`, and `DataShort` renders that bundle. Camera and state tracks are fully data-driven
in Phase 3; scene/cast components are selected by the document and implemented as library components
(the Pisa bridge). The schemas are in `schemas/` (draft 2020-12).

## Project layout

```
projects/<id>/
  project.json                     id, title, language, fps, composition, width/height,
                                   review_frames, render {scale, workers}, voice {...}
  01_research/facts.json
  02_script/script.json
  03_voice/{voice.wav, lines.json, lines.txt, tts_params.json}
  04_timing/{words.json, clock.json}        clock: {fps, total, voice_seconds}
  05_shots/{beats.json, shots.json}
  06_scene/{tracks.json, scene.json}
  07_cast/{cast.json, fx.json, film.json}   film.json is assembled
  13_qa/planned.json                         generated from shots/beats
  code/{score.py, sfx.py, mix.py}
```

`fablion run projects/<id>` runs S0–S13. S8 needs `fablion approve projects/<id> look` (the approval stores
the S8 hash); S9 renders `DataShort` with `--film 07_cast/film.json`.

## Beat references

Anywhere a frame is expected (`a`, `b`, `f`, `from`, `to`, kicks, flashes, dof, shakes) you can write a
number or a beat ref:

- `@IMPACT` — the beat's frame
- `@IMPACT-3`, `@LEAN0+2`

```json
{ "IMPACT": { "frame": 680, "anchor_word": "गिर", "anchor_frame": 682, "lead": 2 } }
```

`lead`/`anchor_word` document the word timing; the runtime uses `frame`.

## Expressions

Only track `expr` fields and scene `visibleWhen` use expressions. The evaluator is a tokenizer + recursive
descent parser; there is no `eval`.

- Numbers, variables (field names, `f`, `pi`), beat refs `@NAME`
- `+ - * /`, parentheses
- `min(a,b,...)`, `max(...)`, `clamp(x,lo,hi)`, `sin(x)`, `cos(x)` (radians)

```json
{ "from": 632, "expr": "4.6+1.6*(built-3)" }
```

## Shots and camera (`05_shots/shots.json`)

```json
{
  "version": 1,
  "shots": [{
    "id": 6, "a": 314, "b": 402, "light": "day", "stage": "lean", "sun": { "az": 130 },
    "cams": [
      { "f": 314, "kind": "zoom", "pos": [0,11,60], "look": [0,11.5,0], "fov": 40,
        "push": { "from": 314, "rate": 0.0018 } },
      { "f": "@LEAN0", "dur": 26, "kind": "zoom", "pos": [0,11,60], "look": [0,11.5,0], "fov": 40,
        "push": { "from": 314, "rate": 0.0018 }, "roll": -0.05 }
    ]
  }],
  "xfade": { "9": 12, "15": 10 },
  "flashes": [119, 626],
  "kicks": [["@LEAN0+2", 0.7], ["@IMPACT", 1.8]],
  "shakes": [{ "from": 929, "to": 990, "gain": 1, "rampIn": 10, "rampOut": 22 }],
  "dof": [{ "f": 270, "cInf": 14, "focus": [1.7, 0.6, 12.1] }]
}
```

- `kind: "zoom"` calls `zoom(pos, look, fov, pushK(f, from, rate, punch, n), {roll})`.
- `kind: "dolly"` calls `dolly(pos, look, pushK(...), {fov, roll})`.
- Keys glide with smootherstep (`dur`, default 24) unless `cut: true`.
- `xfade` is the crossfade length at the next shot's start; `flashes` are 4-frame white flashes.
- `kicks` add a 7-frame flip offset; `shakes` add a continuous envelope (the quake).
- `dof` entries hold `cInf` and an optional fixed `focus`; `focus` defaults to the camera look target.

The runtime is `engine/src/core/data/shots.ts`; parity is tested against the hand-written Pisa story in
`engine/tests/parity/shots.test.ts`.

## State tracks (`06_scene/tracks.json`)

Per shot (or `default`), per field (`built`, `lean`, `curve`, `fall`, `sway`, `scaffold`, `decay`, `weeds`,
`era`), a list of segments:

```json
{
  "default": { "built": [{ "from": 0, "kind": "const", "a": 8 }], "era": [{ "from": 0, "kind": "const", "a": 1 }] },
  "6": {
    "built": [
      { "from": 316, "to": 352, "kind": "smooth", "a": 2.2, "b": 3 },
      { "from": 352, "kind": "const", "a": 3 }
    ],
    "lean": [{ "from": 370, "to": 396, "kind": "easeOutOvershoot", "a": 0, "b": 4.2, "params": { "k": 0.08 } }]
  }
}
```

Kinds: `const`, `linear`, `smooth` (3u²−2u³), `glide` (smootherstep), `easeOut4`, `easeOutOvershoot{k}`,
`accelerate{g,jerk,cap}` (0.5·g·t²·(1+jerk·t), capped), `step`.
A segment can instead be `{ "from": 626, "expr": "4.6+1.6*(built-3)" }`; fields evaluate in the order
`built, lean, curve, fall, sway, scaffold, decay, weeds, era`, so expressions can read earlier fields.

An optional oscillator adds a sine on top of the base:

```json
{ "segments": [{ "from": 0, "kind": "const", "a": 0 }],
  "osc": { "amp": 1.3, "hz": 0.8, "from": 929, "env": { "from": 929, "to": 990, "rampIn": 10, "rampOut": 22 } } }
```

`era` is numeric: 0 = medieval, 1 = modern. The runtime is `engine/src/core/data/tracks.ts`; parity with
`towerAt()` is tested per field, shot and frame at 1e-6.

## Scene (`06_scene/scene.json`)

```json
{
  "version": 1,
  "ground": { "lawn": 0, "siteRing": 0.014, "cobbles": 0.03, "decals": 0.03 },
  "pieces": [{ "id": "piazza", "type": "pisaPiazza", "params": {}, "poseFrom": "tracks" }]
}
```

Pieces have `id`, `type`, `params`, optional `position`, `visibleWhen` (`{field, equals}`), and `poseFrom`.
The Pisa bridge exposes one composite piece, `pisaPiazza`, with anchors `levelTop(k)`, `levelCentre(k)` and
`towerBase`. The generic pieces (`groundPlane`, `pathStrip`, `ringDecal`, `houseRows`, `treeRows`, `hills`,
`crenellatedWall`, `longBuilding`, `siteBlocks`, `weeds`) are the Phase 4 extraction target; while the Pisa
piece is a single library component, `scene.json` still selects it and carries the ground height table.

## Cast and effects (`07_cast/cast.json`, `fx.json`)

```json
{
  "version": 1,
  "generator": "pisaStage",
  "shots": { "1": { "crowd": "tourists" }, "6": { "crowd": "lean" }, "11": { "crowd": "whatif" } }
}
```

```json
{ "version": 1, "generator": "pisaStage", "events": [] }
```

The stage generator is a library component (`pisaStage`) selected by the document. It contains the Pisa
crowd behaviour and emits its effect cards; `events` is reserved for the Phase 4 cue port. The generic cast
schema also reserves `actors` and `crowds` lists (`outfit`, `at`/`anchor`, `view`, `move`, `pose`, `expr`,
`blinkSeed`, `scale`, `shadow`; generators `spots`, `column`, `ring`). The 60-frame placement parity test is
`engine/tests/parity/placement.test.ts`.

## Film bundle and DataShort (`07_cast/film.json`)

`node engine/scripts/assemble_film.mjs projects/<id>` merges `width/height`, `clock`, `beats`, `shots`,
`tracks`, `scene`, `cast`, `fx` into one bundle. Render it with:

```bash
cd engine
COMP=DataShort FILM=../projects/pisa/07_cast/film.json \
  node scripts/stills.mjs out/check_ 30,340,840 0.5 90
```

`DataShort` is a Remotion composition (`engine/src/Root.tsx`); `calculateMetadata` takes
`durationInFrames/fps/width/height` from the bundle. The stills/render/farm CLIs accept `--film <path>` or
`FILM=<path>`.

## Validation and checks

```bash
node engine/scripts/validate.mjs projects/pisa     # every JSON document against schemas/
bash tools/check.sh quick                          # unit, parity, tsc, swift, boundaries, smoke
bash tools/check.sh golden                         # + Pisa golden + DataShort golden
bash tools/check.sh full                           # + crossfade + mutation
```

The catalog is generated from code metadata:

```bash
cd engine && npx tsx scripts/catalog.mjs
# -> docs/catalog.json  (check: npx tsx scripts/catalog.mjs --check)
```

## What is still code

Phase 3 makes camera, beats and tracks data. Scene geometry and cast behaviour are selected by JSON but
implemented as the `pisaPiazza` / `pisaStage` library components; the generic piece/actor documents are the
Phase 4/5 extraction. The report's "JSON coverage" section records this precisely.
