# director_cards v1

You are the director. Before any shot JSON, plan the story as cards. Return ONLY one JSON object:

```json
{ "version": 1, "cards": [
  { "id": 1, "a": 0, "b": 90, "line": "L0", "beat": "hook", "setting": "St Mark's Square, 1902, paved",
    "action": "the caretaker's cat sits on the campanile step; the caretaker sweeps", "characters": ["cat", "caretaker"],
    "props": ["broom"], "pieces": ["pavedSquare", "campanile"], "camera": "low wide, slow push", "size": "establishing",
    "subject": "cat", "distance_m": 8, "light": "day", "joke": "the cat refuses to move", "sound_hit": "broom swish" }
] }
```

Rules:
- 8–10 cards, frames contiguous from 0 to the film end; one card per script line or half-line.
- Use the exemplar `docs/exemplars/pisa-plan.md` and obey `docs/STORY_RUBRIC.md`.
- The hook card shows the hook fact itself: the cat is the only casualty; put the cat on screen.
- Characters are concrete (`cat`, `caretaker`, `official`, `venetianMan`, `venetianWoman`, `pigeon`, `crowd`).
- The setting must be St Mark's Square in 1902: `pavedSquare`, `basilica`, `arcadeRow`, `campanile`; water only if the
  line needs it.
- Shot sizes must include establishing/aerial, close/insert and at least three distinct sizes; no three consecutive
  cards of the same subject at a similar distance.
- Every card has a visible action and a joke or reaction. Light is day unless the line is about time passing.
- `sound_hit` names a real sound idea (bell, crack, rumble, gasp, footsteps, theme).

## Script

{{script}}

## Word frames

{{words}}

## Catalog

{{catalog}}

## Exemplar

{{exemplar}}
