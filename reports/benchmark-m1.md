# Render benchmark — MacBook Air M1

- Machine: MacBookAir10,1, 8 cores, 8 GB RAM, macOS 26.5.2
- Node v22.23.5, Remotion 4.0.547, GL: ANGLE (Metal), Remotion headless shell
- Composition: PisaShort; frames 0-89; CRF 16, H.264

| case | processes | concurrency | scale | frames | wall s | fps | peak RSS GB |
|---|---:|---:|---:|---:|---:|---:|---:|
| a | 1 | 1 | 1 | 90 | 14.30 | 6.29 | 0.51 |
| best2k | 1 | 1 | 1.3333333333333333 | 90 | 30.19 | 2.98 | 0.86 |
| b | 1 | 2 | 1 | 90 | 35.79 | 2.51 | 0.58 |
| c | 1 | 4 | 1 | 90 | 39.04 | 2.31 | 0.61 |
| d | 2 | 1 | 1 | 90 | 27.21 | 3.31 | 0.92 |

## Recommended

Use **case a**: 1 process(es), Remotion concurrency 1. It had the highest fps at scale 1.
The 1440x2560 run is in the table as `best2k`.
These values are written to `engine/config/machine.json` for the render farm and stills.

Raw logs and `/usr/bin/time -l` output: `engine/out/bench/` (not committed).
