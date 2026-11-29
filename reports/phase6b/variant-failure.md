# Gemini-all variant — failed, artifacts kept

The variant director authored 9 cards/shots/scene/tracks/cast/fx and passed schema + consistency.
S8 look stills rendered (some extreme close-ups), the look was approved, and S9–S13 ran with a copied
authored score/cues/mix.

QA result: **failed** — frozen spans at the start (`2–19`), even after a 0.5 camera shake and a full
re-render from cleared chunks. The first variant shot is a low-contrast wall; the shake is below the QA
difference threshold.

Per Prompt 10, the failed artifacts are kept: `05_shots`, `06_scene`, `07_cast`, `08_look`, `09_render`,
`10_score`, `11_sfx`, `12_mix`, `13_qa`. The main film is unaffected.
