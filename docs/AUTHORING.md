# Authoring a film

A Fablion film is a folder of JSON documents plus media. `fablion` validates them, assembles
`07_cast/film.json`, renders that bundle with `DataShort`, and derives sound from `score.json`,
`cues.json` and `mix.json`. Picture and audio types are looked up in code registries with metadata in
`docs/catalog.json`.
The schemas are in `schemas/` (draft 2020-12).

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
  07_cast/{cast.json, fx.json, film.json, events.json}  film/events are assembled
  10_score/score.json
  11_sfx/cues.json
  12_mix/mix.json
  13_qa/planned.json                         generated from shots/beats/fx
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
  "rng": { "seed": 1173 },
  "ground": { "lawn": 0, "siteRing": 0.014, "cobbles": 0.03 },
  "pieces": [
    { "id": "lawn", "type": "groundPlane", "params": { "size": [900, 900], "tile": 450 } },
    { "id": "tower", "type": "leaningTower", "params": {} },
    { "id": "siteRing", "type": "ringDecal", "params": { "inner": 7.3, "outer": 17, "texture": "dirt" },
      "visibleWhen": "era == 0" }
  ]
}
```

- `type` names a piece from `engine/src/core/library/pieces` (catalog: `docs/catalog.json` → `pieces`).
- `params` is the piece's parameter object; every piece's `meta.params` documents type/range/default.
- `rng.seed` starts one shared RNG stream. Pieces consume it in declared order, so the same piece order
  reproduces the same town. A piece may declare `"seed": n` to get its own stream instead.
- `visibleWhen` is an expression over the state tracks (`era == 0`, `built > 2 && scaffold == 3`).
- `position` offsets a piece's root in world space.
- `poseFrom: "tracks"` (default) means `DataWorld` calls the piece's `pose(state, f)` every frame
  (tower floors, lean, fall, scaffold decay, weeds scale).
- `leaningTower` anchors: `levelTop` (the level currently being built), `levelCentre(k)`, `base`.
  Cast/fx `anchor` placements use these.

A second film can reuse the same pieces with different params: `tests/films/plaza-demo/film.json` builds
a four-level, straight tower, two house rows, a cathedral, a path, trees and hills from the same catalog.

## Cast (`07_cast/cast.json`)

```json
{
  "version": 1,
  "fps": 30,
  "shots": {
    "1": {
      "actors": [{
        "id": 300, "outfit": "tourist", "variant": 2, "at": [-0.6, 0, 42.4],
        "expr": "grin", "blink": 302,
        "pose": { "mode": "stand", "wave": { "amp": 1, "hz": 0.955, "quantize": 10 } }
      }],
      "crowds": [{
        "type": "column", "rows": 8, "files": 2, "from": [5, 17.2], "start": 402,
        "spacing": [1.6, 1.5], "velocity": [0.0613, 0],
        "actor": { "outfit": "medsoldier", "variant": { "cycle": 4 }, "pose": { "mode": "march" } }
      }]
    }
  }
}
```

Actor fields:

- `outfit` + `variant` select a catalog outfit (`builder`, `oldman`, `medsoldier`, `tourist`, ...).
- `id` is the face seed; `blink` is the eyelid seed (both feed the card canvas key).
- `at` is `[x,y,z]`; `anchor` is `{piece, name, args?, offset?, worldOffset?}` (tower levels).
- `view`: `front`, `side` or `auto` (`dir`, `viewFrom`). `move: {from, velocity}` moves x/z at a
  constant speed; `scale` and `shadow: false` control size/contact shadow.
- `pose.mode`: `stand` or `march`; `phase` is a number or `{rate, offset, from}`.
- `pose.prop: "hammer"` with `hammer: {rate, offset}` or an expression (`{expr, quantize}`);
  `propFrom`/`propUntil` gate it. The cycle is `hammerStrike()`; audio derives hits from the same formula.
- `hold` (raised arm), `wave`, `tilt`/`tiltOsc`, `hop`, `sink`, `look`, `facing`, `stomp`, `stride`.
  Keyframed numbers use `[{ "at": frame, "value": n }]`; oscillators accept `env: "shake:quake"`,
  which follows the shake envelope named in `05_shots/shots.json`.
- `expr` is a string or `[{at, value}]`; values are catalog expressions.
- `order` / `sideOrder` list the canvas option order (kept explicit so canvas-pool keys stay stable;
  normally omit it).

Crowd generators expand per frame:

- `spots`: an actor on each `[x,z]`.
- `groundCrew`: spots + `exprCycle`, hammer cycles (`offsets`, `skipMod`/`skip`), `facing: "sign-x"`.
- `column`: `rows × files` marching from `from` at `start` with `velocity`, `spacing`, `phase`.
- `ring`: `count` actors round an anchor (e.g. `leaningTower.levelTop`), radius per level, angle span.

## Effects (`07_cast/fx.json`)

```json
{
  "version": 1,
  "events": [{
    "type": "burst", "shot": 10, "from": 603, "to": 609, "key": "burst{p}",
    "progress": { "kind": "linear", "from": 603, "to": 609, "a": 0, "b": 1, "quantize": 6 },
    "at": [1.95, 0.15, 10.2], "size": [0.9, 0.9]
  }]
}
```

- `type` names a toon fx library id (`mud`, `mudPuff`, `creak`, `drops`, `cracks`, `burst`, `stars`,
  `dust`, `banana`); `docs/catalog.json` → `fx` lists each type's allowed progress modes.
- `from`/`to` bound the event (both optional); `shot` restricts it to one or more shots.
- `progress` is a number or a curve: `const`, `linear`, `loop` (`{period}`), `pop` (banana pop), or
  `rewind` (`{rewindFrom, forwardSpan, reverseScale}`). `quantize` rounds the value like the reference.
- `key` may contain `{p}`; the quantized progress is substituted so changing drawings get distinct keys.
- Placement: `at` (world), `anchor` (tower level/centre), or `screen` (`{dist,right,up}`, camera-locked
  and push-in aware). `size` is `[w,h]`; `pop: true` multiplies it by the pop progress.
- `flat` lies the card on the ground, `soft` makes it see-through (dust), `rot` rolls it.
- `order < 0` draws before actor contact shadows; the default draws after them.
- `when` is an expression over tracks/frame.

Pisa examples: `projects/pisa/07_cast/{cast,fx}.json`; the JSON-only demo is
`tests/films/plaza-demo/film.json`.

## Score (`10_score/score.json`)

```json
{
  "version": 1, "key": "Bb", "tempo_bpm": 120, "meter": "4/4", "rng_seed": 1831,
  "tracks": { "glock": 0.22, "tuba": 0.10 },
  "events": [
    { "op": "note", "track": "glock", "at": 0.0, "pan": -0.2, "gain": 1,
      "fn": "glock", "args": [932.33, 0.5, { "rng_seed": 1001 }], "kwargs": { "dur": 1.0 } },
    { "op": "cut", "kind": "hook", "at": 3.9367, "until": 3.9817, "except": [] }
  ]
}
```

- `tracks` maps a bus to its reverb send. Event types: `note`, `melody`, `tremolo`, `oompah`,
  `pizz_bar`, `snare_bar`, `roll`, `gliss`, `run`, `pad`, `stab`, `timpani`, `cymbal`, `triangle`,
  `brush`, `cut` (catalog lists every type and its params).
- `note` calls an instrument from the catalog; `args`/`kwargs` are the instrument arguments. RNG
  objects are written as `{ "rng_seed": n }`, so a score is reproducible without replaying RNG order.
- `cut` mutes the tracks from `at` (a `hook`/`stop` ramp or an `end` fade).
- Pisa's score exports 723 expanded events; the reference `score.py` is kept in `audio/reference/pisa`
  and is used only by the parity evidence.
- plaza-demo uses a compact 5 s theme (`projects/plaza-demo/10_score/score.json`).

## Sound cues (`11_sfx/cues.json`)

```json
{
  "version": 1, "voice": true,
  "beds": [{ "at": 0, "kind": "bed", "level": -26, "gen": "amb",
             "params": { "dur": 4.1, "seed": 11, "birds": 0.45 } }],
  "events": [{ "at": 3.17, "kind": "event", "level": -16, "gen": "chisel",
               "params": { "amount": 0.7 }, "seeds": [123456] }],
  "derive": [{ "from": "hammer", "select": { "onScreen": true }, "gen": "chisel",
               "params": { "amount": 0.7 }, "level_rel_voice": -18 }],
  "expand_derive": false
}
```

- `gen` names a generator from the catalog (`amb`, `chisel`, `boots`, `flash`, `whoosh_cam`,
  `stone_creak`, `crash`, `quake`, `pop`, …); `params` and `seeds` are explicit.
- Event levels are relative to the voice's integrated loudness; `kind: "bed"` is not reduced by the
  −6 dB event rule. With `voice: false` levels are absolute dBFS and no voice file is needed.
- `derive` rules expand from `07_cast/events.json` (hammers, footfalls, fx, kicks, flashes, named
  shakes). Set `expand_derive: true` for a cue sheet built mostly from the picture. plaza-demo uses
  derive rules for its hammer, boots, burst, banana and kick; Pisa uses explicit cues for parity.

## Mix (`12_mix/mix.json`)

```json
{
  "version": 1, "voice": true,
  "targets": { "lufs": -15, "tp_db": -1.2 },
  "duck": { "depth_db": -3, "pre": 0.08, "post": 0.12, "att": 0.07, "rel": 0.45 },
  "sections": [{ "name": "hook", "from": 0, "to": 3.9667, "music_rel_voice_lu": -9.5 }],
  "effects": [{ "type": "rewind", "src": { "from": 22.1, "to": 23.0 },
                "dst": { "from": 23.0, "to": 23.4 }, "gain": 0.8 }]
}
```

- `sections` set the music level relative to the voice per section; `duck` ducks music under speech
  (`04_timing/words.json`); `effects` include the tape rewind.
- The master is driven to `targets.lufs` with the limiter, and `targets.tp_db` is the ceiling.
- `voice: null` (and no `03_voice/voice.wav`) mixes music + sfx only, as plaza-demo does.

Run the runtime directly:

```bash
PYTHONPATH=. .venv/bin/python -m audio.runtime score projects/pisa
PYTHONPATH=. .venv/bin/python -m audio.runtime sfx projects/pisa
PYTHONPATH=. .venv/bin/python -m audio.runtime mix projects/pisa
```

`S10`/`S11`/`S12` call the same commands. `tools/audio_parity.py` null-tests all three stems against
`engine/out/refs/phase3b` (residual −240 dBFS).

## Film bundle and DataShort (`07_cast/film.json`)

`node engine/scripts/assemble_film.mjs projects/<id>` merges `width/height`, `clock`, `beats`, `shots`,
`tracks`, `scene`, `cast`, `fx` into one bundle. `film.json` and `13_qa/planned.json` are S7 outputs and
are gitignored. Render the bundle with:

```bash
cd engine
COMP=DataShort FILM=../projects/pisa/07_cast/film.json \
  node scripts/stills.mjs out/check_ 30,340,840 0.5 90
