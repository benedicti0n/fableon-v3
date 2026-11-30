import test from "node:test";
import assert from "node:assert/strict";
import { solvePreset } from "../../src/core/camera/solver.ts";
import { B_PRESETS } from "../../src/core/camera/presets.ts";
import { projectPoint } from "../../src/core/probe.ts";
import fs from "node:fs";

const film = JSON.parse(fs.readFileSync(new URL("../../../projects/engineering-failure@oracle-b/07_cast/film.json", import.meta.url), "utf8"));
const shot = (id: number) => film.shots.shots.find((s: { id: number }) => s.id === id);
const cam = (id: number, key = 0) => shot(id).cams[key];
const azOf = (id: number, key = 0) => Math.atan2(cam(id, key).pos[2] - cam(id, key).look[2], cam(id, key).pos[0] - cam(id, key).look[0]) * 180 / Math.PI;

const bases: Record<number, [number, number, number]> = {
  1: [0, 0, 0], 2: [0, 0, 0], 3: [6.2, 0, -23.2], 4: [0, 0, 0], 5: [-58, 0, -59.2],
  6: [0, 8, -6], 7: [-14.5, 0, -17.5], 8: [-14.08, 0, -17.92], 9: [-26, 0, -13.9],
  10: [0, 0, 0], 11: [-3.1, 0, -17], 12: [-31.4, 0, -61.2], 13: [0, 0, 0], 14: [-23, 0, -27], 15: [-6.5, 64.2, -6.5],
};

for (const p of B_PRESETS.filter((x) => [1, 2, 7, 10, 13].includes(x.source))) {
  test(`preset ${p.family}/${p.name} round-trips B${p.source}`, () => {
    const c = cam(p.source, p.source === 14 && p.name === "tower_high" ? 1 : p.source === 15 && p.name === "tower_out" ? 1 : 0);
    const base = p.primary === "tower" ? [0, 0, 0] as [number, number, number] : bases[p.source];
    const r = solvePreset({ preset: p, base, azRef: 0, azRel: azOf(p.source, p.source === 14 && p.name === "tower_high" ? 1 : p.source === 15 && p.name === "tower_out" ? 1 : 0) });
    assert.equal(r.feasible, true);
    const authored = Math.hypot(c.pos[0] - base[0], c.pos[2] - base[2]);
    assert.ok(Math.abs(r.distance - authored) / authored < 0.03, `${p.family}/${p.name}: solver ${r.distance.toFixed(2)} authored ${authored.toFixed(2)}`);
    const b = projectPoint([base[0], base[1], base[2]], { pos: r.pos, look: r.look, fov: r.fov }, 1080, 1920);
    const top = projectPoint([base[0], base[1] + p.height, base[2]], { pos: r.pos, look: r.look, fov: r.fov }, 1080, 1920);
    assert.ok(Math.abs(b.y - p.yBase) < 0.02, `yBase ${b.y.toFixed(3)} vs ${p.yBase}`);
    assert.ok(Math.abs(top.y - p.yTop) < 0.02, `yTop ${top.y.toFixed(3)} vs ${p.yTop}`);
  });
}
