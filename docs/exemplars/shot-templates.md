# Shot templates (first pass)

Derived from the hand-authored B (15) and Pisa (15) shots. The solver uses a template plus the primary
subject's height, base point, a framing fraction and an azimuth/elevation hint. It never takes raw camera
coordinates from a director.

| template | subject fraction | camera height | look fraction | fov | elevation | source shots |
|---|---|---|---|---|---|---|
| hero_low_wide | 0.55–0.80 | 1.2–2.0 | 0.35–0.55 | 50–60 | 2–8 | B1, B10, B13; Pisa 1/8/14 |
| wide_with_crowd_foreground | 0.12–0.22 | 1.4–2.6 | 0.35–0.55 | 50–60 | 3–10 | B2, B5, B12; Pisa 2/9 |
| close_low_small_subject | 0.35–0.60 | 0.25–0.7 | 0.25–0.50 | 30–45 | −4–6 | B3; Pisa 5/10 |
| establishing_aerial | 0.35–0.55 | 70–150 | 0.30–0.45 | 40–50 | 18–30 | B4; Pisa 3 |
| low_group_with_backdrop | 0.10–0.20 | 0.8–1.5 | 0.45–0.60 | 50–70 | 2–8 | B5; Pisa 12 |
| insert_wall_lowangle | 0.45–0.70 | 1.2–3.5 | 0.55–0.75 | 35–55 | 8–25 | B6; Pisa 4 |
| two_shot | 0.22–0.34 | 1.2–1.5 | 0.55–0.70 | 38–48 | 2–8 | B7; Pisa 7 |
| close_reaction | 0.50–0.70 | 1.3–1.7 | 0.80–0.95 | 36–44 | 0–6 | B8; Pisa 6/11 |
| foreground_actor_crowd_crossing | 0.18–0.30 | 1.3–1.8 | 0.55–0.70 | 45–55 | 3–8 | B9 |
| forced_perspective | 0.45–0.65 | 0.1–0.8 | 0.20–0.45 | 55–70 | −4–10 | B11 |
| group_reaction_with_backdrop | 0.20–0.34 | 1.0–1.6 | 0.50–0.70 | 42–52 | 3–10 | B12 |
| crane_reveal | 0.30–0.55 | 10–50 | 0.35–0.55 | 45–60 | 10–30 | B14; Pisa 13 |
| medium_on_ledge | 0.35–0.55 | 60–80 | 0.60–0.85 | 35–45 | 0–8 | B15 |
| push_in_reveal | 0.25–0.45 | 1.2–2.0 | 0.45–0.65 | 40–55 | 2–8 | B2/B9 pushes |

## Status

- `engine/src/core/camera/templates.ts` defines these ranges.
- `engine/src/core/camera/solver.ts` returns `{pos, look, fov}` from template + subject height/base + framing.
- `engine/src/core/staging/place.ts` provides two-shot and foreground-group placement.
- Exact inverse solver: `solvePreset` solves distance from yBase/yTop, then pitch/yaw; tested on B1/B2/B7/B10/B13.
- Reproduction against B/Pisa is **not yet passing**: the same template's distances still span 49–151 m
  (B wide group) because the primary subject changes (tower vs crowd vs tank). The next step is to bind the
  fraction to the primary subject's real height and to add a backdrop-visibility search; template medians alone
  are not enough.
