# Phase 3 regression

## DataShort full render

`fablion run projects/pisa --from S9 --to S13 --no-doctor` after switching the project to `DataShort`:

- Render: 1023 frames, 1080x1920, 30 fps, 1 worker, ANGLE/Metal; **86.4 s** at **11.84 fps** (fresh
  `projects/pisa/09_render`; no chunk reuse).
- Audio: cached S11/S12; S10 re-ran because `project.json` changed composition; mix **−15.01 LUFS**,
  **−1.20 dBTP**; voice −15.07, music −25.41, sfx −31.75 LUFS.
- Mux + QA: 7.7 s; `final.mp4` 1023 frames; QA clean:
  `SPECS 1080x1920 30/1 fps, 1023 frames, 34.100 s`; `black []`, `unplanned white []`, `frozen spans []`,
  `POPS []`; no silences.

## Whole-video comparison

- New: `projects/pisa/final.mp4` (DataShort).
- Reference: `engine/out/phase1/final.mp4` — the Phase 2 final was overwritten by the DataShort run; the
  preserved Phase 1 final differs from the Phase 2 final by SSIM 0.99994 and is the available reference.
- **Mean SSIM 0.99994**, **minimum 0.99816** at frame 400; worst 5: 400, 401, 399, 397, 395 (0.99816–0.99831).
- The DataShort render and the Phase 1 silent stream are visually identical (DataShort golden 21/21 at 1.0);
  the residual is the stream-copy mux/H.264 path, above the required 0.999 mean.

## Orchestrator status

`fablion status projects/pisa`:

```
S0   done  no   11.1s  d9156520
S1   done  yes   0.4s  b36375bf
S2   done  yes   0.2s  b1f5c6a9
S3   done  yes   0.2s  2b1474a3
S4   done  yes   0.2s  0c3b2c89
S5   done  yes   0.5s  e6404dd2
S6   done  yes   0.3s  c378d3e8
S7   done  yes   0.6s  ea2468c1
S8   done  yes  28.8s  131818a7
S9   done  yes  86.7s  1b2a5d6b
S10  done  yes   7.3s  91122d38
S11  done  yes   5.2s  87d550d0
S12  done  yes   2.3s  0c72ca31
S13  done  yes   7.7s  76babc33
```

S5–S7 now validate their JSON and assemble `07_cast/film.json` + `13_qa/planned.json`; S8/S9 run
`DataShort` with `--film`; a second `fablion run` skips every stage except S0 (uncached by design).