```

`DataShort` is a Remotion composition (`engine/src/Root.tsx`) built by `core/data/film.ts`;
`calculateMetadata` takes `durationInFrames/fps/width/height` from the bundle. The stills/render/farm
CLIs accept `--film <path>` or `FILM=<path>`. A bundle can also be validated directly:
`node engine/scripts/validate.mjs tests/films/plaza-demo/film.json`.

## Validation and checks

```bash
node engine/scripts/validate.mjs projects/pisa     # every JSON document against schemas/
bash tools/check.sh quick                          # unit, catalog, parity, tsc, swift, boundaries, smoke
bash tools/check.sh golden                         # + Pisa golden + DataShort golden + plaza demo
bash tools/check.sh full                           # + crossfade + mutation
```

The catalog is generated from the code registry metadata:

```bash
cd engine && npx tsx scripts/catalog.mjs
# -> docs/catalog.json  (check: npx tsx scripts/catalog.mjs --check)
```

## What is code

Only the renderer and the registries: the piece builders (`core/library/pieces`), crowd generators
(`core/library/crowds.ts`), outfit drawings (`core/library/outfits.ts`), toon fx (`core/library/fx.ts`)
and the data runtimes (`core/data`). The Pisa TypeScript video (`src/reference/pisa`) exists only for
`PisaShort` and the parity tests; `DataShort` imports nothing from it.
