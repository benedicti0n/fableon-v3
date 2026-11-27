# Fablion V3: architecture and build plan

How to turn the exact process behind `pisa_hindi_short.mp4` into a native Mac app. The user gives an idea; the app researches, writes, voices, builds, animates, scores, mixes, checks and delivers the short, stopping only for the user's approvals.

The working code that made the Pisa video is in this kit (`engine/`, `project-pisa/`). Treat it as the reference implementation and the first regression test.

---

## 0. The one thing to get right

What actually produced each part of the Pisa video:

| Part of the video | How it was made | External service? |
|---|---|---|
| Facts | LLM + 3 web searches, sources recorded | web search |
| Script (Hindi) | LLM, following a beat template | LLM |
| Voice | Sarvam Bulbul v3, speaker "aditya", one call per line | **Sarvam API** |
| Word timings | Whisper medium, local, one line at a time | no |
| 3D world (tower, cathedral, houses, sky) | LLM wrote three.js code that runs on a fixed look engine | no |
| Characters | LLM picked outfits, poses and expressions from a Canvas2D drawing library, and added a few (helmet, spear, beard, "hold" pose) | no |
| Effects (banana, mud, dust, cracks) | LLM wrote small Canvas2D drawing functions | no |
| Music | LLM composed notes and sections; Python synth instruments play them | no |
| Sound effects | LLM wrote a cue list; procedural generators synthesize them | no |
| Render, mix, QA | deterministic code | no |

**So V3 is not a chain of generative media APIs.** It is one deterministic engine with a fixed look, and an LLM that writes instructions for it. Every frame and every sound is computed from those instructions plus the voice's word timings. That is why the result is consistent, frame-accurate and repeatable.

Do not add image, SVG, 3D or music-generation APIs for the core picture or score. They break the shared style and the frame-locked timing. The only media API is the voice (TTS).

---

## 1. System overview

