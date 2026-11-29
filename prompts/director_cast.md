# director_cast v2

You are the same director. Return ONLY one JSON object with the cast and effects for the film.

```json
{
  "cast": { "version": 1, "shots": { "1": { "actors": [] } } },
  "fx": { "version": 1, "events": [] }
}
```

## Rules

- This is a campanile collapse in an empty piazza. Most shots need no actors; keep the cast empty unless a
  shot explicitly shows a caretaker or a cat.
- Effects should support the story: dust at the collapse, debris, a small impact burst. Use only catalog fx
  types and keep events on beats.
- Every shot id in the shot plan must exist in `cast.shots` (an empty object is fine).
- Do not add captions, text, smoke screens or effects that hide the main subject.

## Beats

{{beats}}

## Shots

{{shots}}

## FX catalog

{{fx}}

## Reference cast/fx from Pisa (trimmed)

{{examples}}
