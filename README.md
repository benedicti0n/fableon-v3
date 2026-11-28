# Fablion V3 reference kit

The exact code and data that produced `pisa_hindi_short.mp4`, the Leaning Tower of Pisa Hindi cartoon short (34.1 s, 1080x1920, 30 fps). Use it as the reference implementation and first regression test for Fablion V3.

## Contents
| Path | What |
|---|---|
| `docs/FABLION_V3_ARCHITECTURE.md` | **Start here**: the V3 architecture, the stage-by-stage flow, LLM roles and the build plan |
| `docs/PISA_POSTMORTEM.md` | How the Pisa video was made: every step, the timings, everything that broke |
| `engine/src/core/` | The reusable look engine: FilmWorld, ShortComposition, camera, cards, toon, paint, build, lights, shade, ink, lens blur, grade |
| `engine/src/videos/pisa/` | The Pisa film: `story.ts`, `world.ts`, `staging.ts`, `index.ts` |
| `engine/lib/runner.mjs` | Shared render runner: GL defaults, bundle reuse, launch retries |
| `projects/pisa/` | The Pisa project store: facts, script, voice, word timings, code, docs, outputs |
| `audio/lib/` | Shared audio library: `dsp.py`, `instruments.py`, `sfx_gen.py`, `music.py`, `mixer.py`, `timeline.py` |
| `voice/lib/` | Sarvam TTS (`synth.py`), assembly (`assemble.py`), Whisper word timings (`words.py`) |
| `orchestrator/` | Swift package (FablionCore + `fablion` CLI); builds in Phase 2 |

## Phase 0: reproduce Pisa on an M1 Mac
Requirements: Homebrew `node@22`, ffmpeg (arm64), and Python 3 with the repo venv.

```bash
brew install node@22 ffmpeg
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cd engine && npm ci || npm install
npx remotion browser ensure
```

Every tool sources `tools/env.sh`, which puts Node 22 (`/opt/homebrew/opt/node@22/bin`) and `.venv/bin` first on `PATH`; the scripts use ANGLE/Metal on macOS by default. Run the check suite with `bash tools/check.sh full` (the `bash` form avoids a headless-Chrome relaunch bug on this Mac); `tools/doctor.sh` checks the whole environment.

1. Check the environment and golden stills.
   ```bash
   ./tools/doctor.sh
   ./tools/compare_stills.sh
   ```
2. Render a few stills directly if needed.
   ```bash
   cd engine && node scripts/stills.mjs out/check_ 30,95,340,600,685,840,1000 0.5
   ```
3. Benchmark, then run the resumable render farm (it reads `engine/config/machine.json`).
   ```bash
   ./tools/bench.sh
   cd engine && node scripts/render_farm.mjs 1080p 1 256 out/pisa
   ```
4. Build the score, SFX and mix in the project store.
   ```bash
   cd projects/pisa
   ../../.venv/bin/python code/score.py --project . --lib ../../audio/lib
   ../../.venv/bin/python code/sfx.py --project . --lib ../../audio/lib
   ../../.venv/bin/python code/mix.py --project . --lib ../../audio/lib
   ```
5. Mux and QA are the orchestrator's S13 (`fablion run projects/pisa`); the Phase 0/1 reference final is kept outside the repo at `engine/out/phase0/pisa_hindi_short.mp4`.

The voice (`03_voice/voice.wav`) and timings (`04_timing/words.json`) are included, so Sarvam isn't needed for phase 0. `voice/lib/synth.py` expects the Sarvam key in the `api-subscription-key` header. In the cloud session the proxy injected it; on the Mac, add the header from the Keychain or an environment variable.

## Orchestrator (Phase 2)

```bash
cd orchestrator && swift build && cd ..
orchestrator/.build/debug/fablion status projects/pisa
orchestrator/.build/debug/fablion run projects/pisa          # S0-S13 (DataShort), stops at S9 until approved
orchestrator/.build/debug/fablion approve projects/pisa look
orchestrator/.build/debug/fablion run projects/pisa          # continue; second run is cached
```

Stage list, cache keys, approvals and the SwiftUI-facing API are in `docs/ORCHESTRATOR.md`.

## Pinned versions (do not change without the golden-still test)
remotion / @remotion/* 4.0.547 · react, react-dom 18.3.1 · @react-three/fiber 8.18.0 · @react-three/postprocessing 2.19.1 · postprocessing 6.39.6 · three 0.170.0. React 19 + react-three-fiber 9 + @react-three/postprocessing 3 renders blank frames inside Remotion.

## Provenance and licence
- **Engine and audio library:** built from the `cartoon-3d-short` skill's bridge template (MIT, see `LICENSE-template-MIT.txt`). It was extended in this session with Pisa's world, story, staging, score, SFX and mix, and with fixes: the crossfade dispose crash, CPU/parallel render scripts, ground-layer offsets.
- **Not included:** the skill's `references/` folder (frames and sheets from a third-party channel, study material that must not be redistributed), `node_modules`, renders, and voice/ASR models.
- **Kenney CC0 props:** optional and not included. Trees and bushes are procedural.
