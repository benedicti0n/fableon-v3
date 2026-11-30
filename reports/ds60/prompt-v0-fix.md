BEGIN PROMPT
=== FABLION V3 · DS60-v2 V0-fix: measured framing presets + exact inverse solver ===

Source: the Claude Code session the user set up for these handoffs. If prompts from two sources conflict,
stop and ask the user.
Context (HEAD 619cc1e). The first pass is close; the blocker comes from how templates are fit, not from the
geometry:
(1) the primary changes within a template (B2 was measured with the crowd as primary; the shot is about the
    tower);
(2) the template numbers are guessed ranges, not measured (two_shot 0.22–0.34 vs B7 measured 0.45);
(3) the solver uses range midpoints + lookFrac heuristics instead of an exact inverse;
(4) a 12 % world-distance tolerance is the wrong metric across stagings. Measure the error in FRAME space.
Rules unchanged from DS60-v2: one feature = one commit, pushed; no live LLM calls in this step; Pisa/plaza
golden and oracle-b untouched; review images ≤ 1 MB under reports/phase6d/.

F1 MEASURE (tools/framing/measure.py; commit "feat: measure normalized framing from authored shots").
- For every camera key of B (tools/oracle/venice_oracle.py) and Pisa (projects/pisa/05_shots/shots.json),
  with an explicit PRIMARY per shot (base point + height from figureBox/piece boxes), write
  docs/exemplars/framing-presets.json. Fields per key:
  - camH: camera height above the primary base;
  - fov;
  - yBase, yTop: NDC y of the primary's base and top (9:16, vertical fov);
  - xC: NDC x of the primary centre;
  - azRel: camera azimuth around the primary, relative to primary→backdrop (or to a named face normal, e.g.
    the north wall);
  - foreground offsets of secondary actors (forward m, lateral m);
  - move (push rate / second key as a relative preset).
- Primary rules: the primary is what the shot is ABOUT (tower in B1/B2/B10/B13; cat in B3/B11/B15 key 0;
  group in B5/B12/B14 key 0; the pair in B7; the official in B8; the officer in B9 key 0 and the cat in key 1;
  the crack region (base y 8, height 50, north face) in B6; the tower in the aerial keys). Secondary actors are
  stored as foreground offsets, never as the primary.
- Use projection with three.js conventions: camera.lookAt, vertical fov, aspect 9/16,
  NDC = (x_c / −z_c) / (tan(fov/2)·aspect), (y_c / −z_c) / tan(fov/2).
