// New set piece (F6b.2): a pale stone paved piazza, banded slabs with staggered joints.
import * as THREE from "three";
import { lam, quad, V } from "../core/build";
import { ctex, rep } from "../core/paint";
import { frameAt, num, PieceDef } from "../core/library/pieces/types";

const paveTex = () => ctex("pavedSquareTex", 1024, 1024, (g, r) => {
  g.fillStyle = "#cfc4ae"; g.fillRect(0, 0, 1024, 1024);
  const rows = 8, h = 1024 / rows;
  for (let row = 0; row < rows; row++) {
    const y = row * h, off = row % 2 ? 128 : 0;
    const cols = row % 3 === 0 ? 4 : 6, w = 1024 / cols;
    for (let c = -1; c < cols + 1; c++) {
      const x = c * w + off;
      const v = 0.9 + r() * 0.14;
      g.fillStyle = `rgb(${Math.round(205 * v)},${Math.round(194 * v)},${Math.round(172 * v)})`;
      g.fillRect(x + 3, y + 3, w - 6, h - 6);
      g.strokeStyle = "#8f8575"; g.lineWidth = 4; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
      for (let i = 0; i < 9; i++) {
        g.fillStyle = `rgba(90,80,66,${0.04 + r() * 0.07})`;
        g.fillRect(x + 10 + r() * (w - 30), y + 10 + r() * (h - 30), 3 + r() * 16, 2 + r() * 7);
      }
    }
  }
});

/** Piazza San Marco paving: dark trachyte slabs framed by white Istrian stone bands, 24 x 24 m tile. */
const sanMarcoTex = () => ctex("pavedSanMarcoTex", 1024, 1024, (g, r) => {
  const band = 26; // 0.6 m at 42.7 px/m
  g.fillStyle = "#7f7d7a"; g.fillRect(0, 0, 1024, 1024);
  // large 12 x 24 m rectangles: a white frame every half tile
  for (let x = 0; x < 1024; x += 512) for (let y = 0; y < 1024; y += 1024) {
    g.fillStyle = "#efe9dc"; g.fillRect(x, y, 1024, band); g.fillRect(x, y, band, 1024);
  }
  // trachyte slabs with value noise, staggered joints
  for (let row = 0; row < 16; row++) {
    const y = row * 64 + band, off = row % 2 ? 64 : 0;
    for (let c = -1; c < 9; c++) {
      const x = c * 128 + off;
      const v = 0.82 + r() * 0.3;
      g.fillStyle = `rgb(${Math.round(122 * v)},${Math.round(120 * v)},${Math.round(116 * v)})`;
      g.fillRect(x + 2, y + 2, 124, 60);
      g.strokeStyle = "rgba(55,52,50,.55)"; g.lineWidth = 2; g.strokeRect(x + 2, y + 2, 124, 60);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = `rgba(255,250,238,${0.02 + r() * 0.045})`;
        g.fillRect(x + 6 + r() * 110, y + 6 + r() * 48, 2 + r() * 10, 1 + r() * 3);
      }
    }
  }
});

export const pavedSquare: PieceDef = {
  type: "pavedSquare",
  meta: {
    category: "library",
    description: "Pale stone paved piazza: banded slabs with staggered joints",
    params: {
      size: { type: "array", items: "number", default: [90, 90], description: "full width and depth (m)" },
      y: { type: "number", default: 0.02, description: "slab surface height" },
      tile: { type: "number", default: 12, description: "texture tile in metres" },
      style: { type: "string", default: "slabs", description: "slabs | sanmarco (dark trachyte + white Istrian bands)" },
    },
    anchors: [{ name: "centre", description: "middle of the paving" }],
  },
  build(params, ctx) {
    const [sx, sz] = (params.size as [number, number]) ?? [90, 90];
    const y = num(params.y, 0.02), tile = num(params.tile, 12), style = String(params.style ?? "slabs");
    const mat = style === "sanmarco"
      ? lam("pavedSanMarcoMat", () => ({ map: rep(sanMarcoTex(), sx / tile, sz / tile) }))
      : lam("pavedSquareMat", () => ({ map: rep(paveTex(), sx / tile, sz / tile) }));
    Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    ctx.batch.add(quad(V(-sx / 2, y, sz / 2), V(sx / 2, y, sz / 2), V(sx / 2, y, -sz / 2), V(-sx / 2, y, -sz / 2), sx / tile, sz / tile), mat);
    const root = new THREE.Group();
    return { root, anchors: { centre: () => frameAt([0, y, 0]) }, params };
  },
};
