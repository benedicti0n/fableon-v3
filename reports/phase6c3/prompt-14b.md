=== FABLION V3 · PROMPT 14b (finish Prompt 14: make the set visible to the checks, re-stage, re-author) ===

Context (review of c6be064):
(1) probe.pieceBoxes() reads piece.position, but set v2 pieces use params.at, and arcadeRow / basilica / waterPlane /
    pavedSquare have no case. All fall to a 20 m box at the origin; the campanile box is 62 m tall (model ~96 m).
    The probe reports 0 camera-inside, but shots 3/7/8/11 have the camera inside procuratieNuove and shot 10
    inside the basilica.
(2) procuratieNuove spans x −150…0, z 8…16: its north face is 2 m from the tower plinth. Nearly every actor stands
    at x −3…3, z 7–10, i.e. inside that block or in the 2 m gap, so every camera that frames them is in a wall.
(3) Pisa wides: camera 55–95 m from a 56 m tower (1.0–1.7 × H), height 0.6–3 m, fov 40–64. Oracle wides: 20–50 m
    from a 96 m tower (0.2–0.5 × H). Tower top is in frame in 0/15 shots.
(4) Stills every 120 f, so 7/15 shots were never looked at. O1's checks and O2–O4 were skipped.
Same HARD RULES as Prompt 14 (no shot loop, no LLM director, LLM ≤ $0.50, commit review images ≤ 1 MB under
reports/phase6c3/). Do NOT tag phase6-done.

P1 Probe sees the set. Derive piece boxes from the library's own build() (THREE.Box3 per part, cached per piece +
   params), not hand-written sizes, so the probe cannot drift from the library again. Compound pieces (basilica
   façade + domes, campanile shaft/belfry/attic/spire, arcadeRow) give one box per part. Unit test on the c6be064
   oracle shots: 3/7/8/11 → camera-inside procuratieNuove, 10 → basilica.
P2 Tools. (a) tools/topview: piece footprints, actors, camera frustum wedges per shot (9:16 horizontal fov), red =
   camera inside, orange = clearance < 1.5 m; png ≤ 1 MB. (b) contact sheet = 3 stills per shot (a, mid, b−1),
   all 15 shots. Commit both for every set/plan change.
P3 Set + staging (finish O1). Work in variant engineering-failure@oracle (copy the current files; leave
   @deepseek-flash-1017 for the trial). Move procuratieNuove so its north face is ≥ 12 m from the tower
   (e.g. at [−85, 22]: x −160…−10, z 18…26). Stage actors in the open square west of the tower: x −25…−60,
   z −35…−5, ≥ 12 m from any wall. Then O1's checks as written (≥ 3 pieces within 30 m of each staged actor,
   top view + 4 staged stills).
P4 Continue O2 → O4 in order (campanile states, poses, staging/fx). The plan needs them.
P5 O5 camera authoring with Pisa ratios (author each shot in the top view and probe BEFORE rendering):
   - hero/establishing wides: camera 1.0–1.7 × tower height from the tower (≈100–165 m), height 0.6–3 m,
     fov 40–56; whole tower in frame at 70–85 % of frame height. Checked example: [−120, 1.6, −25] → [0, 40, 0],
     fov 50 → 123 m, top + base in frame, 77 %.
   - wide over the crowd: ≈ 1.0 × H, crowd 10–25 m in front of the lens. Example: [−95, 2.5, −22] → [0, 35, 0],
     fov 56 → 81 %.
   - characters with the tower behind: actors 25–40 m from the tower, camera 5–10 m from them, height 1.0–1.5 m,
     fov 38–50 (Pisa shots 4/5/10 use 5–8 m, fov 38–50).
   - aerial: ≥ 1.8 × H from the lagoon side looking north. Example: [−60, 110, 170] → [0, 30, 0], fov 45.
   Per-shot order: top view + probe clean (0 inside, clearance ≥ 1.5 m; wides: tower top in frame) → 3 stills →
   your look check vs the Pisa sheet → next shot. Then the rest of O5 (cuts on words, sound, QA, sheets, eyes
   advisory, user rating) and O6.

ACCEPTANCE
- P1 unit test passes; top view of the final plan has no red/orange cameras; 15×3 contact sheet committed
- Prompt 14's acceptance (sheets, QA-clean oracle final.mp4, user rating verbatim, check.sh full + swift test)

REPORT: Report 14 format, plus the top view before/after and the per-shot probe table
(distance/H, tower top in frame, clearance).
=== END PROMPT 14b ===