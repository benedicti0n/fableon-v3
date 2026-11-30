# Report 17 (partial) — R2 golden fix; R1 sound and solver queued

## 1. Ratings

- B: **7/10** — “B is better. The cat looks bad but the direction is good; the art could have been better.”
- B art pass: **8.5/10** — “yes i can rate the projects/engineering-failure@oracle-b/final.mp4 easily 8.5. its good now.” B is locked; H retired.
- H: not rated; B preferred.

## 2. R2 — golden ending

- `rebuilt` emissive lowered from (0.14, 0.11, 0.06) to (0.05, 0.04, 0.02).
- Golden shade lift reduced: shade [0.2, 0.17, 0.22], lift [0.06, 0.06, 0.10] instead of a blue-violet wash.
- Golden shadow tint reduced 40 %.
- Before/after: `reports/phase6d/before-after-golden-{832,879,912,993}.jpg`.
- Art-pass film re-rendered: 91.2 s; QA clean; black/white/frozen/pops empty, −15.0 LUFS / −1.2 dBTP.

## 3. R1 — sound

Not yet implemented. The current B cues are the Phase 6b stems (Pisa story) and do not match B's events; Claude's Prompt 17 asks for a derived-cue S11 stage. This is the next code task after the art re-rating.

## 4. Costs

- Tracked LLM for the whole project: ~$7.50. Oracle incremental: ~$0.05. Voice not itemized; local M1 render.

## 5. Outcome

B is tagged `oracle-b-art-v1` and the film is done. R1 derived sound and the R4/R5 solver remain future work, not blockers for this film.

## 6. Next

Art re-rating (1–10) → R1 derive_cues stage → R3 re-render → R4 templates / R5 solver / R6 plan.
