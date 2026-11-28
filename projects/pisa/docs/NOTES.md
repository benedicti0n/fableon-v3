# Hindi 34 s cartoon short: "टेढ़ी मीनार जिसे जंग ने बचाया" (Leaning Tower of Pisa)

Made with the `cartoon-3d-short` skill: three.js inside Remotion, the template's look (lights, two-tone shading,
ink pass, lens blur, grade, cards), and a new world, story and cast. Hindi voice by Sarvam AI (Bulbul v3, "aditya").

## Files
- `SCRIPT.md`: facts with sources, plus the approved Hindi script and picture plan.
- `voice/`:
  - `synth.py` calls Sarvam TTS (hi-IN, 48 kHz, pace 1.12). The API key is injected by the session proxy; no key is stored here.
  - `assemble.py` joins the lines with set pauses → `voice.wav` (34.1 s) and `lines.json`.
  - `words.py` takes Whisper-medium word times per line → `words.json`.
- `/home/user/pul-short/remotion/src/videos/pisa/` (composition `PisaShort`, 1080x1920, 30 fps, 1023 frames):
  - `story.ts`: shots on the Hindi word frames, plus the tower's state over time — levels built, lean, curved upper levels, the "what if" fall and rewind, quake sway. Also cameras, kicks, quake shake, lens blur.
  - `world.ts`, the tower:
    - 8 levels built from row-ordered cylinders, revealed course by course with `drawRange`.
    - Arcades are alpha-cut shells over a core, so the ink pass draws every arch.
    - The base leans on its centre and sinks on the low side; the "what if" fall pivots on the low base edge.
  - `world.ts`, the setting: lawn, cathedral, baptistery, a long wall building, city wall, Italian houses, cypresses, hills; construction-site vs modern ground; scaffolds; weeds.
  - `cast.ts`: tourists "holding up" the tower, builders with hammers, the sinking builder, medieval soldiers with spears, the old builder, the banana pop, quake reactions.
  - `toon.ts` additions: helmet, spear, beard, the `hold` arm pose, and banana / mud / drops / cracks / dust effect cards.
  - `build.ts`: adds `setSight()`, so `house()`/`prop()` keep the camera sight lines clear.
- `audio/`:
  - `music_pisa.py`: an original score built with the template's synthesized band.
  - `sfx_pisa.py`: the cue list. Hammer hits are computed from the same hammer formula the cards use.
  - `mix_pisa.py`: ducking, section levels and the tape-rewind effect; −15 LUFS, −1.2 dBTP.
  - Outputs `mix.wav`, `stem_*.wav` and `cues.md`.
- Render: `/home/user/pul-short/remotion/scripts/render_pisa.sh` (4 parallel browsers), then `finish.sh` (mux + QA).

## Deviations from the skill's rules
- Hindi instead of English, and a Sarvam TTS voice (both asked for by the user).
- 1080x1920 final rather than 2K: this is CPU-only rendering.
- Look checks were done directly from contact sheets, not by an Opus-max verifier agent.

## QA fixes after the first full render
- **Shot 2:** at 0.6 m lens height the cobble path z-fought into lawn on a few frames. The cobbles now sit 3 cm up with a polygon offset and the camera near plane is 0.5. The path starts outside the 17 m site ring, so it never draws over the medieval dirt.
- **Shot 4:** the scaffold jumped from level 0 to level 1 when level 0 finished (frame 235). Shot 4 now keeps the level-0 scaffold.
- **Shot 10:** the drying cracks were under the site's dirt ring. They now sit above it, as lines only, and the hammer's impact burst sits under the hammer.
- **Patching:** the patches (70-118, 209-269, 546-625) were rendered in 3 parallel processes and spliced frame-accurately into the first render with one CRF-16 re-encode. The original is kept as `out/pisa/video_silent_v1.mp4`.
- **Final QA** (`remotion/out/pisa/qa/report.md`): 1080x1920, 30 fps, 1023 frames, 34.1 s; −15.0 LUFS, −1.2 dBFS; no black, white, frozen or pop frames.

## Output
- `pisa_hindi_short.mp4` (H.264 CRF 16, AAC 320k).
