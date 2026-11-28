// Placement parity: the data cast/fx documents must reproduce the Pisa stage() places/fx at sample frames.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./dom";
import * as THREE from "three";
import * as P from "../../src/reference/pisa/story";
import { stage as pisaStage } from "../../src/reference/pisa/staging";
import { loadStaging } from "../../src/core/data/staging";
import type { CastDoc } from "../../src/core/data/staging";
import type { FXDoc } from "../../src/core/data/fx";
import type { CamInfo } from "../../src/core/cards";
import type { Beats } from "../../src/core/data/refs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const cast = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/07_cast/cast.json"), "utf8")) as CastDoc;
const fx = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/07_cast/fx.json"), "utf8")) as FXDoc;
const beats = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/05_shots/beats.json"), "utf8")) as Beats;
const dataStage = loadStaging(cast, fx, { beats, levelHeights: P.LEVEL_H, fps: 30, shakeAt: (_n, f) => P.quakeEnv(f) });

const samples = [
  30, 0, 69, 95, 119, 160, 208, 209, 240, 269, 287, 290, 295, 300, 314, 340, 370, 380, 390, 396, 400, 402, 430, 440, 450, 457, 460, 480,
  505, 530, 545, 600, 603, 605, 610, 625, 626, 650, 675, 680, 685, 690, 695, 700, 702, 740, 785, 827, 830, 835, 840, 886, 920, 929, 940,
  950, 965, 980, 990, 1022,
];

test("placement parity at 60 sample frames", () => {
  const pt = (lvl: number, x: number, y: number, z: number): [number, number, number] => [x + lvl * 0.1, y + lvl * 10, z];
  let max = 0;
  const bad: string[] = [];
  const close = (a: number | null, b: number | null) => Math.abs((a ?? 0) - (b ?? 0));
  for (const f of samples) {
    const id = P.shotAt(f).id;
    const tw = P.towerAt(id, f);
    const state: Record<string, number> = { ...tw, era: tw.era === "modern" ? 1 : 0 };
    const c = P.camAt(id, f);
    const cam: CamInfo = { pos: new THREE.Vector3(...c.pos), right: new THREE.Vector3(1, 0, 0), look: new THREE.Vector3(...c.look) };
    const a = pisaStage(id, f, tw, cam, pt);
    const b = dataStage(id, f, state, cam, pt, 30, P.SHOTS[id - 1].light);
    let err = 0;
    if (a.places.length !== b.places.length || a.fx.length !== b.fx.length) err = 1;
    for (let i = 0; i < Math.min(a.places.length, b.places.length); i++) {
      const p = a.places[i], q = b.places[i];
      if (p.key !== q.key) err = 1;
      err = Math.max(err, close(p.x, q.x), close(p.y, q.y), close(p.z, q.z), close(p.scale ?? 1, q.scale ?? 1),
        close(p.roll ?? 0, q.roll ?? 0), close(p.yaw ?? null, q.yaw ?? null), close(p.size?.[0] ?? null, q.size?.[0] ?? null),
        close(p.size?.[1] ?? null, q.size?.[1] ?? null), close(p.size?.[2] ?? null, q.size?.[2] ?? null));
      if (!!p.mirror !== !!q.mirror) err = 1;
    }
    for (let i = 0; i < Math.min(a.fx.length, b.fx.length); i++) {
      const p = a.fx[i], q = b.fx[i];
      if (p.key !== q.key) err = 1;
      err = Math.max(err, close(p.x, q.x), close(p.y, q.y), close(p.z, q.z), close(p.w, q.w), close(p.h, q.h),
        close(p.rot ?? 0, q.rot ?? 0));
      if (p.cw !== q.cw || p.ch !== q.ch || !!p.flat !== !!q.flat || !!p.soft !== !!q.soft) err = 1;
    }
    max = Math.max(max, err);
    if (err > 1e-6 && bad.length < 5) bad.push(`frame ${f} (${err})`);
  }
  console.log(`placement max abs error ${max} over ${samples.length} frames`);
  if (bad.length) console.log(bad.join("\n"));
  assert.ok(max < 1e-6, `placement parity failed (max ${max})`);
});