```
┌──────────────────────────── Fablion V3 (macOS, Apple silicon) ─────────────────────────────┐
│ SwiftUI app: projects · new idea · stage timeline · approvals · previews · logs · costs    │
│        │                                                                                    │
│ Orchestrator (Swift): stage graph · input-hash cache · job queue · retries · cancel/resume  │
│        │            │                │                 │                │                   │
│   LLM gateway   TTS client      Engine sidecar     Audio sidecar      ASR            ffmpeg │
│   (any provider (Sarvam)        Node + Remotion +  numpy/scipy synth  whisper.cpp    (arm64)│
│    per stage,                   three.js look      score · SFX · mix  Metal / forced        │
│    JSON schemas,                engine; headless   loudness · limiter alignment             │
│    validators)                  Chrome, GPU (Metal)                                         │
│        │                                                                                    │
│ Project store: one folder per video, one subfolder per stage, manifest.json (hashes)        │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **App (SwiftUI):**
  - Screens: new project (idea, language, voice, target length); stage timeline with status and outputs; approval screens; video player; logs and cost per stage.
  - Settings: provider keys (stored in the Keychain) and the model used for each stage.
- **Orchestrator:**
  - Runs the stages in order. Each stage declares its inputs (artifact files and config) and its outputs.
  - Cache key = hash of inputs + stage version + model config, so unchanged stages are skipped and any stage can be re-run.
  - Calls sidecars as subprocesses and streams their logs into the UI.
- **Engine sidecar:** the reference `engine/`, generalized (section 3). Commands, all JSON in and out:
  - `still <frames>`: images at chosen frames.
  - `render <range>`: a video chunk.
  - `probe <frames>`: each subject's on-screen box, size and distance from the lens, for the automatic checks.
- **Audio sidecar:** the reference `project-pisa/audio`, generalized. Commands: `score <score.json>`, `sfx <cues.json>`, `mix`.
- **ASR:** whisper.cpp with Metal gives word timestamps; forced alignment against the known text is better.
- **LLM gateway:** one interface for every provider, with:
  - per-stage model choice and JSON-schema output;
  - validators, with a repair loop that sends validation errors back up to 3 times;
  - prompt caching for the library catalog and engine docs;
  - token and cost logging.

### Project folder layout

```
<project>/
  manifest.json            stage → {input hash, outputs, status, model, cost}
  01_research/facts.json
  02_script/script.json                 ← approval 1
  03_voice/lines/*.wav  voice.wav  lines.json
  04_timing/words.json  clock.json      (fps 30, TOTAL frames)
  05_shots/beats.json  shots.json
  06_scene/scene.json  tracks.json  pieces/*.ts (only new set pieces)
  07_cast/cast.json  fx.json
  08_look/round_N/{stills/*.jpg, sheet.jpg, checks.json, review.json}   ← approval 2 = picture lock
  09_render/chunks/*.mp4  video_silent.mp4
  10_score/score.json  music_raw.wav
  11_sfx/cues.json  stem_sfx.wav
  12_mix/mix.wav  stems/*.wav  report.json
  13_qa/report.json  sheets/*.jpg  patches/*
  final.mp4  NOTES.md
```

---

## 2. The pipeline, stage by stage

Values in *italics* are what the Pisa run used.

### S0 Doctor (every launch)
- Checks:
  - the engine versions are exactly the pinned ones;
  - Chrome's GPU WebGL renders a smoke-test still, and it isn't blank;
  - ffmpeg, whisper and the Python libraries are present;
  - the API keys respond.
- Then runs the golden-still regression (section 7, phase 1).

### S1 Topic and research
- **In:** the idea (can be vague), language, audience.
- **Work:**
  1. LLM proposes 2–3 topics that fit the format: a true story, a visible physical cause and effect, an everyday explanation, a twist or callback ending, and something the engine and library can show.
  2. After the user picks, web search plus LLM extract facts.
- **Out:** `facts.json`: `[{claim, sources[], confidence, conflicts?}]`.
- **Checks:** every claim has at least one source; conflicting claims are flagged and must be kept out of the script (*Pisa: which side of the upper floors is taller*).

### S2 Script (approval 1)
- **Beat template:**
  1. Hook: the absurd fact.
  2. Setting: year, place.
  3. Problem.
  4. Twist.
  5. Explanation (everyday logic).
  6. Consequence.
  7. Callback.
  - Never describe what the viewer already sees.
  - No captions or labels.
- **Out:** `script.json`: `[{beat, text (Hindi), meaning (English), picture (one-line shot idea), est_s}]`.
- **Checks:**
  - 6–8 lines;
  - estimated length 30–35 s at the chosen pace;
  - every line traces to facts.
- **Approval:** the user sees Hindi, English meaning and the picture plan side by side, and can edit any line.

### S3 Voice
- **Audition (optional):** one line in 3–4 voices; the user picks.
- **Synthesis:** one TTS call per line (*Sarvam `bulbul:v3`, `hi-IN`, speaker aditya, 48 kHz, pace 1.12*). If the total misses the target length, change the pace, never the text.
- **Assemble:**
  - Trim each line's silence (*RMS 0.01, keep 10 ms before and 30 ms after*).
  - Join with a pause table (*0.45 after the hook (the flash), then 0.30, 0.35, 0.35, 0.30, 0.40 before the callback; lead 0.25 s, tail 1.30 s*).
- **Out:** `voice.wav`, `lines.json` (line start and end).
- **Checks:**
  - ASR each line and compare it with the script text; on a mismatch, re-synthesize that line;
  - peak ≤ 0.95;
  - no clipped samples.

### S4 Timing
- **Work:** align word timings per line, never on the whole file (*on the whole file, Whisper skipped two lines*).
- **Out:**
  - `words.json`: `[{line, w, s, e}]`.
  - `clock.json`: `{fps: 30, total: ceil(voice_seconds × 30)}`. *Pisa: 34.096 s → 1023 frames.*
- **From here on, every time is in frames.**

### S5 Shot plan
- **In:** script, words, library catalog (what the engine can show).
- **Out:**
  - `beats.json`: every visual event named and anchored to a word (*LEAN0 = 370 for "झुकने" 378, IMPACT = 680 for "गिर" 682, BANANA = 827 for "केले" 830, QUAKE = 929 for "आज" 932*).
  - `shots.json`: for each shot:
    - frame range, light (day or golden), sun azimuth and elevation, fog multiplier;
    - camera keys (position, look-at, lens, creep rate, punch, glide duration, cut, roll);
    - lens blur (amount, focus point);
    - crossfades, flashes, impact kicks and continuous shakes.
- **Rules (validated):**
  - each beat 0–3 frames before its word (the lean ramp may start up to 10 frames early);
  - shots of at least 40 frames, and roughly one per line or half-line;
  - hard cuts on big reframes, glides of 18–48 frames otherwise;
  - every hold creeps 0.15–0.35 % per frame, punching to ~0.5 % on key words;
  - crossfades only at time or place changes; white flashes only into a new era or a "what if".
- *Pisa: 15 shots, two flashes, two dissolves, five impact kicks plus the quake shake.*

### S6 Scene
- **Out:**
  - `scene.json`: set pieces with type, parameters, position, and era or visibility bindings; ground layers.
  - `tracks.json`: story-state tracks such as `built`, `lean`, `curve`, `fall`, `sway`, `scaffold`, `decay`, `weeds`, `era`, keyframed per shot with easing.
- **New set pieces:** if the plan needs something the library lacks (*Pisa: the tower*), the coding model writes one module against the set-piece interface (section 3). It is accepted only after its own stills pass.
- **Rules:**
  - Ground overlays use a fixed height table (*lawn 0, site ring 0.014, cobbles 0.03 + polygon offset, decals 0.03–0.07*).
  - Camera near plane ≥ 0.5.
  - The sight-line culler removes anything that blocks a camera.

### S7 Cast and effects
- **Out:**
  - `cast.json`: actors and crowds, each with outfit, position or tower anchor, pose track, expression changes at beats, prop and blink seed. Crowd generators include marching column, tourist row, scaffold crew and ground crew.
  - `fx.json`: effect events with type, frame range, anchor, size, flat or billboard, soft, and whether it's screen-locked.
- **Rules:**
  - Effect cards are anchored at their visual centre.
  - Screen-locked overlays are placed from the camera at every frame, taking the push-in into account (*the banana went off-screen once*).
  - A periodic action uses a formula shared with the SFX stage (*`hammer(t, rate, offset)`*).

### S8 Look loop (approval 2 = picture lock)
- **Work:**
  1. Render 1–3 stills per shot at its key moments (*21 stills in round 1*) and build a contact sheet.
  2. Run the automatic checks:
     - blank or near-uniform frame;
     - main subject's projected box on screen and big enough;
     - near-lens objects covering more than 15 % of the frame;
     - main subject's brightness (*the white tower side-lit read grey-lavender*);
     - effects actually visible (probe);
     - every unchanged shot matches its last approved still (catches silent code breakage).
  3. Vision review of the sheet against the shot plan produces a fix list. The fix list becomes JSON edits applied by the director model; re-render only the changed shots.
  4. Repeat up to 3 rounds (*Pisa: 21 → 14 → 7 stills, 12 → 3 → 2 issues*).
- **Approval:** the user sees the final sheet. Approval hashes S5–S7 as the **picture lock**.

### S9 Render farm
- Split the frames into N chunks and run N engine workers (each with its own browser). Chunks are resumable; a failed chunk is retried.
- Join by stream copy (each chunk starts on a keyframe).
- Encode H.264 at CRF 16.

### S10 Score
- **In:** beats, shots, motif and instrument library.
- **Out:** `score.json` with:
  - key and tempo, chosen so marching or walking steps land on the beat (*Bb major, 120 bpm*);
  - sections with frame ranges (*hook tutti, cut by a button stab on the flash; construction groove; "uh-oh" on the soft soil; falling slide on the lean; war march with timpani on "जंगों"; 100-year pad; drips and twinkles; what-if runs and silence; theme for the rebuild; banana ding; quake tremolo; final chord after the last word*);
  - hits bound to beats.
- The audio sidecar renders it, with cuts at bar lines.

### S11 SFX
- **Out:** `cues.json`: ambience beds per era plus events. Most events are generated from beats and from the shared formulas (hammer swings, footfalls on the beat); the LLM adds the character moments.
- Levels are relative to the voice: events 6 dB under it, beds at −26 to −30 LU.

### S12 Mix
- Voice unchanged.
- Music ducked 3 dB under speech, with per-section levels relative to the voice (*−9.5 to −12 LU*).
- The ending's level is measured against the whole voice.
- Effects (*the tape rewind*).
- Master to −15 LUFS through a 4×-oversampled limiter at −1.2 dBTP; exact length.

### S13 Mux, QA and patches
- Mux the video and mix (AAC 320k).
- Frame QA:
  - black, white and frozen frames (12+);
  - pops (a frame-difference spike above 3× the local median), ignoring planned cuts, flashes, kicks and shakes;
  - loudness and silences.
- For each finding: diagnose, fix the JSON or the piece, re-render only the affected frame ranges, splice frame-accurately (one re-encode) and re-run QA.
- *Pisa: pops at 79–86 and 114–115 (ground z-fighting) and 235 (scaffold switch); fixes re-rendered 190 frames.*

### S14 Deliver
- Final mp4, notes, and archived artifacts. Library additions are committed together with their golden stills.

---

## 3. The authoring layer: from code to data

In the Pisa run I wrote TypeScript and Python directly. For V3, the LLM should write **JSON that the engine interprets**. Only genuinely new set pieces or drawings are code. This is the most important engineering task: it makes LLM output checkable, diffable and cheap to repair.

| Document | Replaces in the reference | Interpreted by |
|---|---|---|
| `shots.json` | `SHOTS`, `CAMS`, `XFADE`, `FLASHES`, `KICKS`, `DOF` in `story.ts` | engine camera and lens runtime |
| `tracks.json` | `towerAt()` | engine track evaluator (keyframes + easing: linear, smooth, easeOut, easeOut+overshoot, accelerate, reverse) |
| `scene.json` | the constructor in `world.ts` | set-piece registry |
| `cast.json`, `fx.json` | `stage()` in `cast.ts` | staging runtime (crowd generators, anchors, pose and expression tracks) |
| `score.json` | `music_pisa.py` | audio sidecar score renderer |
| `cues.json` | `sfx_pisa.py` | audio sidecar cue renderer |

**Set-piece interface** (TypeScript):

```ts
interface SetPiece<P> {
  type: string;                                    // "leaningTower", "house", "cathedral", ...
  build(params: P, kit: Kit): { root: THREE.Group; anchors: Record<string, Anchor> };
  pose?(state: Record<string, number>): void;      // driven by tracks every frame (lean, built, fall, ...)
  probe?(): BoundingInfo[];                         // what the look checks measure
}
```

**Library catalog:** a generated file listing every set piece (with parameters and anchors), outfit, pose, expression, effect card, instrument, motif and SFX generator. It is sent to the LLM in every authoring stage, so the model only asks for things that exist. It grows with every video; each new item is added with golden stills.

---

## 4. LLM roles and capability tiers

| Stage | Task | Needs | Tier |
|---|---|---|---|
| S1 | topic ideas, fact extraction from search | breadth, citation | cheap → mid |
| S1 | fact cross-check | careful reading | mid |
| S2 | Hindi script with humour and rhythm | strong Hindi writing | strong |
| S5 | shot plan anchored to word frames | timing reasoning, film grammar | strong (director) |
| S6 | tracks and scene composition | spatial reasoning | strong (director) |
| S6 | new set-piece code | 3D coding | strongest coding |
| S7 | staging and effects | spatial + timing | strong (director) |
| S8 | contact-sheet review | vision + film judgement | strong vision |
| S8, S13 | apply fixes as JSON edits | precise editing | strong (director) |
| S10 | score plan from beats and motifs | structured music | mid |
| S11 | character SFX moments (the rest is automatic) | bounded | cheap |
| S13 | QA triage | vision, bounded | mid |

**Guidance:**
- Use **one director model for S5–S8 and the fixes.** In the Pisa run a single model held the script, timing, world and fixes in one context, and that coherence is why it one-shotted. Splitting these across providers is the likeliest way to get V2's mess back.
- Use cheap models only for bounded tasks with strict schemas and automatic validation.
- Every LLM output goes through a schema check and semantic validators, with up to 3 repair rounds.

---

## 5. Rendering on Apple silicon (M1)

- Use Chrome headless shell (arm64) with `chromiumOptions.gl = "angle"` (ANGLE → Metal GPU) instead of the CPU `swangle` this run used.
- **Benchmark on day one:**
  - still time;
  - frames per second at 1080x1920 and 1440x2560;
  - 1–4 workers, comparing separate browser processes with Remotion concurrency.
  On CPU, one browser did about 0.5 fps, so 4 browsers did 1023 frames in 8.8 min. On a GPU each worker should be much faster, and the best worker count may be lower.
- **Memory:** each browser takes about 1–2 GB. On 8 GB machines, limit workers to 2.
- Make 2K (1440x2560, `scale 1.3333`) the default if the benchmark allows. All pixel-sized post effects already scale with output height.
- **Encoding:** keep x264 at CRF 16 for the master. `h264_videotoolbox` is a fast option for previews.
- Remotion bundles copy `public/` into the temp folder: give the engine its own temp folder and clean it after each project.

---

## 6. Mac app specifics

- **Bundled runtimes:**
  - Node (arm64) with the engine's `node_modules`;
  - Chrome headless shell;
  - ffmpeg (arm64);
  - whisper.cpp with the model;
  - a standalone Python with numpy and scipy for the audio sidecar. Later, port the audio to Swift (Accelerate and AVFoundation) to drop Python.
- **Distribution:** Developer ID signing and notarization outside the Mac App Store at first. The app spawns helper processes, which is awkward under the App Store sandbox.
- **Keys:** stored in the Keychain; the LLM gateway and TTS client run in the app process.
- **Disk:** about 150–300 MB per project (chunks, stems, stills); offer to clean intermediates after delivery.

---

## 7. Build plan, step by step

Build the command-line pipeline first and the app last. Use Pisa as the regression test at every phase.

| Phase | Build | Done when |
|---|---|---|
| 0 | Reproduce Pisa on the M1 from this kit (`npm ci`; `scripts/stills.mjs`; `scripts/render_parallel.sh`; `project-pisa/audio/mix_pisa.py`; `finish.sh`) with `gl: "angle"` | final mp4 passes QA; golden stills match the CPU stills (small perceptual difference); render speed recorded |
| 1 | Engine hardening: split the look engine from the Pisa story; smoke still, crossfade-unmount test, 15 golden stills | tests run in under 2 min and catch an injected camera bug |
| 2 | Orchestrator CLI: stage graph, artifacts, hashes, resume, logs | `fablion run project-pisa --from S9` rebuilds the final video from saved artifacts |
| 3 | Data-driven authoring: track evaluator, shot and camera runtime, staging runtime, set-piece registry, score and cue interpreters; port Pisa's code into JSON | Pisa from JSON matches the golden stills and the mix within 0.5 LU |
| 4 | LLM stages S1–S4 with the gateway, schemas, validators and approval 1 | a new idea gives approved facts, script, voice and word timings without manual fixes |
| 5 | LLM stages S5–S7, the library catalog and the new-piece path | a new topic gives a complete scene that renders stills |
| 6 | Look loop: probes, automatic checks, vision review, fix application, approval 2 | round 1 finds and fixes at least 80 % of the issues a human would flag |
| 7 | Sound automation (S10–S12), QA and patch loop (S13) | a new topic delivers end to end with QA clean |
| 8 | SwiftUI app shell over the orchestrator | the user flow is: idea → approve script → approve look → watch |
| 9 | Three new topics in different eras and places; grow the libraries; measure time and cost per stage | each delivers; the weakest stage is identified and improved |
| 10 | Packaging, notarization, auto-update | installs and runs on a clean Mac |

---

## 8. Guardrails (each one is something that broke during the Pisa run)

| Guardrail | Stage |
|---|---|
| Pinned engine stack (React 18.3.1, react-three-fiber 8.18.0, @react-three/postprocessing 2.19.1, postprocessing 6.39.6, three 0.170.0, Remotion 4.0.547) and a smoke still | S0 |
| Crossfade-unmount integration test (the react-three-fiber v8 `dispose={null}` crash) | S0 |
| Per-line TTS and per-line alignment, with an ASR text check | S3, S4 |
| Beat 0–3 frames before its word (validator) | S5 |
| Ground-layer height table, near plane ≥ 0.5, polygon offset on overlays | S6 |
| Subject-in-frame probes, near-lens check, subject brightness, effect visibility | S8 |
| Golden-still diff after every code or JSON change, before any long render | S8, S9 |
| Visible state changes only at cuts or under a transition (the scaffold pop) | S6, S13 |
| Typed sound-generator interface with unit tests | S10, S11 |
| One browser per worker; worker count from the benchmark; retries per chunk | S9 |
| Frame QA with planned-event exclusions, patch and frame-accurate splice | S13 |

---

## 9. Definition of done for every video

- [ ] Every script claim has a source; conflicting claims avoided
- [ ] Script approved; voice 30–35 s; every line transcribes correctly
- [ ] Every beat 0–3 frames before its word; no static hold of 4 frames or more
- [ ] Look approved: subjects lit, on screen, effects visible, nothing blocking the lens
- [ ] Frame count = TOTAL; no black, white, frozen or pop frames
- [ ] −15 LUFS ±0.1, ≤ −1.0 dBTP; music under the voice; hits on their beats
- [ ] No captions or labels; mp4, notes and artifacts archived; new library items have golden stills

---

## 10. Why V2 likely got messy, and how V3 avoids it

I haven't seen V2's code, so these are the usual causes of that kind of mess. Compare them with what you saw.

| Likely V2 problem | V3 answer |
|---|---|
| Several generative media APIs (images, SVG, music), each with its own style | one look engine; the LLM writes instructions, not pixels |
| No master clock: visuals and audio timed separately | the voice's word timings drive every frame and every sound |
| Free-form generation with no visual verification | stills, probes, golden diffs and frame QA at fixed points |
| Many models passing partial context to each other | one director model for planning, building and fixes; cheap models only for bounded jobs |
| Re-runs redo everything; failures lose work | stage artifacts with input hashes; resumable chunks; targeted patches |
| Approvals happen too late | approval 1 at the script, approval 2 at the look sheet, before any long render |
