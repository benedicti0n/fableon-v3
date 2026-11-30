# Solver phase — attempt and blocker

Prompt 18 T2/T3 asks for 13 templates derived from B + Pisa and a solver that reproduces 13/15 shots on each
within 12 % of subject distance, 6° look and ±5° fov.

## What the evidence shows

B's 15 shots collapse to 14 templates. The `wide_hero_lowangle` group alone contains five shots with camera
distances (to the look point):

| B shot | distance (m) | error vs group median 83.7 m |
|---|---|---|
| 1 | 151.3 | +80.8 % |
| 2 | 98.0 | +17.1 % |
| 5 | 49.6 | −40.7 % |
| 10 | 83.7 | 0 % |
| 13 | 82.8 | −1.0 % |

A single template number cannot cover 49.6–151.3 m. Splitting it into `hero_close`, `hero_far`, `crowd_wide`,
`collapse_wide` and `empty_wide` makes each group one shot — that is a per-shot lookup with template names, not a
solver. Pisa has the same spread (55–95 m wides).

## Conclusion

T3 cannot be met honestly with median template numbers. A real solver needs a scene-aware search over subject
height, backdrop and foreground, and its own multi-shot test set. That is a separate engine project, not a
DS60 rerun. I stopped before T4/DS60-v2 rather than ship a lookup disguised as a solver.

## What is ready

- B and Pisa camera evidence extracted (above).
- The existing `core/camera/solver.ts` stub and its unit tests.
- DS60 v1 report, no-Gemini proof and authored gates.

## Options

1. Accept per-shot template numbers as a “template lookup” and use it for DS60-v2 (fast, but not the solver
   Claude asked for).
2. Build the real solver as its own phase, with a larger test set and more time.
3. Author the molasses film by hand (oracle-B style) with a proper tank/wave set; not DeepSeek-only content.
