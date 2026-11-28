// Numeric parity: the JSON shots/camera runtime must equal the hand-written Pisa story for every frame.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as P from "../../src/reference/pisa/story";
import { loadShots } from "../../src/core/data/shots";
import type { ShotsDoc } from "../../src/core/data/shots";
import type { Beats } from "../../src/core/data/refs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const beats = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/05_shots/beats.json"), "utf8")) as Beats;
const doc = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/05_shots/shots.json"), "utf8")) as ShotsDoc;
const R = loadShots(doc, beats);

test("camera, kicks, lens and layers parity (1023 frames x 15 shots)", () => {
  let maxPos = 0, maxLook = 0, maxFov = 0, maxRoll = 0, maxKick = 0, maxInf = 0, maxFocus = 0, maxLayer = 0;
  const bad: string[] = [];
  for (let id = 1; id <= 15; id++) {
    for (let f = 0; f < 1023; f++) {
      const a = P.camAt(id, f), b = R.camAt(id, f);
      const pos = Math.max(...a.pos.map((v, i) => Math.abs(v - b.pos[i])));
      const look = Math.max(...a.look.map((v, i) => Math.abs(v - b.look[i])));
      const fov = Math.abs(a.fov - b.fov), roll = Math.abs(a.roll - b.roll);
      maxPos = Math.max(maxPos, pos); maxLook = Math.max(maxLook, look); maxFov = Math.max(maxFov, fov); maxRoll = Math.max(maxRoll, roll);
      if (Math.max(pos, look, fov, roll) > 1e-9 && bad.length < 5) bad.push(`cam id=${id} f=${f} ${Math.max(pos, look, fov, roll)}`);
      const kick = Math.abs(P.kickAt(f) - R.kickAt(f));
      maxKick = Math.max(maxKick, kick);
      if (kick > 1e-9 && bad.length < 5) bad.push(`kick f=${f} ${kick}`);
      const inf = Math.abs(P.dofAt(f).cInf - R.dofAt(f).cInf);
      maxInf = Math.max(maxInf, inf);
      if (inf > 1e-9 && bad.length < 5) bad.push(`dof cInf f=${f} ${inf}`);
      const fa = P.focusAt(id, f), fb = R.focusAt(id, f);
      const focus = Math.max(...fa.map((v, i) => Math.abs(v - fb[i])));
      maxFocus = Math.max(maxFocus, focus);
      if (focus > 1e-9 && bad.length < 5) bad.push(`focus id=${id} f=${f} ${focus}`);
    }
  }
  for (let f = 0; f < 1023; f++) {
    const a = JSON.stringify(P.layersAt(f)), b = JSON.stringify(R.layersAt(f));
    if (a !== b) { maxLayer = 1; if (bad.length < 5) bad.push(`layers f=${f} ${a} != ${b}`); }
  }
  console.log(`camera max: pos ${maxPos} look ${maxLook} fov ${maxFov} roll ${maxRoll}`);
  console.log(`kicks ${maxKick} cInf ${maxInf} focus ${maxFocus} layers ${maxLayer}`);
  if (bad.length) console.log(bad.join("\n"));
  assert.ok(Math.max(maxPos, maxLook, maxFov, maxRoll, maxKick, maxInf, maxFocus, maxLayer) < 1e-6, "parity failed");
});
