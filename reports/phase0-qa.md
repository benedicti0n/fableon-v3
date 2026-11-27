# Phase 0 QA — Pisa reproduction on the M1

## Mux + frame QA (`project-pisa/finish.sh` → `engine/scripts/short_qa.py`)

```text
SPECS 1080x1920 30/1 fps, 1023 frames, 34.100 s; audio: aac 48000 Hz 2ch
LOUDNESS I:         -15.0 LUFS | LRA:         3.4 LU | Peak:       -1.1 dBFS
SILENCES none
FRAMES 1023; black []; unplanned white []; frozen spans >=12f []
POPS (unplanned frame-diff spikes > 3x local median): []
MOTION mean diff 4.94; frames with diff<0.3 (held): 0 (0%)

PER SHOT  (luma mean / std / p2 / p98 / saturation mean, medians over the shot)
  shot  1 f0-69: 0.626 / 0.165 / 0.255 / 0.931 / 0.455
  shot  2 f70-118: 0.630 / 0.184 / 0.101 / 0.927 / 0.419
  shot  3 f119-208: 0.669 / 0.125 / 0.300 / 0.838 / 0.674
  shot  4 f209-269: 0.588 / 0.194 / 0.117 / 0.863 / 0.288
  shot  5 f270-313: 0.644 / 0.223 / 0.071 / 0.913 / 0.428
  shot  6 f314-401: 0.694 / 0.177 / 0.196 / 0.935 / 0.342
  shot  7 f402-456: 0.670 / 0.192 / 0.165 / 0.933 / 0.395
  shot  8 f457-504: 0.670 / 0.196 / 0.168 / 0.935 / 0.384
  shot  9 f505-545: 0.533 / 0.161 / 0.134 / 0.729 / 0.674
  shot 10 f546-625: 0.668 / 0.163 / 0.114 / 0.858 / 0.327
  shot 11 f626-702: 0.710 / 0.126 / 0.474 / 0.942 / 0.447
  shot 12 f703-790: 0.688 / 0.153 / 0.330 / 0.952 / 0.391
  shot 13 f791-885: 0.638 / 0.169 / 0.276 / 0.935 / 0.447
  shot 14 f886-964: 0.641 / 0.164 / 0.273 / 0.935 / 0.477
  shot 15 f965-1022: 0.540 / 0.139 / 0.217 / 0.753 / 0.653
```

No black frames, no unplanned white frames, no frozen spans, no unplanned pops.

## Whole-video SSIM vs the approved reference

- New: `project-pisa/pisa_hindi_short.mp4` (1023 frames)
- Reference: `~/Downloads/pisa_hindi_short.mp4` (1023 frames)
- Mean SSIM: **0.97699**
- Minimum SSIM: **0.94562** at frame 0
- Worst 5 frames: 0 (0.945624), 3 (0.946381), 2 (0.947222), 4 (0.947345), 9 (0.947483)

The worst frames are all in the opening shot and are explained by H.264/JPEG colour rounding, not a content difference.

## Contact sheets

2-second sheets (60 frames each, frame numbers burned in) are in `reports/phase0/qa/`, copied from `engine/out/pisa/qa/`.
