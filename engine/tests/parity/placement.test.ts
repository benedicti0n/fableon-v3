// Placement parity: the data staging dispatcher must reproduce the Pisa stage() places/fx at sample frames.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./dom";
import * as THREE from "three";
import * as P from "../../src/videos/pisa/story";
import { stage as pisaStage } from "../../src/videos/pisa/staging";
import { loadStaging } from "../../src/core/data/staging";
import type { CastDoc, FXDoc, StageFn } from "../../src/core/data/staging";
import type { CamInfo } from "../../src/core/cards";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const cast = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/07_cast/cast.json"), "utf8")) as CastDoc;
const fx = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/07_cast/fx.json"), "utf8")) as FXDoc;
const stageFn: StageFn = (id, f, state, cam, pt, fps) => pisaStage(id, f, state as never, cam, pt, fps);
const dataStage = loadStaging(cast, fx, { pisaStage: stageFn });

const samples = [
  30, 0, 69, 95, 119, 160, 208, 209, 240, 269, 287, 290, 295, 300, 314, 340, 370, 380, 390, 396, 400, 402, 430, 440, 450, 457, 460, 480,
  505, 530, 545, 600, 603, 605, 610, 625, 626, 650, 675, 680, 685, 690, 695, 700, 702, 740, 785, 827, 830, 835, 840, 886, 920, 929, 940,
  950, 965, 980, 990, 1022,
];

test("placement parity at 60 sample frames", () => {
  const pt = (lvl: number, x: number, y: number, z: number): [number, number, number] => [x + lvl * 0.1, y + lvl * 10, z];
  let max = 0;
  const bad: string[] = [];
  for (const f of samples) {
    const id = P.shotAt(f).id;
    const tw = P.towerAt(id, f);
    const c = P.camAt(id, f);
    const cam: CamInfo = { pos: new THREE.Vector3(...c.pos), right: new THREE.Vector3(1, 0, 0) };
    const a = pisaStage(id, f, tw, cam, pt);
    const b = dataStage(id, f, tw as unknown as Record<string, number>, cam, pt);
    const norm = (s: typeof a) => JSON.stringify({
      places: s.places.map((p) => ({ key: p.key, x: p.x, y: p.y, z: p.z, scale: p.scale ?? 1, mirror: !!p.mirror, yaw: p.yaw ?? null, roll: p.roll ?? 0, size: p.size ?? null })),
      fx: s.fx.map((p) => ({ key: p.key, x: p.x, y: p.y, z: p.z, w: p.w, h: p.h, cw: p.cw, ch: p.ch, flat: !!p.flat, soft: !!p.soft, rot: p.rot ?? 0 })),
    });
    if (norm(a) !== norm(b)) { max = 1; if (bad.length < 3) bad.push(`frame ${f}`); }
  }
  if (bad.length) console.log(bad.join("\n"));
  assert.ok(max < 1e-6, "placement parity failed");
});
