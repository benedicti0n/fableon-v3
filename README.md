# Fablion V3 reference kit

The exact code and data that produced `pisa_hindi_short.mp4`, the Leaning Tower of Pisa Hindi cartoon short (34.1 s, 1080x1920, 30 fps). Use it as the reference implementation and first regression test for Fablion V3.

## Contents
| Path | What |
|---|---|
| `docs/FABLION_V3_ARCHITECTURE.md` | **Start here**: the V3 architecture, the stage-by-stage flow, LLM roles and the build plan |
| `docs/PISA_POSTMORTEM.md` | How the Pisa video was made: every step, the timings, everything that broke |
| `engine/` | Remotion + three.js project: the look engine (lights, two-tone shading, ink outlines, lens blur, grade, card characters) and the Pisa video (`src/videos/pisa/`) |
| `engine/src/videos/pisa/story.ts` | Shot list anchored to the Hindi word frames, the tower's story state, cameras, kicks, lens |
| `engine/src/videos/pisa/world.ts` | The Pisa world: the tower built level by level (lean, curve, fall), cathedral, houses, site and modern ground |
| `engine/src/videos/pisa/cast.ts`, `toon.ts` | Card characters and staging; Canvas2D drawing library (outfits, poses, expressions, effects) |
| `engine/scripts/` | `stills.mjs` (key-frame stills), `render.mjs` (one range), `render_parallel.sh` (4 workers + join), `sheet.py` (contact sheets), `short_qa.py` (frame QA) |
| `project-pisa/SCRIPT.md` | Facts with sources and the approved script |
| `project-pisa/voice/` | Sarvam TTS (`synth.py`), assembly (`assemble.py`), Whisper word timings (`words.py`), plus the final `voice.wav`, `lines.json`, `words.json` |
| `project-pisa/audio/` | Score (`music_pisa.py`), SFX cue list (`sfx_pisa.py`), mix (`mix_pisa.py`) on the synth and DSP library (`dsp.py`, `instruments.py`, `sfx_gen.py`, `music.py`, `mix.py`) |
| `project-pisa/finish.sh` | Mux + QA |

## Phase 0: reproduce Pisa on an M1 Mac
Install: Node 22, ffmpeg, Python 3 with `numpy scipy` (and `faster-whisper` only if you re-time a voice).

1. Install the engine's dependencies.
   ```bash
   cd engine && npm ci || npm install
   ```
2. Remotion downloads its own headless Chrome for arm64. Then switch the scripts to the GPU: in `scripts/stills.mjs` and `scripts/render.mjs`, set `GL=angle` (environment variable) and `BROWSER` to Remotion's Chrome. Or simply delete the `browserExecutable` lines so Remotion uses its default.
3. Render a few stills and compare them with the ones in `docs/PISA_POSTMORTEM.md`.
   ```bash
   GL=angle node scripts/stills.mjs out/check_ 30,95,340,600,685,840,1000 0.5
   ```
4. Run the full render (adjust the worker count in the script after benchmarking).
   ```bash
   GL=angle ./scripts/render_parallel.sh
   ```
5. Build the mix.
   ```bash
   cd ../project-pisa/audio && python3 mix_pisa.py
   ```
6. Mux and run QA.
   ```bash
   cd .. && ./finish.sh
   ```

The voice (`voice.wav`) and timings (`words.json`) are included, so Sarvam isn't needed for phase 0. `voice/synth.py` expects the Sarvam key in the `api-subscription-key` header. In the cloud session the proxy injected it; on the Mac, add the header from the Keychain or an environment variable.

## Pinned versions (do not change without the golden-still test)
remotion / @remotion/* 4.0.547 · react, react-dom 18.3.1 · @react-three/fiber 8.18.0 · @react-three/postprocessing 2.19.1 · postprocessing 6.39.6 · three 0.170.0. React 19 + react-three-fiber 9 + @react-three/postprocessing 3 renders blank frames inside Remotion.

## Provenance and licence
- **Engine and audio library:** built from the `cartoon-3d-short` skill's bridge template (MIT, see `LICENSE-template-MIT.txt`). It was extended in this session with Pisa's world, story, staging, score, SFX and mix, and with fixes: the crossfade dispose crash, CPU/parallel render scripts, ground-layer offsets.
- **Not included:** the skill's `references/` folder (frames and sheets from a third-party channel, study material that must not be redistributed), `node_modules`, renders, and voice/ASR models.
- **Kenney CC0 props:** optional and not included. Trees and bushes are procedural.
