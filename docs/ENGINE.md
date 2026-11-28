# Fablion engine

The engine is a deterministic look engine. A film supplies tables (story, camera, lens, staging) and a world;
`core/` renders it. Nothing in `core/` may import a film (`tools/check_boundaries.mjs` enforces this).

## Layout

```
engine/src/
  core/                 reusable engine
    FilmWorld.ts        sky, sun, light rig, fog, card loop (base class)
    ShortComposition.tsx Film interface + generic composition/post chain
    camera.ts           camera keys, kicks, DOF, crossfade layers
    cards.ts            card pool, actors, effects, placement, light helpers
    toon.ts             Canvas2D drawing library (bodies, faces, outfits, props, fx)
    build.ts            Batch/geometry/house/prop helpers
    paint.ts            canvas textures (marble, brick, roof, grass, ...)
    lights.ts, shade.ts, ink.ts, lensblur.ts, grade.ts, cardshade.ts
  videos/pisa/          the reference film
    story.ts            shots, camera keys, kicks, DOF tables, tower state
    world.ts            Pisa set pieces + tower, extends FilmWorld
    staging.ts          tourists/builders/war/oldman/whatif/banana/quake
    index.ts            exports the Pisa Film
  tests/smoke/          blank-frame smoke composition
```

## Film interface

`core/ShortComposition.tsx`:

```ts
type Film = {
  id: string;                       // Remotion composition id
  fps: number;
  total: number;                    // durationInFrames
  shots: ShotLike[];                // { id, a, b, light, sunAz?, sunEl?, fog? }
  layersAt(f): { id, alpha }[];     // crossfades
  dofAt(f): { cInf, focus?(f) };    // lens
  flashes: number[];                // 4-frame white flashes
  createWorld(kit): FilmWorld;
  loadKit(): Promise<Kit>;          // optional props (empty object is fine)
};
```

Register it once in `engine/src/Root.tsx`:

```tsx
const MyFilmShort = () => <ShortComposition film={myFilm} />;
<Composition id={myFilm.id} component={MyFilmShort} durationInFrames={myFilm.total} fps={myFilm.fps} width={1080} height={1920} />
```

## FilmWorld hooks

Extend `core/FilmWorld.ts` and implement `update(id, f, cam, scene): THREE.Vector3` (return the look target).

The base builds the sky shader, sun disc/halo, clouds, hemisphere + shadow sun, fog, two-tone uniforms and
the card pool. Helpers you call from `update`:

- `setupCamera(cam, c)` — position/look/roll/fov, near 0.5, far 1500, NOINK layer; returns the focus point.
- `applyLook(id, s, L, cam, scene, camAt, c)` — per-shot sun (frozen, camera-relative), shadow fit, fog, sky,
  sun disc, clouds, `TONE`/`CHAR` uniforms.
- `poseTower`/your own state posing — before `root.updateMatrixWorld(true)`.
- `poseCards(stage, cam, light, castShadow)` — draws actors and effects, culls off-screen cards, reuses meshes.

Fields are `protected`: `root`, `hemi`, `sun`, `sky`, `fog`, `sunDisc`, `sunHalo`, `clouds`, `v`, `m4`,
`frustum`, `sph`.

## Camera helpers (`core/camera.ts`)

`Cam = { pos: V3, look: V3, fov, roll }`. A shot table is `Record<number, Key[]>`, where a `Key` is
`{ f, dur?, cut?, s(f) }`.

- `glide`, `run(keys, f)`, `mix`
- `pushK(f, f0, rate, punch, n)` — creeping push-in with an 8-frame punch
- `dolly(pos, look, k)`, `zoom(pos, look, fov, k)`, `rolled(s, roll)`
- `kickAt(f, kicks, shake)` — 7-frame flip kicks plus continuous shake
- `camAt(id, f, cams, kicks, shake)`, `keyEnd(id, f, cams)`
- `dofAt(f, dof)`, `focusAt(id, f, dof, camAt)`
- `layersAt(f, shots, xfade)`
- `secs(f, fps)`

A film keeps its tables in its own `story.ts` and wraps these with its constants.

## Cards and staging (`core/cards.ts`)

- `Pool` caches one canvas per distinct drawing; `Actor` is a lit billboard; `Fx` is an unlit card.
- `person(cam, who, x, y, z, view, front, side, scale)` returns a `Place` (key + draw + size tier).
- `blob(out, x, y, z, scale, k)` adds the contact shadow / sun tail.
- `viewOf(cam, x, z, dx, dz)` picks front/side and mirroring for a walk.
- `lidAt(t, seed, swaps)` blink curve; `setLight("day"|"golden")` and `prepareLight(cam)` set the card light.
- `Stage = { places, fx }`; a video's `staging.ts` builds it per shot/frame.
- `toon.ts` has `Pen`, `bodyFront`, `bodySide`, all outfits (`BUILDER`, `OLDMAN`, `MEDSOLDIER`, `TOURIST`, ...)
  and effect cards (`fxBanana`, `fxMud`, `fxDust`, `fxCracks`, ...). Add new outfits/cards here so every film
  can use them.

## Adding a video

1. `src/videos/<name>/story.ts`: shots, camera keys, kicks, DOF, flashes, crossfades, film state.
2. `world.ts`: `class World extends FilmWorld`, build set pieces in the constructor, pose them in `update`.
3. `staging.ts`: build a `Stage` from the shot/frame using `person`/`blob`/effect cards.
4. `index.ts`: export a `Film` with the tables and `createWorld`.
5. Register the composition in `Root.tsx`.
6. Render one still, look at it, then add golden frames to `engine/tests/golden/<name>/` and a threshold in
   `engine/tests/golden/thresholds.json`.

## Checks

```bash
# Use the "bash tools/check.sh" form: the kernel shebang path can make headless Chrome die on this Mac.
bash tools/check.sh quick    # smoke + env + tsc + boundaries
bash tools/check.sh golden   # + golden stills
bash tools/check.sh full     # + crossfade + mutation
```

Golden stills are compared with SSIM against `engine/tests/golden/<name>/` (threshold from
`thresholds.json`). Never compare hashes: the M1 render is not bit-identical to the cloud's SwiftShader
render, and even the same machine can change with driver/library updates.
