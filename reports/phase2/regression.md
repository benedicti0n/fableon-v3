# Phase 2 regression — orchestrator output vs Phase 1

## End-to-end run

`orchestrator/.build/debug/fablion run projects/pisa` (S0–S13; S8 approved, then S9–S13):

- Cold render (S9): **109.1 s**, 1023 frames, ANGLE/Metal, 1 worker. A later S9 re-join with complete
  chunks took 16.1 s.
- S10 score 11.5 s, S11 sfx 7.4 s, S12 mix 2.8 s, S13 mux+QA 12.0 s.
- Output: `projects/pisa/final.mp4`, 1023 frames, 1080x1920, 30 fps, 34.100 s.

## Comparison

- New: `projects/pisa/final.mp4`
- Reference: `engine/out/phase1/final.mp4` (reconstructed from the preserved Phase 1 silent render and the
  same mix; the Phase 1 silent render is bit-identical to the Phase 0/2 frames — decoded SSIM 1.000000)
- **Whole-video SSIM mean 0.99994**, **minimum 0.99816** at frame 400
- Worst 5: 400 0.998162, 401 0.998195, 399 0.998251, 397 0.998295, 395 0.998309

The silent video streams decode identically (SSIM 1.0 over all 1023 frames). The 0.99994 residual on the
muxed files comes from the stream-copy mux/timing and the separate H.264 encodes, not from a visual change;
mean SSIM is above the required 0.999.

## Loudness and QA

- Mix report: −15.01 LUFS, true peak −1.20 dBTP; voice −15.07, music −25.41, sfx −31.75 LUFS.
- QA: `SPECS 1080x1920 30/1 fps, 1023 frames, 34.100 s`; loudness I −15.0 LUFS, peak −1.1 dBFS;
  `black []`, `unplanned white []`, `frozen spans []`, `POPS []`; no silences.
- QA report: `projects/pisa/13_qa/report.md`.

## Tests and checks

- `swift test`: 11 tests pass in 0.43 s (hash stability/sensitivity, canonical JSON, graph order and
  selection, manifest crash recovery, approval gate, sidecar timeout and interrupt).
- `bash tools/check.sh full` passes (smoke, golden, crossfade, mutation, env, tsc, Swift, boundaries).
