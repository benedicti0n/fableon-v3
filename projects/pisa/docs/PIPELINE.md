# How the Pisa Hindi short was made — and the exact flow for software that makes these videos

This is a post-mortem of `pisa_hindi_short.mp4` (34.1 s, 1080x1920, 30 fps, 1023 frames). It covers:
1. What made it work.
2. The exact run, step by step, with real numbers.
3. Everything that broke along the way.
4. A stage-by-stage specification for software that reproduces the process reliably.

---

## 1. The eight rules that made it work

1. **The voice is the clock.** The narration is made first. Its length sets the film length (34.096 s → 1023 frames). Its word timings (`words.json`) set every cut, camera move, reaction, sound effect and music hit. Nothing is timed by eye.
2. **Everything on screen is a pure function of (shot, frame).** The tower's state (`towerAt(id, f)`), the camera (`camAt(id, f)`), the lens (`dofAt(f)`) and the characters (`stage(id, f, …)`) all have no memory. So:
   - any single frame can be rendered alone (stills, parallel chunks, patches);
   - two renders of the same frame are identical.
3. **Reuse the look engine; write only the story.** About 3,000 lines were reused unchanged: lights, two-tone shading, ink outlines, lens blur, bloom, grade, sky, the 2D card characters and the house builder. About 1,000 new lines described Pisa: the world, story state, cameras, staging, score and SFX.
4. **One shot list, anchored to words.** Every shot and story beat was written as "frame X = 0–3 frames before word Y".
5. **Stills before renders; the contact sheet is the review unit.** Three rounds of key-frame stills (21 → 14 → 7) caught 17 problems before the long render.
6. **Lock the picture, then make the sound from the same formulas.** Hammer sounds are computed from the same hammer formula the characters use. Music hits use the same frame constants as the picture (lean 370, impact 680, banana 827, quake 929).
7. **Frame-by-frame QA, then patch only what's broken.** The automated check found three problems (all in the first ~240 frames). Only 190 frames were re-rendered and spliced in.
8. **Human gates in exactly two places.** You picked the topic and voice and approved the script; then you watched the result. Everything between was automatic plus self-review.

---

## 2. The exact run, step by step

| # | Step | Input → Output | Tool | Time | Notes |
|---|------|----------------|------|------|-------|
| 0 | Environment | — | Remotion 4.0.547, React 18.3, react-three-fiber 8.18, @react-three/postprocessing 2.19, postprocessing 6.39, three 0.170; headless Chromium with `gl: "swangle"` (CPU WebGL); ffmpeg; Python 3 + numpy/scipy; faster-whisper | already set up | These versions matter (see 3.1) |
| 1 | Topic | idea → 2 candidates | LLM | 1 min | Constraints: true story, visible physical cause and effect, an everyday explanation, a callback ending |
| 2 | Voice audition | 1 line × 4 speakers → `sarvam_voice_samples.mp3` | Sarvam Bulbul v3 | 20 s | You picked "aditya" |
| 3 | Facts | 3 web searches → facts + 4 sources in `SCRIPT.md` | web search | 2 min | Conflicting claims recorded (which side was taller), and the script avoids them |
| 4 | Script | facts → 7 lines + meaning + picture idea per line | LLM | 2 min | **Gate: you approved** |
| 5 | Voice | 7 lines → `lines/i.wav` (48 kHz) | Sarvam TTS, `pace` | 20 s | pace 1.0 = 35.2 s; pace 1.12 = 30.1 s of speech |
| 6 | Assemble | lines → `voice.wav` + `lines.json` | numpy | 1 s | Silence trimmed (RMS 0.01, keep 10 ms before / 30 ms after); pauses [0.45, 0.30, 0.35, 0.35, 0.30, 0.40] s; lead 0.25 s, tail 1.30 s → 34.096 s |
| 7 | Word times | each line → Whisper medium per line → `words.json` | faster-whisper | 1–2 min | Per line, not the whole file: on the whole file Whisper skipped two lines in the bridge short |
| 8 | Shot plan | words → `story.ts` (15 shots, beats, tower state, cameras, kicks, lens) | LLM writing code | ~15 min | See 2.1 |
| 9 | World | → `world.ts` (480 lines) | LLM writing code on the engine | ~20 min | See 2.2 |
| 10 | Cast + effects | → `cast.ts` staging (~150 new), `toon.ts` +110 | LLM writing code | ~10 min | See 2.3 |
| 11 | Look round 1 | 21 stills, 3 browsers → contact sheet | Remotion `renderStill` | ~3 min | 12 problems |
| 12 | Look round 2 | 14 stills | | ~2 min | 3 problems |
| 13 | Look round 3 | 7 stills | | ~1 min | 2 nudges → **picture locked** |
| 14 | Full render | 4 chunks × ~256 frames, 4 browsers in parallel | `renderMedia`, CRF 16 | **8.8 min** wall (chunks 375–528 s) | Joined by stream copy |
| 15 | Score | frame constants → `music_raw` | own synth band | 30 s | 159 lines |
| 16 | SFX | 30 cue definitions → 92 cue instances → `stem_sfx` | sfx generators | 30 s | 178 lines |
| 17 | Mix | voice + music + SFX → `mix.wav` | mixer, limiter | 5 s | −15.01 LUFS, −1.20 dBTP; voice −15.1, music −25.4, SFX −31.8 LUFS |
| 18 | Mux + QA | → `pisa_hindi_short.mp4` + `qa/report.md` | ffmpeg + `short_qa.py` | 1 min | Flagged frames 79–86, 114–115 and 235 |
| 19 | Patch | 3 ranges (190 frames) re-rendered, spliced frame-accurately | 3 browsers, one CRF-16 re-encode | ~6 min incl. one bad attempt | QA clean |
| 20 | Deliver | final mp4 + notes | | | |

