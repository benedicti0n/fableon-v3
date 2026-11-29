import test from "node:test";
import assert from "node:assert/strict";
import { frameShot, parseFrameTarget } from "../../src/core/camera.ts";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("frame key equals the equivalent explicit camera", () => {
  const target: [number, number, number] = [2, 10, 7];
  const az = (31 * Math.PI) / 180, el = (19 * Math.PI) / 180, dist = 42;
  const f = frameShot(target, dist, 31, 19, undefined, 48, [0.5, -1, 0.25], 2);
  const explicit = {
    pos: [target[0] + Math.cos(el) * Math.cos(az) * dist, target[1] + Math.sin(el) * dist, target[2] + Math.cos(el) * Math.sin(az) * dist] as [number, number, number],
    look: [target[0] + 0.5, target[1] - 1, target[2] + 0.25] as [number, number, number],
    fov: 48, roll: 2,
  };
  close(f.pos[0], explicit.pos[0]); close(f.pos[1], explicit.pos[1]); close(f.pos[2], explicit.pos[2]);
  close(f.look[0], explicit.look[0]); close(f.look[1], explicit.look[1]); close(f.look[2], explicit.look[2]);
  assert.equal(f.fov, explicit.fov); assert.equal(f.roll, explicit.roll);
});

test("height places the camera at an absolute Y", () => {
  const f = frameShot([0, 0, 0], 20, 90, undefined, 12, 40);
  close(f.pos[0], 0); close(f.pos[1], 12); close(f.pos[2], 20);
});

test("follow recomputes the look point as the anchor moves", () => {
  const a = frameShot([0, 10, 0], 40, 30, 20, undefined, 50);
  const b = frameShot([0, 4, 0], 40, 30, 20, undefined, 50);
  assert.notDeepEqual(a.look, b.look);
  close(b.look[1], 4);
  close(a.pos[1] - b.pos[1], 6);
});

test("parses piece.anchor(args)", () => {
  assert.deepEqual(parseFrameTarget("campanile.top(1, 2.5)"), { piece: "campanile", anchor: "top", args: [1, 2.5] });
  assert.deepEqual(parseFrameTarget("tower.base"), { piece: "tower", anchor: "base", args: [] });
  assert.equal(parseFrameTarget("bad target"), null);
});
