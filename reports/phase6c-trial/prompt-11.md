# Prompt 11 — Phase 6b trial: DeepSeek V4 Flash 1017 director

Both Phase 6b films were rated unacceptable; do not tag phase6-done.

Features:
- T1 model setup: exact API id for DeepSeek V4 Flash 1017, prices, vision capability via one live image call,
  profile `deepseek-flash-1017` (director/score/cues -> 1017; eyes -> 1017 if vision, else vision-exp;
  gemini-3.1-pro eye fallback).
- T2 model-independent picture checks (probe + Python image checks) wired into the repair loop.
- T3 shot-level look loop: 3 stills/shot, T2 checks, eyes 1-5 + "Pisa-quality yes/no", director edits only
  that shot, max 3 rounds, keep every round.
- T4 trial: variant from S5, new cards shown to the user, JSON -> loop -> approval -> S9-S13 -> final.mp4.
- T5 evidence under reports/phase6c-trial/.

Budget: $5 for this trial. Never delete failed artifacts.
