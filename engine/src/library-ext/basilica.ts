// New set piece (F6b.2): a St Mark's-like basilica: five domes on drums, arched façade with gold mosaic panels.
import * as THREE from "three";
import { lam } from "../core/build";
import { duomoTex } from "../core/library/textures";
import { num, PieceDef } from "../core/library/pieces/types";

const marble = () => lam("basilicaMarble", () => ({ map: duomoTex() }));
const gold = () => lam("basilicaGold", () => ({ color: "#f2c94c" }));
const dark = () => lam("basilicaDark", () => ({ color: "#3a2a22" }));
const lead = () => lam("basilicaLead", () => ({ color: "#a3b0b7" }));

export const basilica: PieceDef = {
  type: "basilica",
  meta: {
    category: "library",
    description: "St Mark's-like basilica: five domes on drums, arched façade with gold mosaic panels",
    params: {
      at: { type: "array", items: "number", default: [0, 0], description: "origin [x,z]" },
      rotate: { type: "number", default: 0, description: "yaw degrees" },
      scale: { type: "number", default: 1, description: "overall scale" },
    },
    anchors: [{ name: "centre", description: "middle of the façade at ground level" }, { name: "domeTop", description: "top of the central dome" }],
  },
  build(params) {
    const at = (params.at as [number, number]) ?? [0, 0], S = num(params.scale, 1);
    const root = new THREE.Group(); root.position.set(at[0], 0, at[1]); root.rotation.y = (num(params.rotate, 0) * Math.PI) / 180; root.scale.setScalar(S);
    const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh); return mesh;
    };
    add(44, 16, 10, 0, 8, 2, marble());
    add(46, 1.2, 12, 0, 16.6, 2, marble());
    add(20, 3, 3, 0, 18, 2, gold());
    // façade arches + mosaics
    for (let i = 0; i < 5; i++) {
      const x = -18 + i * 9;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.25, 8, 18, Math.PI), dark());
      arch.position.set(x, 7, 7.05); root.add(arch);
      const panel = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), gold());
      panel.position.set(x, 12.6, 7.06); root.add(panel);
    }
    // five domes: central + four around
    const domes: [number, number, number][] = [[0, 0, 6], [-14, -6, 5], [14, -6, 5], [-7, -18, 5], [7, -18, 5]];
    for (const [x, z, r] of domes) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 4, 20), marble());
      drum.position.set(x, 18.5, z); drum.castShadow = true; root.add(drum);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead());
      dome.position.set(x, 20.5, z); dome.scale.y = 1.15; dome.castShadow = true; root.add(dome);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.2, 10), marble());
      lantern.position.set(x, 20.5 + r * 1.15, z); root.add(lantern);
    }
    const top = 20.5 + 6 * 1.15 + 2;
    return { root, anchors: { centre: () => ({ pos: [at[0], 0, at[1]], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }), domeTop: () => ({ pos: [at[0], top * S, at[1]], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }) }, params };
  },
};
