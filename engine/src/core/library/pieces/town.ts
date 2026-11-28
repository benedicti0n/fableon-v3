// Town pieces: house rows, scattered houses, cypress rows, scattered trees, hills, the city wall and a long
// gabled building. Extracted from the Pisa piazza with the same call order, so the shared RNG stream matches.
import * as THREE from "three";
import { boxGeo, house, prop, quad, tri, V } from "../../build";
import { brick, roofHD, rep } from "../../paint";
import { lam } from "../../build";
import { duomoTex } from "../textures";
import { frameAt, num, PieceDef } from "./types";

const STYLES = [0, 1, 4, 6];

type Row = {
  along: "x" | "z";
  at: number;
  yaw: number;
  from: number;
  to: number;
  jitter?: number;
  widths?: number[];
  heights?: number[];
  styles?: number[];
  gapProb?: number;
  gapSize?: number;
  skipProb?: number;
};

const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length) % a.length];
const arr = <T,>(v: unknown, d: T[]) => (Array.isArray(v) && v.length ? v as T[] : d);

export const houseRows: PieceDef = {
  type: "houseRows",
  meta: {
    category: "generic",
    description: "Rows of gabled houses along x or z; each row consumes the shared RNG in declared order",
    params: {
      rows: { type: "array", items: "object", description: "rows [{along,at,yaw,from,to,jitter,widths,heights,styles,gapProb,gapSize,skipProb}]" },
      widths: { type: "array", items: "number", default: [8, 10, 12], description: "house widths to pick from" },
      heights: { type: "array", items: "number", default: [9.8, 11.2, 12.6], description: "wall heights to pick from" },
      styles: { type: "array", items: "number", default: STYLES, description: "facade style indices to pick from" },
      depth: { type: "number", default: 10, description: "house depth" },
      gapProb: { type: "number", default: 0.2, description: "chance of a wide gap after a house" },
      gapSize: { type: "number", default: 3, description: "wide gap size" },
      skipProb: { type: "number", default: null, description: "chance a lot is left empty; omit for no skip check" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const rows = (params.rows as Row[]) ?? [];
    const W = arr<number>(params.widths, [8, 10, 12]), H = arr<number>(params.heights, [9.8, 11.2, 12.6]);
    const ST = arr<number>(params.styles, STYLES), depth = num(params.depth, 10);
    const gp = num(params.gapProb, 0.2), gs = num(params.gapSize, 3);
    const sp = typeof params.skipProb === "number" ? params.skipProb : null;
    const r = ctx.rng;
    for (const row of rows) {
      const jitter = num(row.jitter, 6);
      const widths = arr(row.widths, W), heights = arr(row.heights, H), styles = arr(row.styles, ST);
      const gapProb = num(row.gapProb, gp), gapSize = num(row.gapSize, gs);
      const skip = row.skipProb !== undefined ? row.skipProb : sp;
      if (row.along === "x") {
        let x = row.from + r() * jitter;
        while (x < row.to) {
          const w = pick(r, widths), h = pick(r, heights);
          if (skip === null || r() > skip) house(ctx.batch, x + w / 2, row.at, row.yaw, w, depth, h, pick(r, styles));
          x += w + (r() < gapProb ? gapSize : 0.3);
        }
      } else {
        let z = row.from + r() * jitter;
        while (z < row.to) {
          const w = pick(r, widths), h = pick(r, heights);
          if (skip === null || r() > skip) house(ctx.batch, row.at, z + w / 2, row.yaw, w, depth, h, pick(r, styles));
          z += w + (r() < gapProb ? gapSize : 0.3);
        }
      }
    }
    return { root: new THREE.Group(), anchors: {}, params };
  },
};

type Band = { p: number; base: number; span: number; negate?: boolean };

export const scatterHouses: PieceDef = {
  type: "scatterHouses",
  meta: {
    category: "generic",
    description: "Houses scattered in bands beyond the piazza (the town)",
    params: {
      count: { type: "int", default: 70, description: "number of houses" },
      xSpread: { type: "number", default: 700, description: "x range is [-xSpread/2, xSpread/2]" },
      bands: { type: "array", items: "object", description: "z bands [{p,base,span,negate}]" },
      widths: { type: "array", items: "number", default: [8, 10, 12], description: "house widths" },
      heights: { type: "array", items: "number", default: [9.8, 11.2, 12.6, 14], description: "wall heights" },
      yaws: { type: "array", items: "number", default: [0, Math.PI / 2, Math.PI], description: "yaw choices" },
      styles: { type: "array", items: "number", default: STYLES, description: "facade style indices" },
      depth: { type: "number", default: 10, description: "house depth" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const count = num(params.count, 70), spread = num(params.xSpread, 700), depth = num(params.depth, 10);
    const bands = (params.bands as Band[]) ?? [{ p: 0.5, base: 160, span: 260 }, { p: 1, base: 130, span: 240, negate: true }];
    const W = arr<number>(params.widths, [8, 10, 12]), H = arr<number>(params.heights, [9.8, 11.2, 12.6, 14]);
    const Y = arr<number>(params.yaws, [0, Math.PI / 2, Math.PI]), ST = arr<number>(params.styles, STYLES);
    const r = ctx.rng;
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * spread;
      const t = r();
      let z = 0;
      for (const b of bands) { if (t < b.p) { z = b.base + r() * b.span; if (b.negate) z = -z; break; } }
      const yaw = pick(r, Y), w = pick(r, W), h = pick(r, H), si = pick(r, ST);
      house(ctx.batch, x, z, yaw, w, depth, h, si);
    }
    return { root: new THREE.Group(), anchors: {}, params };
  },
};

type TreeRow = {
  along: "x" | "z"; at: number; from: number; to: number; step: number;
  jitter?: [number, number]; height?: [number, number]; yaw?: [number, number]; kinds?: string[];
};

export const treeRows: PieceDef = {
  type: "treeRows",
  meta: {
    category: "generic",
    description: "Rows of cartoon trees along the lawn edges",
    params: {
      rows: { type: "array", items: "object", description: "rows [{along,at,from,to,step,jitter,height,yaw,kinds}]" },
      kinds: { type: "array", items: "string", default: ["tree_cone"], description: "tree model names" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const rows = (params.rows as TreeRow[]) ?? [];
    const K = arr<string>(params.kinds, ["tree_cone"]);
    const r = ctx.rng;
    for (const row of rows) {
      const [jx, jz] = row.jitter ?? [3, 3], [h0, h1] = row.height ?? [9, 13], [y0, y1] = row.yaw ?? [0, 6];
      const kinds = arr(row.kinds, K);
      const kind = kinds.length === 1 ? kinds[0] : null;
      for (let a = row.from; a <= row.to; a += row.step) {
        if (row.along === "x") {
          const x = a + r() * jx, z = row.at + r() * jz, h = h0 + r() * (h1 - h0), yaw = y0 + r() * (y1 - y0);
          prop(ctx.batch, ctx.kit, kind ?? pick(r, kinds), x, 0, z, h, yaw);
        } else {
          const x = row.at + r() * jx, z = a + r() * jz, h = h0 + r() * (h1 - h0), yaw = y0 + r() * (y1 - y0);
          prop(ctx.batch, ctx.kit, kind ?? pick(r, kinds), x, 0, z, h, yaw);
        }
      }
    }
    return { root: new THREE.Group(), anchors: {}, params };
  },
};

export const scatterTrees: PieceDef = {
  type: "scatterTrees",
  meta: {
    category: "generic",
    description: "Trees scattered in bands on both sides of the piazza",
    params: {
      count: { type: "int", default: 26, description: "number of trees" },
      xSpread: { type: "number", default: 600, description: "x range" },
      bands: { type: "array", items: "object", description: "z bands [{p,base,span,negate}]" },
      height: { type: "array", items: "number", default: [9, 14], description: "height range" },
      yaw: { type: "array", items: "number", default: [0, 6], description: "yaw range" },
      kinds: { type: "array", items: "string", default: ["tree_fat", "tree_cone", "tree_cone"], description: "kind choice per index (i % len)" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const count = num(params.count, 26), spread = num(params.xSpread, 600);
    const bands = (params.bands as Band[]) ?? [{ p: 0.5, base: 170, span: 250 }, { p: 1, base: 170, span: 250, negate: true }];
    const [h0, h1] = (params.height as [number, number]) ?? [9, 14], [y0, y1] = (params.yaw as [number, number]) ?? [0, 6];
    const kinds = arr<string>(params.kinds, ["tree_fat", "tree_cone", "tree_cone"]);
    const r = ctx.rng;
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * spread, t = r();
      let z = 0;
      for (const b of bands) { if (t < b.p) { z = b.base + r() * b.span; if (b.negate) z = -z; break; } }
      const h = h0 + r() * (h1 - h0), yaw = y0 + r() * (y1 - y0);
      prop(ctx.batch, ctx.kit, kinds[i % kinds.length], x, 0, z, h, yaw);
    }
    return { root: new THREE.Group(), anchors: {}, params };
  },
};

export const hills: PieceDef = {
  type: "hills",
  meta: {
    category: "generic",
    description: "Distant half-sphere hills and blue mountains",
    params: {
      items: { type: "array", items: "array", description: "list of [x,z,sx,sy,sz,kind]" },
      y: { type: "number", default: -2, description: "base height" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const items = (params.items as [number, number, number, number, number, number][]) ?? [];
    const y = num(params.y, -2);
    const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const mats = [lam("hillA", () => ({ color: "#8fae5a" })), lam("hillB", () => ({ color: "#7f9e52" })), lam("mtn", () => ({ color: "#7d8fb0" }))];
    for (const [x, z, sx, sy, sz, k] of items)
      ctx.batch.add(g, mats[k % mats.length], new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(sx, sy, sz)));
    return { root: new THREE.Group(), anchors: {}, params };
  },
};

export const crenellatedWall: PieceDef = {
  type: "crenellatedWall",
  meta: {
    category: "generic",
    description: "Brick city wall with merlons",
    params: {
      from: { type: "array", items: "number", default: [-320, 0, -94], description: "start [x,y,z]" },
      to: { type: "array", items: "number", default: [220, 11, -90], description: "end [x,y,z]" },
      merlon: { type: "object", description: "{step,width,height,start,end}" },
      texture: { type: "string", default: "brick", description: "brick | stone" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const [x0, y0, z0] = (params.from as [number, number, number]) ?? [-320, 0, -94];
    const [x1, y1, z1] = (params.to as [number, number, number]) ?? [220, 11, -90];
    const m = (params.merlon as { step: number; width: number; height: number; start?: number; end?: number }) ?? { step: 3.2, width: 1.7, height: 1.6, start: x0 + 2, end: x1 - 2 };
    const mat = lam("cityWall", () => ({ map: rep(brick(), 1, 1) }));
    ctx.batch.add(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 4), mat);
    for (let x = m.start ?? x0 + 2; x < (m.end ?? x1 - 2); x += m.step)
      ctx.batch.add(boxGeo(V(x, y1, z0), V(x + m.width, y1 + m.height, z1), 4), mat);
    return { root: new THREE.Group(), anchors: {}, params };
  },
};

type GableParams = { x0: number; x1: number; z0: number; z1: number; h: number; rh: number; alongX?: boolean };

export const longBuilding: PieceDef = {
  type: "longBuilding",
  meta: {
    category: "generic",
    description: "Long marble building with a lead gable roof",
    params: {
      box: { type: "array", items: "number", default: [-200, -40, -62, -48, 11], description: "x0,x1,z0,z1,height" },
      ridge: { type: "number", default: 3.5, description: "ridge rise" },
      alongX: { type: "bool", default: true, description: "ridge along x" },
      tile: { type: "number", default: 8, description: "wall texture tile" },
    },
    anchors: [{ name: "front", description: "the centre of the long front wall" }],
  },
  build(params, ctx) {
    const [x0, x1, z0, z1, h] = (params.box as [number, number, number, number, number]) ?? [-200, -40, -62, -48, 11];
    const rh = num(params.ridge, 3.5), alongX = params.alongX !== false, tile = num(params.tile, 8);
    const duomo = lam("duomo", () => ({ map: duomoTex() }));
    const lead = lam("roofLead", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide }));
    ctx.batch.add(boxGeo(V(x0, 0, z0), V(x1, h, z1), tile), duomo);
    gable(ctx, { x0, x1, z0, z1, h, rh, alongX }, duomo, lead);
    return { root: new THREE.Group(), anchors: { front: () => frameAt([(x0 + x1) / 2, h / 2, z1], [0, 0, 1]) }, params };
  },
};

/** gable roof + end triangles (the exact Pisa helper) */
export const gable = (ctx: { batch: import("../../build").Batch }, p: GableParams, wall: THREE.Material, lead: THREE.Material) => {
  const { x0, x1, z0, z1, h, rh } = p;
  const b = ctx.batch;
  if (p.alongX !== false) {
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