- Reference values Claude measured for B (your tool must agree within 0.02 NDC):
    shot/key primary  dist   camH  fov  yBase  yTop   xC
    1/0  tower(97)   151.0  1.50  60  −0.18  0.88  0.04
    2/0  tower(97)    93.7  1.60  60  −0.56  0.95  0.00
    3/0  cat(0.3)      2.9  0.32  30  −0.31  0.09 −0.34
    4/0  tower(97)   338.1  150   40  −0.06  0.67  0.31
    5/0  group(1.75)   8.1  0.80  60  −0.63 −0.23  0.14
    6/0  crack(50)    16.6  −6.6* 50  −1.48  0.67  0.02   (*camera below the crack base)
    7/0  pair(1.9)     5.5  1.30  42  −0.61  0.28  0.00
    8/0  official(1.9) 4.9  1.50  40  −1.01  0.07  0.00
    9/0  officer(1.9)  4.1  1.50  50  −1.00  0.04 −0.84
    9/1  cat(0.3)      4.2  0.40  36  −0.18  0.04  0.00
    10/0 tower(97)    76.0  1.40  60  −0.94  0.77  0.03
    11/0 cat(0.3)      1.8  0.12  66  −0.91 −0.60  0.02
    12/0 group(1.9)    7.2  1.25  45  −0.48  0.15 −0.07
    13/0 tower(97)    78.7  1.20  60  −0.60  1.10  0.00   (spire cut on purpose)
    14/0 group(1.9)    8.5  0.90  60  −1.09 −0.60 −0.67
    14/1 tower(97)   103.3  42.0  55  −1.01  0.80  0.00
    15/0 cat(0.3)      2.7  0.55  36  −0.34  0.00  0.00
    15/1 tower(97)   258.1  110   45  −0.34  0.53  0.00
  (The cat height 0.3 m is Claude's estimate; use the real figureBox and expect small differences.)

F2 PRESETS (engine/src/core/camera/templates.ts rewritten from framing-presets.json; commit).
- A template = a family of NAMED presets measured from the source shots. Examples:
  - hero_low_wide/full: B1;
  - hero_low_wide/towering: B10;
  - hero_low_wide/towering_cut: B13;
  - wide_with_crowd_foreground/collapse: B2, with foreground offsets;
  - two_shot/medium: B7.
- Each preset keeps its source shot id and a one-line description for the director. No invented ranges.
  Pisa adds presets in the same families or new families.
- Update docs/exemplars/shot-templates.md (generated from the json).

F3 EXACT INVERSE SOLVER (engine/src/core/camera/solver.ts; DOM-free, deterministic; commit).
Given the primary base B (y_b), height H, preset {camH, fov, yBase, yTop, xC, azRel}, and an azimuth
reference (backdrop direction or face normal):
- t = tan(fov/2); camera height h = y_b + camH.
- Δ = atan(yTop·t) − atan(yBase·t).
- g(d) = atan((y_b+H−h)/d) − atan((y_b−h)/d) is strictly decreasing for d > 0: solve g(d) = Δ by bisection on
  d ∈ [0.05, 5000].
- pitch θ = atan((y_b−h)/d) − atan(yBase·t).
- yaw offset ψ = −atan(xC·t·9/16).
- Camera pos = B_xz + d·(cos az, sin az) at height h, with az = azRef + azRel.
- look = pos + unit(yawed by ψ, pitched by θ) · d.
- Then 2–3 Newton refinements using the real projection, so |ΔyBase|, |ΔyTop|, |ΔxC| ≤ 0.01.
Constraints after solving:
- clearance ≥ 1.5 m, not inside any piece (library-derived boxes);
- occlusion raycasts to the primary's figureBox corners + head;
- backdrop ≥ 30 % visible.
- On failure, search azRel ± 10° steps up to ±60°, then camH within the family's measured range. Prefer the
  smallest change.
- Infeasible → {reason, suggestion}, e.g. "move the group 6 m east; the arcade blocks every azimuth".
Staging (core/staging/place.ts): place secondaries from the preset's foreground offsets relative to the solved
camera axis (forward m, lateral m), then re-check occlusion of the primary.

F4 TESTS (engine/tests/unit/solver-repro.test.ts; sheets).
(a) Round trip: every B and Pisa key solved from its OWN preset reproduces the authored camera within 3 % of
    distance and 1° of look direction, and framing within 0.02 NDC. Target 100 %; investigate any miss.
(b) Relocation: move each B shot's primary + staging by a seeded 5–25 m inside the open square and re-solve.
    Framing error ≤ 0.05 NDC, all HARD checks pass (or infeasible + a useful suggestion). ≥ 13/15 feasible.
(c) Transfer: apply B's presets to the DS60 Boston scene with Boston primaries (tank ≈ 15 m, the newsboy, a
    group). Render a stills sheet → reports/phase6d/presets-on-boston.jpg. HARD checks pass on ≥ 90 % of
    feasible shots.
Sheets: reports/phase6d/b-vs-solver.jpg and pisa-vs-solver.jpg (authored | solved), plus a per-key error table
in reports/phase6d/solver-repro.md.

Then continue DS60-v2 at V0 T4 (`fablion plan --from-templates`, where the director picks template + preset
NAME + primary + backdrop + side; never numbers), then V1…V7 as written.

REPORT: send to the Claude Code session when F1–F4 are done (or blocked), then continue DS60-v2 only if
(a) is 100 % and (b) ≥ 13/15.
=== FABLION V3 · REPORT V0-fix ===
1. F1 table vs Claude's reference (max NDC difference per key)
2. F2 preset list (family/name → source shot)
3. F4 (a)/(b)/(c) results + sheet paths; infeasible cases + suggestions
4. Commits + pushed HEAD SHA
=== END REPORT V0-fix ===
END PROMPT