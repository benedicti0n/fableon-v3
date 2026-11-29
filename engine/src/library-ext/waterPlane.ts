// New set piece (F6b.2): a generic canal/lagoon plane using the painted water texture.
import * as THREE from "three";
import { lam, quad, V } from "../core/build";
import { rep, water } from "../core/paint";
import { num, PieceDef } from "../core/library/pieces/types";

export const waterPlane: PieceDef = {
  type: "waterPlane",
  meta: {
    category: "library",
    description: "Generic canal/lagoon water plane with painted ripples and crests",
    params: {
      size: { type: "array", items: "number", default: [160, 40], description: "full width and depth (m)" },
      at: { type: "array", items: "number", default: [0, -70], description: "origin [x,z]" },
      y: { type: "number", default: -0.15, description: "water surface height" },
      tile: { type: "number", default: 10, description: "texture tile in metres" },
    },
    anchors: [{ name: "centre", description: "middle of the water" }],
  },
  build(params) {
    const [sx, sz] = (params.size as [number, number]) ?? [160, 40];
    const at = (params.at as [number, number]) ?? [0, -70], y = num(params.y, -0.15), tile = num(params.tile, 10);
    const mat = lam("waterPlaneMat", () => ({ map: rep(water(), sx / tile, sz / tile), transparent: true, opacity: 0.92 }));
    const root = new THREE.Group(); root.position.set(at[0], y, at[1]);
    ctxAdd(root, sx, sz, tile, mat);
    return { root, anchors: { centre: () => ({ pos: [at[0], y, at[1]], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }) }, params };
  },
};

function ctxAdd(root: THREE.Group, sx: number, sz: number, tile: number, mat: THREE.Material) {
  // A plane with a tiny vertical ripple so the water catches the light without a custom shader.
  const geo = new THREE.PlaneGeometry(sx, sz, Math.max(2, Math.round(sx / 4)), Math.max(2, Math.round(sz / 4)));
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 0.35 + p.getZ(i) * 0.2) * 0.03);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; root.add(mesh);
  void tile;
}
