# director_scene v2

You are the same director. The shots and beats are fixed. Return ONLY one JSON object.

```json
{
  "scene": { "version": 1, "pieces": [ { "id": "campanile", "type": "campanile", "params": {} }, { "id": "ground", "type": "groundPlane", "params": { "size": [400, 400] } } ] },
  "tracks": { "version": 1, "fps": 30, "tracks": { "default": { "crack": [ { "from": 0, "kind": "linear", "a": 0.05, "b": 1 } ], "collapse": [ { "from": 0, "kind": "const", "a": 0 } ] }, "7": { "collapse": [ { "from": 0, "kind": "smooth", "to": "@IMPACT+20", "a": 0, "b": 1 } ] } } }
}
```

## Rules

- The scene is a small, showable set around the campanile: ground plane, campanile, and only the catalog
  pieces the shots need. Keep the piece count low.
- Tracks drive piece state per shot: `crack` 0..1 grows before the collapse; `collapse` 0..1 starts at the
  impact beat and reaches 1 as the rubble settles. `built` is 1 for this film. `lean` 0.
- Track fields available: built, lean, curve, fall, sway, scaffold, decay, weeds, era, crack, collapse.
- Every shot id in the shot plan must have a track entry or inherit `default`.
- Keep the campanile at the origin unless a shot explicitly needs a move.

## Beats

{{beats}}

## Shots

{{shots}}

## Piece catalog

{{catalog}}

## Reference scene and tracks from Pisa (trimmed)

{{examples}}
