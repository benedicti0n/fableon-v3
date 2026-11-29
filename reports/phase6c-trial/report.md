# Phase 6c trial — 1017 director, T1–T3

## T1
- `deepseek-flash` is DeepSeek V4.1 Flash 1017; legacy `deepseek-v4-flash-vision-exp` added.
- Live image call accepted an image in 5.3 s for **$0.0010164**; vision verified.
- `config/profiles/deepseek-flash-1017.json` passes `profile check`; 1017 is director + eyes.

## T2
- Probe clearance + actor boxes; `picture.ts` checks scale, head cut, clearance, shot length, activity.
- `image_checks.py` checks largest colour region, lawn+sky, flat luma.
- Tests pass; on the Phase 6b film the checks fire 64 issues (not lenient).

## T3
- `fablion ai shot-loop` renders 3 stills per shot, runs T2 + image checks, sends the strip + Pisa reference
  to 1017, applies its camera edit, re-renders, max 2 rounds (tested).
- Result: **0/9 shots passed**. 1017 returned camera JSON (`{"id","fixes","camera":[...]}`) instead of the
  requested score schema; its edits were often unphysical (dist 0.4–0.6 m, target z=13), and no scores /
  Pisa-quality flag were produced. The loop applied the cameras, machine checks still failed, and no shot
  reached the strict pass.
- Artifacts kept: `08_look/shot_<n>/round_<k>/{f*.jpg,strip.jpg,checks.json,picture.json,critique.raw.txt}`;
  `shot_loop.json`; looped shots saved as `shot_loop_shots.json`.
- Second run with **Gemini 3.1 Pro eyes** (1017 still director) also returned **0/9**: the eyes model again
  emitted a raw camera array instead of scores, so the strict gate defaults to 3/false. The prompt/contract,
  not just the model, is the problem.
- Trial spend: ~$0.03 of the $5 cap.

## T3 contract split (second iteration)

The eyes and the camera edit are now separate:
- eyes return only scores/Pisa/reasons (`schemas/shot_eyes_scores.schema.json`);
- a separate 1017 director call returns a constrained camera edit (`schemas/shot_camera_edit.schema.json`),
  clamped to dist 2–260 m, az ±60, el ±15.
- The eyes contract now works: it returns the score object (observed scores 3/3/3/3/3, Pisa true), but the
  machine checks (largest colour region 0.40 > 0.35, head-cut) still fail, so **0/9 pass after 2 rounds**.
- Evidence: `08_look/shot_<n>/round_<k>/{critique.json,fix.json,checks.json,picture.json}`;
  `shot_loop_split.json`; looped shots `shot_loop_split_shots.json`.

## Reading
1017 can see and describe an image. The split contract fixes the output shape, but the eyes are lenient
(3s, Pisa true) while the hard checks still fail. The shot cameras need a larger change than ±60°/2.5x, or
shot templates. T4 is not reached.
