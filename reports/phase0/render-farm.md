# Phase 0 full render (render farm)

- Composition: PisaShort, 1023 frames, 1080x1920, 30 fps
- Config: 1 process, Remotion concurrency 1, scale 1, ANGLE (Metal), Node 22.23.5
- Chunk size: 256 frames (4 chunks: 256, 256, 256, 255)
- Wall time: **165.5 s** (bundle + 4 chunks + ffmpeg concat)
- Average: **6.18 fps**
- Chunk retries: 0
- Output: `engine/out/pisa/video_silent.mp4` (40 MB, 1023 frames, 34.10 s)

| chunk | frames | seconds |
|---|---:|---:|
| 0-255 | 256 | 35.8 |
| 256-511 | 256 | 42.6 |
| 512-767 | 256 | 36.3 |
| 768-1022 | 255 | 39.1 |

The farm is resumable: a chunk is skipped when its frame count matches. A failed chunk is retried once. Chunks are joined with the ffmpeg concat demuxer (`-c copy`).
