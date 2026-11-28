// Event timeline: Pisa's hammer events must land on the same frames as the reference SFX hammer_times.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildEvents, hammerTimes } from "../../src/core/data/events";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const film = {
  fps: 30, total: 1023,
  beats: read("projects/pisa/05_shots/beats.json"),
  shots: read("projects/pisa/05_shots/shots.json"),
  tracks: read("projects/pisa/06_scene/tracks.json"),
  scene: read("projects/pisa/06_scene/scene.json"),
  cast: read("projects/pisa/07_cast/cast.json"),
  fx: read("projects/pisa/07_cast/fx.json"),
};
const doc = buildEvents(film as never);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

test("hammer strike frames equal the reference SFX times", () => {
  const expected: { shot: number; t: number }[] = [];
  const ground = (shot: number, a: number, b: number, spots: number, skipMod = 0) => {
    for (let i = 0; i < spots; i++) {
      if (skipMod && i % skipMod === 1) continue;
      for (const t of hammerTimes(1.3, hh(i, 4), a / 30, b / 30)) expected.push({ shot, t });
    }
  };
  ground(3, 119, 209, 7, 3);
  ground(4, 209, 270, 4, 3);
  for (const t of hammerTimes(1.3, 0.3, 270 / 30, 287 / 30)) expected.push({ shot: 5, t });
  for (const [shot, a, b] of [[4, 209, 270], [12, 703, 791]]) for (const i of [0, 2]) for (const t of hammerTimes(1.4, hh(i, 7), a / 30, b / 30)) expected.push({ shot, t });
  const hammers = doc.events.filter((e) => e.kind === "hammer");
  assert.ok(hammers.length >= expected.length, `expected at least ${expected.length} hammers, got ${hammers.length}`);
  for (const e of expected) {
    const hit = hammers.some((h) => h.shot === e.shot && Math.abs(h.frame - e.t * 30) < 1e-6);
    assert.ok(hit, `missing hammer shot ${e.shot} frame ${e.t * 30}`);
  }
  for (const h of hammers) assert.ok(typeof h.actor === "number" && h.distance !== undefined && h.onScreen !== undefined);
});

test("timeline contains kicks, flashes, cuts, fx, beats and footfalls", () => {
  const kinds = new Set(doc.events.map((e) => e.kind));
  for (const k of ["kick", "flash", "shake", "xfade", "fx", "beat", "footfall", "expr"]) assert.ok(kinds.has(k), `missing ${k}`);
  assert.ok(doc.events.some((e) => e.kind === "footfall" && (e.count ?? 0) >= 16));
});
