import test from "node:test";
import assert from "node:assert/strict";
import { solveCamera } from "../../src/core/camera/solver.ts";

test("medium human fits about 6 m", () => {
  const r = solveCamera({ template: "medium_character_with_backdrop", target: [0, 1, 8], height: 1.75, azBase: 20 });
  assert.equal(r.feasible, true);
  assert.ok(r.distance > 4 && r.distance < 8, `distance ${r.distance}`);
});
test("close cat is closer than medium human", () => {
  const c = solveCamera({ template: "close_reaction", target: [0, 0.3, 8], height: 0.6, azBase: 20 });
  const m = solveCamera({ template: "medium_character_with_backdrop", target: [0, 1, 8], height: 1.75, azBase: 20 });
  assert.ok(c.distance < m.distance);
});
test("a box enclosing the target makes it infeasible", () => {
  const r = solveCamera({ template: "wide_hero_lowangle", target: [0, 1, 0], height: 1.75, boxes: [{ min: [-50, 0, -50], max: [50, 50, 50] }] });
  assert.equal(r.feasible, false);
  assert.ok(r.suggestion && r.suggestion.length > 5);
});
