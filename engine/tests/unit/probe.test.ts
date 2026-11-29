import test from "node:test";
import assert from "node:assert/strict";
import { projectPoint, probeFilm } from "../../src/core/probe.ts";

const close = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("projects a point straight ahead to the centre", () => {
  const p = projectPoint([0, 5, 0], { pos: [0, 5, 30], look: [0, 5, 0], fov: 40 }, 1080, 1920);
  close(p.x, 0); close(p.y, 0); close(p.z, 30);
});

test("projects a right-hand point to positive x", () => {
  const p = projectPoint([10, 5, 0], { pos: [0, 5, 30], look: [0, 5, 0], fov: 40 }, 1080, 1920);
  assert.ok(p.x > 0);
});

const film = (camPos: [number, number, number], extra: unknown[] = []) => ({
  width: 1080, height: 1920,
  clock: { fps: 30, total: 20 },
  beats: { A: { frame: 0 } },
  shots: { version: 1, shots: [{ id: 1, a: 0, b: 10, light: "day", stage: "s", subjects: ["tower.top"],
    cams: [{ f: 0, kind: "zoom", pos: camPos, look: [0, 5, 0], fov: 40, push: { from: 0, rate: 0 } }] }] },
  tracks: { version: 1, fps: 30, tracks: {} },
  scene: { version: 1, pieces: [{ id: "tower", type: "leaningTower" }, ...extra] },
  cast: { version: 1, shots: {} },
  fx: { version: 1, events: [] },
});

test("Pisa-like framing passes", () => {
  const r = probeFilm(film([0, 28, 200]) as never);
  assert.deepEqual(r.issues, []);
  assert.equal(r.frames.length, 3);
});

test("camera inside a solid piece is caught", () => {
  const r = probeFilm(film([0, 10, 0]) as never);
  assert.ok(r.issues.some((i) => i.kind === "camera-inside"));
});

test("a near-lens piece is caught unless foreground", () => {
  const r = probeFilm(film([0, 28, 30], [{ id: "near", type: "campanile", position: [0, 0, 28] }]) as never);
  assert.ok(r.issues.some((i) => i.kind === "near-lens"));
});
