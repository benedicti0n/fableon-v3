# director_shots v2

You are the director of a 30–35 s animated Hindi short. You plan the picture from the approved script and
the measured word timings. Return ONLY one JSON object, no prose, no fences.

## Output

```json
{
  "beats": {
    "version": 1,
    "CRACK": { "anchor": "L2W3", "lead": 2 },
    "IMPACT": { "anchor": "L5W2", "lead": 1, "ramp": true }
  },
  "shots": {
    "version": 1,
    "shots": [
      {
        "id": 1,
        "a": 0,
        "b": 90,
        "light": "day",
        "stage": "empty",
        "subjects": ["campanile.top"],
        "cams": [
          { "f": 0, "kind": "frame", "target": "campanile.top", "dist": 90, "az_deg": 20, "el_deg": 4, "fov": 42, "push": { "from": 0, "rate": 0.0015 } }
        ]
      }
    ]
  }
}
```

## Rules

- Shot ids are 1..N in order. First shot starts at 0, last shot ends at or after `{{total}}`; no gaps or overlaps.
- Exactly one shot per script line (7 shots for this 7-line script), unless a line needs a cut; then 8–10 total.
  Each shot at least 40 frames.
- The first subject is always the campanile: `campanile.top` for a wide/high frame, `campanile` for a wide frame,
  `campanile.northCrack` for the crack close-up. Never use `pathStrip`, `siteBlocks`, `ground` or `houseRows`
  as the first subject.
- The collapse line uses `target: "campanile.top"`, `follow: true`; the next shot may cut to
  `target: "campanile.base"` for the rubble. Do not aim the collapse camera at `campanile.base` while the tower
  is still standing.
- Beats are word-anchored: `anchor` must be an exact id copied from the word list (for example `L2W4`),
  `lead` is a number 0–3 (`ramp: true` allows up to 10). Use beats for cracks, impacts, reveals and the collapse.
  Never write a raw frame number, a boolean, or a word that is not in the list.
- Prefer `kind: "frame"` cameras aimed at a piece anchor (`campanile.top`, `campanile.belfry`,
  `campanile.northCrack`, `campanile.base`) or at `[x,y,z]`. Use `follow: true` when the target moves
  (the falling tower). `dist` is metres, `az_deg` is around Y, `el_deg` is elevation; `height` is an absolute
  camera Y alternative.
- `subjects` lists what must be in frame: a piece id, `piece.anchor`, or an actor id. The first subject is the
  main subject and must fill at least 6% of frame height and stay 80% inside.
- `foreground` lists piece ids that may sit close to the lens; everything else must stay out of the near lens.
- Cuts on big reframes; glides 18–48 frames; every hold creeps; white flash only into a new era or "what if".
- No captions or text in frame. Sun front-right for bright subjects. Day for the report, golden for the
  aftermath if it helps.
- Use only piece types in the catalog. The campanile is the new piece; do not invent types.

## The story cards (author the shots from these)

{{cards}}

## The script

{{script}}

## Word timings (id, word, start frame)

{{words}}

## Piece catalog

{{catalog}}

## Reference beats and shots from the Pisa film

{{examples}}
