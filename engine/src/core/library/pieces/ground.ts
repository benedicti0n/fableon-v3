// Ground pieces: the lawn, paved strips (cobbles float over the lawn with a depth offset) and the ring decals
// under the tower (dirt for the medieval site, marble pavement for the modern piazza).
import * as THREE from "three";
import { boxGeo, quad, V } from "../../build";
import { lam } from "../../build";
import { grassHD, cobbleHD, rep } from "../../paint";
import { dirtTex, marbleTex, ringUp } from "../textures";
import { num, PieceDef } from "./types";

const plane = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) =>
  quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), u, v);

const grassMat = () => lam("grassHD", () => ({ map: grassHD() }));
const cobbleMat = () => {
  const m = lam("cobbleHD", () => ({ map: cobbleHD() }));
  // cobbles float 3 cm over the lawn with a depth offset: at 0.6 m lens height 1.2 cm z-fought into grass
  Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  return m;
};

export const groundPlane: PieceDef = {
  type: "groundPlane",
  meta: {
    category: "generic",
    description: "Flat painted lawn covering the world",
    params: {
      size: { type: "array", items: "number", default: [900, 900], description: "half extents [x, z] in metres" },
      y: { type: "number", default: 0, description: "ground height" },
      tile: { type: "number", default: 450, description: "texture repeat in metres" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const [sx, sz] = (params.size as [number, number]) ?? [900, 900];
    const y = num(params.y, 0), tile = num(params.tile, 450);
    const root = new THREE.Group();
    ctx.batch.add(plane(-sx, sx, -sz, sz, tile, tile, y), grassMat());
    return { root, anchors: {}, params };
  },
};

export const pathStrip: PieceDef = {
  type: "pathStrip",
  meta: {
    category: "generic",
    description: "Paved strips laid over the lawn; the cobble material carries a polygon offset and a layer height",
    params: {
      strips: { type: "array", items: "object", description: "list of {x0,x1,z0,z1,y,u,v}" },
      texture: { type: "string", default: "cobble", description: "cobble | pave" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const strips = (params.strips as { x0: number; x1: number; z0: number; z1: number; y?: number; u?: number; v?: number }[]) ?? [];
    const tex = (params.texture as string) ?? "cobble";
    const mat = tex === "pave" ? lam("paveStrip", () => ({ map: rep(marbleTex(), 0.5, 0.5) })) : cobbleMat();
    if (tex === "pave") Object.assign(mat, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    for (const s of strips) {
      const y = num(s.y, 0.03), u = num(s.u, (s.x1 - s.x0) / 4), v = num(s.v, (s.z1 - s.z0) / 4);
      ctx.batch.add(plane(s.x0, s.x1, s.z0, s.z1, u, v, y), mat);
    }
    const root = new THREE.Group();
    return { root, anchors: {}, params };
  },
};

export const ringDecal: PieceDef = {
  type: "ringDecal",
  meta: {
    category: "generic",
    description: "Annular ground decal (site dirt or modern pavement) at a layer height",
    params: {
      inner: { type: "number", default: 7.3, description: "inner radius" },
      outer: { type: "number", default: 17, description: "outer radius" },
      y: { type: "number", default: 0.014, description: "layer height" },
      texture: { type: "string", default: "dirt", description: "dirt | pave" },
      segments: { type: "int", default: 72, description: "ring segments" },
      repeat: { type: "array", items: "number", default: [4, 4], description: "texture repeat [u, v]" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const inner = num(params.inner, 7.3), outer = num(params.outer, 17), y = num(params.y, 0.014), seg = num(params.segments, 72);
    const [ru, rv] = (params.repeat as [number, number]) ?? [4, 4];
    const tex = (params.texture as string) ?? "dirt";
    const mat = tex === "pave"
      ? lam("pave", () => ({ map: rep(marbleTex(), 0.5, 0.5) }))
      : lam("dirt", () => ({ map: rep(dirtTex(), ru, rv) }));
    ctx.batch.add(ringUp(inner, outer, y, seg), mat);
    const root = new THREE.Group();
    return { root, anchors: {}, params };
  },
};

export const siteBlocks: PieceDef = {
  type: "siteBlocks",
  meta: {
    category: "generic",
    description: "Stacks of marble blocks on the construction site",
    params: {
      blocks: { type: "array", items: "object", description: "list of {x,z,n} block stacks" },
      size: { type: "array", items: "number", default: [1.05, 0.55, 0.8], description: "one block [w,h,d]" },
      y: { type: "number", default: 0, description: "base height" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const groups = (params.blocks as { x: number; z: number; n: number }[]) ?? [];
    const [bw, bh, bd] = (params.size as [number, number, number]) ?? [1.05, 0.55, 0.8];
    const y = num(params.y, 0);
    const mat = lam("blocks", () => ({ map: rep(marbleTex(), 0.25, 0.25) }));
    for (const { x, z, n } of groups) {
      for (let k = 0; k < n; k++) {
        const bx = x + (k % 3) * 1.15, bz = z + Math.floor(k / 3) * 0.9, by = k >= 3 && n > 4 ? 0.55 : 0;
        ctx.batch.add(boxGeo(V(bx, y + by, bz), V(bx + bw, y + by + bh, bz + bd)), mat);
      }
    }
    const root = new THREE.Group();
    return { root, anchors: {}, params };
  },
};

export const weeds: PieceDef = {
  type: "weeds",
  meta: {
    category: "generic",
    description: "Bushes round the abandoned stump, scaled by the weeds track",
    params: {
      spots: { type: "array", items: "object", description: "list of {a,d,h} polar spots" },
      kind: { type: "string", default: "plant_bush", description: "Kenney plant name" },
    },
    anchors: [],
  },
  build(params, ctx) {
    const spots = (params.spots as { a: number; d: number; h: number }[]) ?? [];
    const kind = (params.kind as string) ?? "plant_bush";
    const root = new THREE.Group();
    const items: THREE.Object3D[] = [];
    for (const { a, d, h } of spots) {
      const o = ctx.kit[kind] ? clonePlant(ctx, kind, h) : null;
      if (!o) continue;
      o.position.set(d * Math.cos(a), 0, d * Math.sin(a)); o.visible = false; root.add(o);
      items.push(o);
    }
    root.userData.weeds = items;
    return { root, anchors: {}, params };
  },
  pose(piece, state) {
    const w = state.weeds ?? 0;
    for (const o of (piece.root.userData.weeds as THREE.Object3D[]) ?? []) {
      o.visible = w > 0.02;
      o.scale.setScalar(Math.max(0.001, w));
    }
  },
};

// kitClone lives in build.ts but imports climb a cycle; a tiny local copy keeps the piece self-contained.
import { kitClone } from "../../build";
const clonePlant = (ctx: { kit: Record<string, THREE.Object3D> }, name: string, h: number) => kitClone(ctx.kit, name, h);