### 2.1 The shot plan (`story.ts`)

| Shot | Frames | Anchor word (frame) | What happens | Light |
|------|--------|---------------------|--------------|-------|
| 1 | 0–69 | hook line (8–107) | tourists "hold up" the finished tower | day |
| 2 | 70–118 | cut on "जंग" (72) | one tourist, forced perspective | day |
| — | 119 | white flash, 1 f before "सन" (121) | | |
| 3 | 119–208 | "सन 1173 … पीसा शहर" | aerial of the site; glide on "पीसा" (184) | day, fog ×3 |
| 4 | 209–269 | "नया" (212) | builders hammering at the base | day |
| 5 | 270–313 | "पर" (273), sinks on "नरम" (295) | builder sinks into mud | day |
| 6 | 314–401 | "दूसरी मंज़िल" (317), lean from 370 for "झुकने" (378) | level 3 completes, tower leans, camera rolls | day |
| 7 | 402–456 | "तभी" (405), timpani on "जंगों" (427) | soldiers march, builders drop tools and leave | day |
| 8 → 9 | 457–545 | "सौ साल" (503), 12 f dissolve | 100 years: scaffold decays, weeds grow | day → golden |
| 10 | 546–625 | "सख़्त" (605), hammer hit 603 | water squeezed out, cracks, hammer bounces | day |
| — | 626 | white flash | | |
| 11 | 626–702 | "जल्दी बनाते" (629), impact 680 for "गिर" (682) | floors stack, tower topples, rewind 690–702 | day |
| 12 | 703–790 | "फिर" (706) | upper floors built tilted back, crane up | day |
| 13 | 791–885 | banana on "केले" (830) at 827 | curved tower + banana | day |
| 14 | 886–964 | quake from "आज" (932) at 929 | quake shake, tower sways, tourists wobble | day |
| 15 | 965–1022 | "बचाती है" (968), 10 f dissolve | tourists again, crane out | golden |

**Story state** — one pure function, `towerAt(id, f)`, returns:
- `built`: whole levels plus progress on the current one;
- `lean` (degrees) and `curve` (0..1, counter-tilt of the post-pause levels);
- `fall` (degrees, pivoting on the low base edge) and `sway` (quake);
- `scaffold` level, `decay`, `weeds`, and `era` (medieval or modern).

Every shot is a small piecewise formula over those fields.

**Camera grammar** (taken from the template):
- Every hold creeps forward 0.15–0.25 % per frame, with a "punch" of ~0.5 % per frame on key words.
- Moves are smootherstep glides of 24–48 frames; big reframes are cuts.
- Impacts get a 7-frame shake that flips direction every frame.
- The earthquake is a continuous shake under an envelope.
- Lens blur is a table keyed on frames, with focus points on faces.

