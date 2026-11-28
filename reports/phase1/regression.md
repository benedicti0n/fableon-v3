# Phase 1 regression — refactored engine vs Phase 0

## Checks

`bash tools/check.sh full` — **PASS, 60 s total**

| step | result | seconds |
|---|---:|---:|
| smoke | PASS | 3 |
| golden | PASS | 35 |
| crossfade | PASS | 11 |
| mutation | PASS | 9 |
| env | PASS | 1 |
| tsc | PASS | 1 |
| boundaries | PASS | 0 |

- Golden: 21/21 frames at SSIM 1.00000 against `engine/tests/golden/pisa` (threshold 0.985; measured run-to-run min 1.0).
- Crossfade: 498–512 and 958–972 each rendered 15/15 frames without a crash.
- Mutation: the copied engine with `cam.updateProjectionMatrix()` commented out fails golden on frames 30/340/840 (SSIM 0.526/0.590/0.558), and `tools/mutation_test.sh` exits 0 only because the bug was caught.
- Boundaries: 13 core files import no video modules.

## Render

- Composition: PisaShort, 1023 frames, 1080x1920, 30 fps
- Config: 1 worker, Remotion concurrency 1, scale 1080p, ANGLE/Metal
- Wall time: **114.3 s**, average **8.95 fps**, 0 chunk retries
- Chunks: 27.3 + 27.3 + 23.8 + 26.6 s
- QA: 1023 frames; no black, unplanned white, frozen or unplanned pop frames; no silences
- Audio: −15.01 LUFS, true peak −1.20 dBTP (voice −15.07, music −25.41, sfx −31.75 LUFS)

## Whole-video SSIM vs Phase 0

- New: `project-pisa/pisa_hindi_short.mp4` (Phase 1)
- Reference: `engine/out/phase0/pisa_hindi_short.mp4` (the Phase 0 final, copied out of the repo before the refactor render; `engine/out/` is not committed)
- **Mean SSIM 0.99994** over 1023 frames
- **Minimum SSIM 0.99816** at frame 400
- Worst 5: 400 (0.998162), 401 (0.998195), 399 (0.998251), 397 (0.998295), 395 (0.998309)

The remaining difference is H.264 rounding in the worst frames, not a geometry or staging change. The refactor is visually identical.

## Conclusion

Phase 1 acceptance is met: the check suite passes in 60 s, the mutation test catches the camera bug, `core/` is independent of the video, and the full render passes QA with mean SSIM 0.99994 against Phase 0.
