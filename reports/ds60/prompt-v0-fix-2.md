BEGIN PROMPT
=== FABLION V3 · DS60-v2 V0-fix-2: finish the solver (4 fixes), then F4 → T4 → DS60-v2 without stopping ===

Source: the Claude Code session the user set up for these handoffs. If prompts from two sources conflict,
stop and ask the user.
Context (HEAD 98bb406). The exact inverse works. Claude re-implemented it on B's measured keys and found the
causes of the misses. Apply these four fixes:

K1 Projection refinement (required).
   - After the closed form, run Newton on (d, pitch, yaw) against the REAL projection until |ΔyBase|,
     |ΔyTop|, |ΔxC| ≤ 1e-4. Use a numeric 3×3 Jacobian; it converges in ≤ 10 steps.
   - Claude's check: B14 key 0 is 8.29 m closed-form only (your number) → 8.45 m with refinement (authored
     ≈ 8.5 m). A large xC (B9 −0.84, B14 −0.67) changes the subject's depth after the yaw; the closed form
     ignores that.
K2 Root branch for subjects that don't straddle the camera height.
   - g(d) = atan(a/d) − atan(b/d), with a = y_b + H − h and b = y_b − h. When a and b have the same sign
     (camera entirely below or above the primary: B6 crack, B15 cat on the ledge, aerial keys), g is unimodal
     with its peak at d* = sqrt(a·b), so there are two roots.
   - Store dist/H in each preset as the branch hint; bisect only on the side of d* that contains it.
   - Claude's check: B6 closed form without the branch = 0.01 m (wrong root) → 16.56 m with the branch
     (authored 16.6 m).
K3 Full precision. Store presets at full float precision (no 2-decimal rounding). B3 −3.6 % and B11 +2.5 % in
   Claude's run were rounding artefacts.
K4 Per-preset minimum clearance.
   - minClearance = min(1.5 m, 0.8 × the authored camera's clearance), measured with the same library-derived
     boxes. Never < 0.3 m; never inside a piece.
   - B15 is NOT a cat-height problem: its authored camera is exactly 1.50 m from the cornice (dz 1.4, dy 0.55),
     so a strict 1.5 m rule rejects it at the boundary.
Each fix: unit test + commit.

Then, WITHOUT stopping to ask (stop only for a blocker you cannot fix after 2 honest attempts, and report
what you tried):
F4a Round trip: all 18 B keys + all Pisa keys (measure Pisa with tools/framing/measure.py; explicit
    primaries) within 3 % distance, 1° look and 0.02 NDC. Target 100 %; per-key table in
    reports/phase6d/solver-repro.md.
F4b Relocation: seeded 5–25 m moves of each B shot's primary + staging; framing ≤ 0.05 NDC; HARD checks pass
    or infeasible + suggestion; ≥ 13/15 feasible.
F4c Transfer: B presets on the DS60 Boston scene with Boston primaries (tank ≈ 15 m, newsboy, group) →
    reports/phase6d/presets-on-boston.jpg; HARD checks ≥ 90 % of the feasible shots.
T4  `fablion plan --from-templates <templates.json>`: the director picks {family/preset NAME, primary,
    backdrop or face, side hint, secondaries, choreo, events at word refs}. Never numbers.
    Smoke test: B's own template list → solver-b stills vs B (sheet).
Then DS60-v2 V1…V7 exactly as written (reports/phase6d/prompt-ds60-v2.md or the saved copy), including the
CONTENT AUTHORSHIP rule, the never-override gates, and the NO-GEMINI PROOF + AUTHORSHIP AUDIT.

Rules unchanged: one feature = one commit, pushed; review images ≤ 1 MB; Pisa/plaza golden and oracle-b
untouched; no live LLM calls until DS60-v2 V3.

REPORT: send to the Claude Code session at the end of DS60-v2 (or when blocked)
=== FABLION V3 · REPORT DS60-v2 ===
(use the DS60-v2 report sections; add section 0: K1–K4 + F4a/b/c + T4 results with sheet paths)
=== END REPORT DS60-v2 ===
END PROMPT