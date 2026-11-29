// New set piece (F6b.2): a long Venetian arcade block (Procuratie): ground-floor arches, two storeys, cornice.
import * as THREE from "three";
import { lam } from "../core/build";
import { ctex, rep } from "../core/paint";
import { num, PieceDef } from "../core/library/pieces/types";

const plaster = () => ctex("arcadePlaster", 256, 256, (g, r) => {
  g.fillStyle = "#d8c4a6"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(255,250,235,${0.03 + r() * 0.06})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 18, 1 + r() * 6); }
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(90,70,50,${0.03 + r() * 0.05})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 14, 1 + r() * 4); }
});
const stone = () => lam("arcadeStone", () => ({ color: "#efe9dc" }));
const wall = () => lam("arcadeWall", () => ({ map: rep(plaster(), 2, 2) }));
const dark = () => lam("arcadeDark", () => ({ color: "#3a2a22" }));
const roof = () => lam("arcadeRoof", () => ({ color: "#8a5a44" }));

export const arcadeRow: PieceDef = {
  type: "arcadeRow",
  meta: {
    category: "library",
    description: "Long Venetian arcade block: ground-floor arches, two storeys, stone cornice",
    params: {
      length: { type: "number", default: 36, description: "length along X (m)" },
      depth: { type: "number", default: 8, description: "depth along Z (m)" },
      storeys: { type: "int", default: 2, description: "upper storeys above the arcade" },
      arches: { type: "int", default: 7, description: "ground-floor arches" },
      at: { type: "array", items: "number", default: [0, 0], description: "origin [x,z]" },
      rotate: { type: "number", default: 0, description: "yaw degrees" },
    },
    anchors: [{ name: "centre", description: "middle of the block at ground level" }],
  },
  build(params) {
    const L = num(params.length, 36), D = num(params.depth, 8), S = Math.max(1, num(params.storeys, 2));
    const N = Math.max(3, num(params.arches, 7)), at = (params.at as [number, number]) ?? [0, 0];
    const root = new THREE.Group(); root.position.set(at[0], 0, at[1]); root.rotation.y = (num(params.rotate, 0) * Math.PI) / 180;
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); return mesh;
    };
    const H = 4 + S * 3.6;
    add(L, H, D, 0, H / 2, 0, wall());
    add(L + 1.2, 0.5, D + 1.2, 0, H + 0.25, 0, stone());
    add(L + 0.8, 0.35, D + 0.8, 0, 4.1, 0, stone());
    add(L + 1.4, 0.8, D + 1.4, 0, H + 0.9, 0, roof());
    const step = L / N;
    for (let i = 0; i <= N; i++) {
      const x = -L / 2 + i * step;
      add(0.7, 4, 0.7, x, 2, D / 2 + 0.1, stone());
      add(0.7, 4, 0.7, x, 2, -D / 2 - 0.1, stone());
    }
    for (let i = 0; i < N; i++) {
      const x = -L / 2 + (i + 0.5) * step;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(step * 0.34, 0.18, 8, 16, Math.PI), dark());
      arch.position.set(x, 4, D / 2 + 0.12); arch.rotation.z = 0; root.add(arch);
      const arch2 = arch.clone(); arch2.position.z = -D / 2 - 0.12; arch2.rotation.y = Math.PI; root.add(arch2);
    }
    for (let s = 0; s < S; s++) {
      const y = 5.8 + s * 3.4;
      for (let i = 0; i < N; i++) {
        const x = -L / 2 + (i + 0.5) * step;
        add(Math.min(1.6, step * 0.34), 1.8, 0.2, x, y + 0.6, D / 2 + 0.02, dark());
        add(Math.min(1.6, step * 0.34), 1.8, 0.2, x, y + 0.6, -D / 2 - 0.02, dark());
      }
    }
    add(0.8, 1.6, 0.8, 0, H + 1.6, 0, stone());
    return { root, anchors: { centre: () => ({ pos: [at[0], 0, at[1]], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }) }, params };
  },
};
