// Small piazza dressing: red flagpoles, café tables with umbrellas, gondolas at the lagoon edge and
// the two Piazzetta columns. One data piece keeps the scene/catalog small while filling the empty square.
import * as THREE from "three";
import { lam } from "../core/build";
import { num, PieceDef } from "../core/library/pieces/types";

export const piazzaProps: PieceDef = {
  type: "piazzaProps",
  meta: {
    category: "library",
    description: "Piazza dressing: flagpoles, café tables/umbrellas, gondolas and the Piazzetta columns",
    params: {
      flags: { type: "array", items: "object", default: [], description: "flagpole spots [[x,z], ...]" },
      cafes: { type: "array", items: "object", default: [], description: "café spots [[x,z], ...]" },
      gondolas: { type: "array", items: "object", default: [], description: "gondola spots [[x,z,rotDeg], ...]" },
      columns: { type: "array", items: "object", default: [], description: "column spots [[x,z], ...]" },
    },
    anchors: [],
  },
  build(params) {
    const root = new THREE.Group();
    const pole = lam("propPole", () => ({ color: "#3a2a22" }));
    const red = lam("propFlagRed", () => ({ color: "#b52f2f", side: THREE.DoubleSide }));
    const stone = lam("propIstrian", () => ({ color: "#efe9dc" }));
    const wood = lam("propCafeWood", () => ({ color: "#8a5a3c" }));
    const canvas = lam("propUmbrella", () => ({ color: "#e7d6b4", side: THREE.DoubleSide }));
    const black = lam("propGondola", () => ({ color: "#1f1a1c" }));
    const gold = lam("propGold", () => ({ color: "#d9b24a" }));
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, ry = 0, parent: THREE.Object3D = root) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
    };
    for (const [x, z] of (params.flags as [number, number][]) ?? []) {
      add(new THREE.CylinderGeometry(0.1, 0.14, 8, 8), pole, x, 4, z);
      add(new THREE.PlaneGeometry(2.8, 1.7), red, x + 1.45, 6.9, z, 0.2);
    }
    for (const [x, z] of (params.cafes as [number, number][]) ?? []) {
      add(new THREE.CylinderGeometry(0.65, 0.7, 0.12, 12), wood, x, 0.8, z);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 6), pole, x, 0.4, z);
      for (const [dx, dz] of [[0.5, 0.4], [-0.5, 0.4], [0.5, -0.4], [-0.5, -0.4]]) add(new THREE.BoxGeometry(0.35, 0.45, 0.35), wood, x + dx, 0.22, z + dz, dz > 0 ? 0 : Math.PI);
      add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), pole, x, 1.5, z);
      add(new THREE.ConeGeometry(1.7, 0.55, 8), canvas, x, 2.7, z);
    }
    for (const [x, z, deg = 0] of (params.gondolas as [number, number, number][]) ?? []) {
      const ry = (deg * Math.PI) / 180;
      add(new THREE.BoxGeometry(0.9, 0.45, 4.2), black, x, 0.15, z, ry);
      add(new THREE.BoxGeometry(0.7, 0.5, 0.9), black, x + Math.sin(ry) * 1.9, 0.55, z + Math.cos(ry) * 1.9, ry);
      add(new THREE.BoxGeometry(0.16, 2.4, 0.16), wood, x + Math.sin(ry) * 1.2, 2.0, z + Math.cos(ry) * 1.2, ry);
      add(new THREE.SphereGeometry(0.14, 6, 5), gold, x + Math.sin(ry) * 1.2, 3.25, z + Math.cos(ry) * 1.2);
      add(new THREE.CylinderGeometry(0.12, 0.14, 3.2, 7), pole, x + 2.4, 1.6, z - 0.8);
    }
    for (const [x, z] of (params.columns as [number, number][]) ?? []) {
      add(new THREE.BoxGeometry(2.2, 0.6, 2.2), stone, x, 0.3, z);
      add(new THREE.CylinderGeometry(0.75, 0.9, 11, 14), stone, x, 6.1, z);
      add(new THREE.BoxGeometry(2.0, 0.7, 2.0), stone, x, 11.95, z);
      add(new THREE.SphereGeometry(0.35, 8, 6), gold, x, 12.5, z);
    }
    return { root, anchors: {}, params };
  },
};
