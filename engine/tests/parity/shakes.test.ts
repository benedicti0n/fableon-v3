import test from "node:test";
import assert from "node:assert/strict";
import { loadShots } from "../../src/core/data/shots.ts";
import type { ShotsDoc } from "../../src/core/data/shots.ts";

const doc: ShotsDoc = {
  version: 1,
  shots: [{ id: 1, a: 0, b: 10, light: "day", stage: "x", cams: [{ f: 0, kind: "zoom", pos: [0, 0, 0], look: [0, 0, 1], fov: 40, push: { from: 0, rate: 0 } }] }],
  shakes: [
    { name: "quake", from: 2, to: 8, gain: 1, rampIn: 1, rampOut: 1 },
    { name: "wind", from: 0, to: 10, gain: 0.5, rampIn: 1, rampOut: 1 },
  ],
};
const S = loadShots(doc, {});

test("named shakes resolve by name and unnamed sums all", () => {
  assert.equal(S.shakeNamedAt("quake", 0), 0);
  assert.ok(S.shakeNamedAt("quake", 5) > 0);
  assert.equal(S.shakeNamedAt("nope", 5), 0);
  assert.ok(S.shakeNamedAt(undefined, 5) > S.shakeNamedAt("quake", 5));
  assert.equal(S.shakeAt(5), S.shakeNamedAt(undefined, 5));
});
