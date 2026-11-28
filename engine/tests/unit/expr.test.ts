import test from "node:test";
import assert from "node:assert/strict";
import { compileExpr } from "../../src/core/data/expr.ts";

const ctx = { vars: { built: 3.2, lean: 4.6, era: 0 }, beats: { IMPACT: { frame: 680 }, LEAN0: { frame: 370 } }, frame: 400 };
const ev = (s: string) => compileExpr(s)(ctx);

test("arithmetic precedence", () => {
  assert.equal(ev("1+2*3"), 7);
  assert.equal(ev("(1+2)*3"), 9);
  assert.equal(ev("8/4-1"), 1);
  assert.equal(ev("-2+5"), 3);
});
test("variables, frame and beats", () => {
  assert.equal(ev("built+1"), 4.2);
  assert.equal(ev("f"), 400);
  assert.equal(ev("@IMPACT"), 680);
  assert.equal(ev("@IMPACT-3"), 677);
  assert.equal(ev("@LEAN0+2"), 372);
});
test("functions and constants", () => {
  assert.equal(ev("min(2,3)"), 2);
  assert.equal(ev("max(2,3)"), 3);
  assert.equal(ev("clamp(5,0,3)"), 3);
  assert.equal(ev("sin(0)"), 0);
  assert.equal(ev("cos(0)"), 1);
  assert.ok(Math.abs(ev("pi") - Math.PI) < 1e-12);
});
test("comparisons and logic", () => {
  assert.equal(ev("built == 3.2"), 1);
  assert.equal(ev("built != 3.2"), 0);
  assert.equal(ev("built < 4 && lean > 4"), 1);
  assert.equal(ev("built >= 4 || lean <= 4.6"), 1);
  assert.equal(ev("!(built > 4)"), 1);
  assert.equal(ev("era == 0"), 1);
});
test("rejects code-like input", () => {
  assert.throws(() => ev("2 ** 3"));
  assert.throws(() => ev("foo(1)"), /unknown function/);
  assert.throws(() => ev("built;"));
  assert.throws(() => ev("process"));
});
