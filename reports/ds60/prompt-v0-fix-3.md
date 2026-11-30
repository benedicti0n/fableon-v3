BEGIN PROMPT
=== FABLION V3 · V0-fix-3: one primary resolver for measure AND solve, then finish V0-fix-2 ===

Source: the Claude Code session the user set up for these handoffs. If prompts from two sources conflict,
stop and ask the user.
Context (HEAD c1b7636). The B6 preset is NOT inconsistent.
- The authored B6 camera (height 1.4 m, 16.64 m horizontally from the north wall) sees a crack region of base y 8
  and height 50 from 21.6° to 73.6°: 52.0°.
- The preset's yBase −1.48 / yTop 0.67 at fov 50 also span 52.0°.
- Your 39° means the solver's B6 primary is ~23 m tall: a different box from the one the preset was measured on.
  B14 (group) and B15 (cat) fail for the same reason: Claude's reference table used ESTIMATED heights (crack 50,
  cat 0.3, groups 1.9).
Principle: measure and solve must use the identical primary definition, from one code path.

L1 resolvePrimary(scene, cast, shotId, primaryId, frame) → {base: V3, height, box}, in
   engine/src/core/camera/primary.ts. Pieces/anchors use library-derived boxes; for a named region (the
   north-wall crack), add an explicit anchor box in campanile.ts (crack span y 8 → H−4 on the north face).
   Actors use figureBox × scale at that frame; a group uses the union of its members' boxes.
L2 Port the measurement to TypeScript (tools/framing/measure.mts) so it calls resolvePrimary. Regenerate ALL
   presets (B: 18 keys; Pisa: all keys) at full float precision (K3), with dist/H branch hints (K2) and
   per-preset minClearance (K4).
   - Compare with Claude's reference table only as a sanity check. Report each key's primary height and
     explain any difference larger than 0.05 NDC by the height difference.
L3 K1 (still missing): Newton refinement on (d, pitch, yaw) against the real projection to ≤ 1e-4 NDC.
   Claude's check: B14 closed form 8.29 m → refined ≈ 8.45 m.
L4 Round trip: every B and Pisa key solved through resolvePrimary + its regenerated preset must reproduce the
   authored camera within 3 % distance, 1° look and 0.02 NDC. Target 100 %; per-key table in
   reports/phase6d/solver-repro.md.
Each of L1–L4: unit test + commit.

Then continue WITHOUT stopping to ask: F4b relocation → F4c Boston transfer → T4 plan --from-templates →
DS60-v2 V1…V7, exactly as in reports/ds60/prompt-v0-fix-2.md and the DS60-v2 prompt. Stop only for a blocker
you cannot fix after 2 honest attempts (report what you tried), or a user gate that is not on auto.

REPORT: send to the Claude Code session at the end of DS60-v2 (or when blocked)
=== FABLION V3 · REPORT DS60-v2 ===
(section 0: L1–L4 results + the per-key round-trip table; then the DS60-v2 sections)
=== END REPORT DS60-v2 ===
END PROMPT