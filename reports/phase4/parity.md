# Phase 4 parity and regression

## Audio null tests (Pisa, vs `engine/out/refs/phase3b`)

`PYTHONPATH=. .venv/bin/python tools/audio_parity.py` runs the JSON runtime and subtracts each stem
sample-by-sample:

| stem | residual peak dBFS | residual RMS dBFS | result |
|---|---:|---:|:---:|
| music_raw.wav | -240.00 | -240.00 | PASS |
| stem_sfx.wav | -240.00 | -240.00 | PASS |
| mix.wav | -240.00 | -240.00 | PASS |

All three stems are sample-identical (0 residual), not merely below the −60 dBFS target.

- Score: 723 expanded events, 13 tracks, 2 cuts (`10_score/score.json`).
- SFX: 89 cues (6 beds, 83 events), 14 derived-rule templates (`11_sfx/cues.json`).
- Mix: 9 sections, speech ducking, tape rewind, −15.00 LUFS / −1.20 dBTP.
- Hammer events in `events.json` match the reference `hammer_times` for every Pisa builder group.

## Picture regression

- Full `fablion run projects/pisa` with the JSON audio runtime.
- Whole-video SSIM vs `engine/out/refs/phase3b/final.mp4`: mean **1.00000**, min **1.00000**
  over 1023 frames.
- Loudness **−15.01 LUFS**, peak **−1.2 dBTP**; QA clean (`black []`, `unplanned white []`,
  `frozen spans []`, `POPS []`, no silences).

## plaza-demo end to end (no voice)

`projects/plaza-demo` is a full project: S7 bundle/events, look approval, S8 stills, S9 render,
S10 score, S11 derive-rule SFX, S12 voice-less mix, S13 QA.

- 150 frames, 1080×1920, 30 fps, 5.000 s.
- Score: 40 note events (theme, bass, oompah, snare, final stab).
- Cues: 1 ambience bed + 9 derived cues (hammers, boots, burst, banana, kick).
- Mix: `voice: null`, music at −18 LU, master −15.01 LUFS / −1.2 dBTP.
- QA clean; no planned or unplanned pops; no silences.
- Waveform/loudness plot: `reports/phase4/plaza-audio.png`.
- Final: `projects/plaza-demo/final.mp4` (generated).

## Checks

`bash tools/check.sh full` runs the audio null test (`audio`) and the plaza end-to-end (`plaza_audio`)
after `swift test`. See the check table in the Phase 4 report.
