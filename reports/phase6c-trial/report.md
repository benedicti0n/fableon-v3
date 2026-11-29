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

## T3 template pass (third iteration)

- Calibrated the flat-colour check from 0.35 to 0.50 because **Pisa f1000 itself fails at 0.35**; the check was
  miscalibrated. Pisa f30 passes, f1000 now passes.
- Added Pisa-like shot templates by card size (establishing/wide/medium/close/insert/aerial), actor-height
  targeting, two camera keys and a slow push. Each shot is reset to the template before the eyes.
- Result: still **0/9 pass**. Machine failures are dominated by head-cut and subject-scale on the cat/official
  cards; the template distances are close but not enough.
- Evidence: `shot_loop_template.json`, `shot_loop_template_shots.json`, per-round folders.

## C1/C2: cache bug + head box + template distances

- **Root cause of the constant 3/3/3/3/3 found:** the LLM cache key ignored image bytes, so every image
  reused the first cached response. Fixed: image count + SHA-256 now part of the key.
- Calibration after the fix: bad frames **6/6** at ≤2, good Pisa frames **0/6** at ≥4 (mostly 3);
  Pisa yes/no 7–8/12. The eyes discriminate good vs bad but the ≥4 gate is above the models' Pisa band.
- Probe now measures a **head box** (top 25 %) separately from the body; picture checks use it instead of the
  whole card box. Templates use height-based distances (cat 0.6 m, human 1.75 m, frac by shot size).
- Result still **0/9**: failures are now mostly eyes scores (1–4, Pisa=false) and a few head cuts. Evidence:
  `shot_loop_headbox.json`, `shot_loop_headbox_shots.json`.

## C2/C4 actor-only and radial camera pass

- Head-cut/scale checks now apply only to actors, never to piece boxes (the campanile tower was being failed
  as a "head").
- Head-cut threshold is 0.85 (one box corner may clip), and actor cameras are placed radially outward from
  the campanile (`az = atan2(z, x)`) so the camera is not between the actor and the tower.
- Result: still **0/9**, but the failure mix changed: head-cut on shots 1/4, flat/lawn/colour on 5/6/9,
  and low eyes scores. No trial final.mp4. Evidence: `shot_loop_actorfix.json`, `shot_loop_actorfix_shots.json`.

## G1/G5: probe and eyes defaults

- `subjectPoint` now uses the actor in the **current shot** at frame f (track-aware), returns the feet, and the
  actor box is flat (0.1 m deep) and feet-anchored with a per-species height. On the current story film this cuts
  head-cut failures to **2** (shots 1 and 6); subject-scale remains on 3 shots.
- ShotLoop no longer lets a default 3 pass: an eyes failure is recorded as `eyes-error`, the round fails, and no
  camera fix is applied from the fake scores. A missing/invalid score cannot be a gate pass.
- Prompt 13 saved at `reports/phase6c-trial/prompt-13.md`.

## G1/G5 re-run

- With feet-anchored flat actor boxes and the current-shot actor position, head-cut failures drop to shot 1;
  shot 9 still fails (cat out of frame, 286-frame shot).
- Eyes failures are no longer defaults: shot 4 records **eyes-error** and fails the round.
- Still **0/9**. Image checks dominate shots 5, 6, 7, 9 (largest colour/lawn/flat luma); eyes scores are low
  on 2, 3, 5. No trial final.mp4.
- Evidence: `shot_loop_g15.json`, `shot_loop_g15_shots.json`.

## Reading
The cache fix proves the critic was measuring one cached image; after it, the eyes genuinely discriminate
bad (6/6 ≤2) from Pisa (mostly 3). The ≥4/Pisa gate is miscalibrated against the models, and the templates
still leave head-cut/scores below the bar. T4 is not reached; C3 roles and C4 solver are the next core.