### 2.2 The world (`world.ts`)

- **Reused:** sky shader, sun disc and halo, clouds, the two-tone lighting rig, the per-shot sun (now front-right at az 130 so the white tower reads; golden shots front-lit warm at az 150, el 11), fog, the house builder with camera sight-line culling, procedural trees.
- **New tower:**
  - 8 levels built as chained groups (each level is the child of the one below).
  - Each level is a cylinder whose triangles are ordered bottom-to-top, so `drawRange` reveals it course by course during construction.
  - Arcades are canvas textures with transparent openings over a solid core, so the ink pass draws every arch.
  - The lean pivots on the base centre and the tower sinks so the high side stays flush; the low side disappears into the ground.
  - Post-pause levels counter-rotate by 1.5° each (the banana).
  - A separate pivot at the low base edge handles the fall.
- **New set pieces:** cathedral (nave, aisles, transept, apse, dome), baptistery, a long wall building, crenellated city wall, Italian houses in warm colours only, cypresses, hills.
- **Per-era pieces:** a dirt site ring with stone blocks (medieval) and a paved ring (modern), switched per shot. Scaffold per level, weeds that grow.

### 2.3 Characters and effects

- **New outfits:** builder (tunic and cap), old builder (white beard), medieval soldier (helmet and spear), modern tourists.
- **New pose:** `hold`, one arm raised with a flat palm.
- **New effect cards:** banana, mud pool, water drops, cracks, dust cloud.
- **Staging** is one function per crowd mode: tourists, the sinking builder, scaffold crew, the war march, the old man, the "what if", the banana, the quake.
- The hammer formula `hammer(t, rate, offset)` is shared by picture and sound.

### 2.4 Sound

