// Library landmarks: the striped-marble cathedral (nave, aisles, transept, apse, dome, lantern) and the round
// baptistery. Same dimensions and call order as the Pisa piazza so the golden frames stay identical.
import * as THREE from "three";
import { boxGeo, Batch, quad, tri, V } from "../../build";
import { lam } from "../../build";
import { rep, roofHD } from "../../paint";
import { duomoTex, marbleTex } from "../textures";
import { frameAt, type PieceDef } from "./types";

type BoxFn = (x0: number, x1: number, z0: number, z1: number, h: number) => void;

const makeGable = (b: Batch, wall: THREE.Material, lead: THREE.Material) =>
  (x0: number, x1: number, z0: number, z1: number, h: number, rh: number, alongX: boolean) => {
    if (alongX) {
      const zm = (z0 + z1) / 2;
      b.add(quad(V(x0, h, z1 + 0.6), V(x1, h, z1 + 0.6), V(x1, h + rh, zm), V(x0, h + rh, zm), (x1 - x0) / 4, 3), lead);
      b.add(quad(V(x1, h, z0 - 0.6), V(x0, h, z0 - 0.6), V(x0, h + rh, zm), V(x1, h + rh, zm), (x1 - x0) / 4, 3), lead);
      b.add(tri(V(x0, h, z0), V(x0, h, z1), V(x0, h + rh, zm)), wall); b.add(tri(V(x1, h, z1), V(x1, h, z0), V(x1, h + rh, zm)), wall);
    } else {
      const xm = (x0 + x1) / 2;
      b.add(quad(V(x1 + 0.6, h, z1), V(x1 + 0.6, h, z0), V(xm, h + rh, z0), V(xm, h + rh, z1), (z1 - z0) / 4, 3), lead);
      b.add(quad(V(x0 - 0.6, h, z0), V(x0 - 0.6, h, z1), V(xm, h + rh, z1), V(xm, h + rh, z0), (z1 - z0) / 4, 3), lead);
      b.add(tri(V(x1, h, z0), V(x0, h, z0), V(xm, h + rh, z0)), wall); b.add(tri(V(x0, h, z1), V(x1, h, z1), V(xm, h + rh, z1)), wall);
    }
  };

const cathedralAt = (b: Batch, at: [number, number], tileM: number) => {
  const [ax, az] = at;
  const duomo = lam("duomo", () => ({ map: duomoTex() }));
  const lead = lam("roofLead", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide }));
  const marble = lam("marble", () => ({ map: rep(marbleTex(), 1, 1) }));
  const M = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(ax + x, y, az + z);
  const box: BoxFn = (x0, x1, z0, z1, h) => b.add(boxGeo(V(ax + x0, 0, az + z0), V(ax + x1, h, az + z1), tileM), duomo);
  const gable = makeGable(b, duomo, lead);
  box(-128, -52, -9, 9, 24); gable(ax - 128, ax - 52, az - 9, az + 9, 24, 6, true);
  for (const s of [-1, 1]) box(-128, -52, s < 0 ? -17 : 9, s < 0 ? -9 : 17, 14);
  box(-92, -76, -36, 36, 21); gable(ax - 92, ax - 76, az - 36, az + 36, 21, 5.5, false);
  b.add(new THREE.CylinderGeometry(9, 9, 20, 32, 1, false, 0, Math.PI).translate(0, 10, 0), duomo, M(-52, 0, 0));
  b.add(new THREE.SphereGeometry(9, 32, 12, 0, Math.PI, 0, Math.PI / 2), lead, M(-52, 20, 0));
  b.add(new THREE.CylinderGeometry(8.5, 8.5, 5, 32).translate(0, 2.5, 0), duomo, M(-84, 24, 0));
  b.add(new THREE.SphereGeometry(8.6, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), lead, new THREE.Matrix4().compose(V(ax - 84, 29, az), new THREE.Quaternion(), V(1, 1.15, 1)));
  b.add(new THREE.CylinderGeometry(1.2, 1.6, 3, 12).translate(0, 1.5, 0), marble, M(-84, 38.8, 0));
};

export const cathedral: PieceDef = {
  type: "cathedral",
  meta: {
    category: "library",
    description: "Striped-marble cathedral: nave, aisles, transept, apse, dome and lantern",
    params: {
      at: { type: "array", items: "number", default: [0, 0], description: "piece origin [x,z]" },
      tile: { type: "number", default: 8, description: "wall texture tile in metres" },
    },
    anchors: [
      { name: "door", description: "the front door at the south facade (world frame)" },
      { name: "apseTop", description: "the top of the apse cylinder (world frame)" },
    ],
  },
  build(params, ctx) {
    const at = (params.at as [number, number]) ?? [0, 0];
    cathedralAt(ctx.batch, at, typeof params.tile === "number" ? params.tile : 8);
    return {
      root: new THREE.Group(),
      anchors: {
        door: () => frameAt([at[0] - 90, 0, at[1] + 9], [0, 0, 1]),
        apseTop: () => frameAt([at[0] - 52, 20, at[1]], [1, 0, 0]),
      },
      params,
    };
  },
};

export const baptistery: PieceDef = {
  type: "baptistery",
  meta: {
    category: "library",
    description: "Round domed baptistery with a conical lead roof",
    params: {
      at: { type: "array", items: "number", default: [0, 0], description: "piece origin [x,z]" },
      radius: { type: "number", default: 17, description: "drum radius" },
      height: { type: "number", default: 26, description: "drum height" },
      roof: { type: "number", default: 16, description: "cone height" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const at = (params.at as [number, number]) ?? [0, 0], rad = typeof params.radius === "number" ? params.radius : 17;
    const h = typeof params.height === "number" ? params.height : 26, roof = typeof params.roof === "number" ? params.roof : 16;
    const duomo = lam("duomo", () => ({ map: duomoTex() }));
    const lead = lam("roofLead", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide }));
    const M = (y: number) => new THREE.Matrix4().makeTranslation(at[0], y, at[1]);
    ctx.batch.add(new THREE.CylinderGeometry(rad, rad, h, 48, 1).translate(0, h / 2, 0), duomo, M(0));
    ctx.batch.add(new THREE.ConeGeometry(rad * (14 / 17), roof, 48).translate(0, roof / 2, 0), lead, M(h));
    ctx.batch.add(new THREE.SphereGeometry(8, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead, M(h + roof - 6));
    return { root: new THREE.Group(), anchors: {}, params };
  },
};