- **Score** (Bb major, 120 bpm, so the soldiers' footfalls at 2 per second land on the beat):
  - hook tutti cut by a button stab on the flash;
  - pizzicato building groove;
  - a tuba "uh-oh" on "नरम";
  - a falling glockenspiel slide on the lean;
  - a minor march with timpani on "जंगों";
  - pad and music box for the 100 years;
  - drips and twinkles for the soil;
  - rising runs, a falling slide and silence for the crash;
  - the theme again for the rebuild;
  - a ding on the banana;
  - a quake tremolo;
  - the final chord after the last word.
- **SFX:** ambience beds per era; hammers at the exact frames the cards swing; squelch, "whoa", stone creak and settle; boots on the beat; dropped tools; drips; "tok" and boing; stacking clicks; topple air and crash; banana pop; quake rumble and gasps.
- **Mix:**
  - Voice unchanged.
  - Music ducked 3 dB under speech, with per-section levels relative to the voice (−9.5 to −12 LU).
  - SFX events 6 dB under the voice.
  - A tape rewind: frames 663–690 played backwards and squeezed into 690–702.
  - Master to −15 LUFS through a 4×-oversampled limiter at −1.2 dBTP.

---

## 3. What broke during this run, and the guardrail each needs

| # | Symptom | Cause | How it was caught | Guardrail for the software |
|---|---------|-------|-------------------|----------------------------|
| 3.1 | Frames rendered blank (background only) | React 19 + react-three-fiber 9 + postprocessing 3 draws nothing inside Remotion's canvas | test still | Pin the stack (section 0) and render a smoke-test still on install |
| 3.2 | Render crashed at the first crossfade | `dispose={null}` is written onto the object in react-three-fiber v8, so `fx.ink.dispose()` didn't exist | chunk crash | Fix in the engine; integration test that renders across a crossfade |
| 3.3 | Rendering at ~0.25 fps | SwiftShader uses one core per browser; Remotion's concurrency setting doesn't help | `top` | Scheduler runs N separate browsers on N frame ranges (N = cores, ~2 GB RAM each) |
| 3.4 | White tower grey/lavender | sun side-lit (az 75) | look round 1 | Per-shot sun default: front-right for bright subjects; check the subject's brightness |
| 3.5 | Soldiers, banana, tourists outside the frame; houses in front of the lens | staging and camera disagreed | look rounds 1–2 | Project every subject's 3D bounds through the shot camera at key frames and assert screen coverage |
| 3.6 | Mud, cracks, dust invisible | decals below the dirt ring (1.4 cm); dust drawn in the low part of its card | look rounds 1–3 | Height registry for ground decals; effect cards anchored at their visual centre |
| 3.7 | Big green blobs in front of the lens | weeds next to the camera | look round 1 | Near-lens prop check (projected size and distance) |
| 3.8 | Ground flickering between cobbles and grass | 1.2 cm overlay at 0.6 m lens height, near plane 0.2 | QA pops 79–86, 114 | Overlay offset ≥ 3 cm, polygon offset, near plane 0.5 |
| 3.9 | Scaffold vanished mid-shot (235) | state switched level inside a shot | QA pop | Continuity rule: visible state changes only at cuts or with a transition; frame-diff check |
| 3.10 | Patch frames zoomed in, type-check passed | an edit placed `//` mid-line and commented out `updateProjectionMatrix()` | visual check of a patch | After every code change, re-render the last approved stills and diff them before any long render |
| 3.11 | Mix crashed | one generator already returned `(audio, anchor)` | crash | Typed generator interface with a unit test per generator |
| 3.12 | Whisper mishears TTS words | ASR on synthetic speech | read the transcripts | Per-line ASR; better, forced alignment against the known text |

Every one of these was found by looking at pictures or by the frame-difference QA, never by the type-checker. **The software must make "render a still and look at it" cheap and automatic.**

---

## 4. The software: the exact flow

### 4.1 Core contracts

- **Project folder**, one subfolder per stage. Each stage writes its outputs plus a hash of its inputs, so re-running skips anything unchanged.
- **Clock:** fps = 30; `TOTAL = ceil(voice_seconds × 30)`; all times stored as frames.
- **Determinism:** the scene is a pure function `render(shot, frame) → image`. No animation state is carried between frames.
- **Locks:** the script lock comes after you approve; the picture lock (hash of story, scene and staging) comes after the look rounds. Sound may only be built against a locked picture.

### 4.2 Stages

| Stage | Input | Output | Engine | Automatic checks | Gate |
|-------|-------|--------|--------|------------------|------|
| S0 Doctor | — | env report | script | versions pinned, Chromium WebGL works, smoke still renders, ffmpeg and Python libs present, TTS key responds | — |
| S1 Research | idea or topic | `facts.json` (claim, source URL, confidence, conflicts) | LLM + web search | every script claim maps to a fact with a source | — |
| S2 Script | facts | `script.json` (lines: beat type, Hindi text, meaning, picture idea, est. seconds) | LLM with beat template | 6–8 lines, ~30–34 s at the chosen pace | **You approve** |
| S3 Voice | script, speaker, pace | `voice/lines/*.wav`, `voice.wav`, `lines.json`, `words.json` | Sarvam TTS per line → trim → pause table → ASR or forced alignment | per-line ASR similarity ≥ threshold; total length within ±10 % of target; peak ≤ 0.95 | (optional listen) |
| S4 Shot plan | script + words | `shots.json`, `beats.json` (named event → frame), `cameras.json`, `dof.json`, `kicks.json` | LLM fills a schema | each beat 0–3 f before its word; shots ≥ 40 f; holds creep; crossfades only at time or place changes | — |
| S5 Scene | picture ideas + library | scene module: set pieces + `state(shot, f)` curves | parametric builders, LLM for new pieces | builds; all set pieces within budget | — |
| S6 Cast + FX | shots + beats | staging spec per shot | character and effect library | outfits and poses exist; effect anchors valid | — |
| S7 Look loop | S4–S6 | stills at 1–3 key frames per shot, contact sheet, automatic findings | still renderer (N browsers) + checks + vision review | blank frame; subject on screen; near-lens blobs; subject brightness; diff against last approved stills | **look approval** (you or a vision model) → picture lock |
| S8 Render farm | locked picture | `chunks/*.mp4` → `video_silent.mp4` | N browser workers, resumable chunks | each chunk's frame count; failed chunks retried | — |
| S9 Score | beats + shots | `music_raw.wav` + section map | instrument library + score template | hits within ±1 f of their beats | — |
| S10 SFX | beats + staging formulas | `stem_sfx.wav` + cue sheet | generator library + cue builder | every beat has a cue; levels relative to the voice | — |
| S11 Mix | voice, music, SFX | `mix.wav` + stems | ducking, section levels, effects, limiter | −15 LUFS ±0.1, ≤ −1.0 dBTP, exact length | — |
| S12 Mux + QA | silent video + mix | `final.mp4` + `qa/report.md` + sheets | ffmpeg + frame QA | black, white, frozen and pop frames (ignoring planned cuts, flashes and kicks); loudness; silences | patch loop → re-check |
| S13 Patch | QA findings | re-rendered ranges, frame-accurate splice | render farm + ffmpeg trim/concat | the fixed frames pass QA | — |
| S14 Deliver | final | mp4 + notes + archive | — | — | **you watch** |

### 4.3 What is fixed engine and what is authored per video

**Fixed engine** (write once, test once, no LLM at run time):
- **Look:** lights, two-tone shading, ink pass, lens blur, bloom, grade, sky, fog, card-character renderer.
- **Rendering:** render farm, still renderer, contact sheets, QA, splice.
- **Audio:** DSP, synth instruments, SFX generators, mixer, limiter, loudness.
- **Voice:** TTS and ASR wrappers.

**Libraries** that grow with every video:
- **Set pieces**, as parametric builders: towers, houses by region, churches, walls, bridges, rivers, terrain, trees.
- **Characters:** outfits by era and region, poses (stand, march, stroll, sit, fall, hold, hammer, wave), 14+ expressions, props.
- **Effect cards** and **music motifs**.

**Authored per video**, ideally as JSON against a schema rather than free code:
- facts, script, shot list with word anchors, beat constants;
- state curves (keyframed tracks such as `built`, `lean`, `curve`, `fall`, `sway`);
- staging, written declaratively (who, where, pose per frame range, expression changes at beats);
- score section plan and SFX cue list.

**New code** only for genuinely new set pieces (this time the tower). That keeps an LLM's edits small and checkable, and avoids errors like 3.10.

### 4.4 Example data shapes

```json
// words.json (from S3)
[{"line": 2, "w": "झुकने", "s": 12.59, "e": 12.93}]

// beats.json (from S4): every visual event named and anchored
{"LEAN0": {"frame": 370, "anchor": "झुकने", "lead": 8}, "IMPACT": {"frame": 680, "anchor": "गिर", "lead": 2}}

// shots.json (from S4)
[{"id": 6, "a": 314, "b": 402, "light": "day", "sun": {"az": 130}, "crowd": "lean",
  "cams": [{"f": 314, "pos": [0, 11, 60], "look": [0, 11.5, 0], "fov": 40, "push": 0.0018},
           {"f": 370, "dur": 26, "roll": -0.05}], "dof": 0}]

// state tracks (S5)
{"built": [[316, 2.2], [352, 3.0, "smooth"]], "lean": [[370, 0], [396, 4.2, "easeOut+overshoot"]]}

// cue (S10)
{"t_frame": 680, "gen": "crash", "level_rel_voice": -2, "kind": "event", "pan": 0, "send": 0.2}
```

### 4.5 Compute and time budget (CPU-only, 4 cores, 15 GB)

- Stills: 5–10 s each after a ~2 s bundle; three browsers in parallel → 21 stills in ~3 min.
- Full render at 1080x1920: 4 browsers → 1023 frames in ~9 min (~0.5 fps per browser). 2K takes roughly twice as long. A GPU machine would be many times faster.
- Sound: ~1 min. QA: ~1 min. A patch of 190 frames: ~3 min.
- Wall time for this video, end to end, was about 2 hours. Most of it was writing the world, cast and score; machine time was under 30 minutes.

### 4.6 Definition of done

- [ ] Every fact in the script has a source; conflicts avoided
- [ ] Script approved; voice length 30–35 s; every line transcribes correctly
- [ ] Every beat 0–3 frames before its word; no static hold ≥ 4 frames
- [ ] Look sheets approved: subject lit, on screen, effects visible, no near-lens blobs
- [ ] Render: frame count = TOTAL; no black, white, frozen or pop frames
- [ ] Mix: −15 LUFS ±0.1, ≤ −1.0 dBTP, music under the voice, hits on the beats
- [ ] No captions or labels in the picture; final mp4 + notes archived
