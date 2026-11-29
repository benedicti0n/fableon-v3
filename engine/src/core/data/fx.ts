// Effects as data: events name a toon fx library id, a frame range, a progress curve, and a placement
// (world point, tower anchor, or camera-locked screen point). The stage appends the resulting cards.
import type { CamInfo, FxPlace, Stage } from "../cards";
import type { FrameRef } from "./refs";
import { resolveRef } from "./refs";
import type { Beats } from "./refs";
import { compileExpr } from "./expr";
import type { V3 } from "../camera";
import { getFx } from "../library/fx";
import type { AnchorFrame, AnchorRef } from "../library/crowds";

export type ProgressDoc = {
  kind: "const" | "linear" | "loop" | "pop" | "rewind";
  value?: number;
  from?: FrameRef;
  to?: FrameRef;
  a?: number;
  b?: number;
  period?: number;
  quantize?: number;
  rewindFrom?: FrameRef;
  reverseScale?: number;
  forwardSpan?: number;
};

export type FXEventDoc = {
  type: string;
  shot?: number | number[];
  from?: FrameRef;
  to?: FrameRef;
  progress?: ProgressDoc | number;
  key?: string;
  at?: V3;
  anchor?: AnchorRef;
  screen?: { dist: number; right?: number; up?: number };
  size?: [number, number];
  pop?: boolean;
  flat?: boolean;
  soft?: boolean;
  rot?: number;
  when?: string;
  minProgress?: number;
  /** < 0 draws before actor contact shadows, >= 0 after */
  order?: number;
};

export type FXDoc = { version: 1; events: FXEventDoc[] };

export const q = (v: number, n = 120) => Math.round(v * n) / n;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export function progressAt(p: ProgressDoc | number | undefined, f: number, beats: Beats): number {
  if (p === undefined) return 1;
  if (typeof p === "number") return p;
  const qn = p.quantize ?? 120;
  const from = p.from === undefined ? 0 : resolveRef(p.from, beats);
  if (p.kind === "const") return p.value ?? 1;
  if (p.kind === "loop") {
    const period = p.period ?? 20;
    return q((((f - from) / period) % 1 + 1) % 1, qn);
  }
  const to = p.to === undefined ? from : resolveRef(p.to, beats);
  const u = to === from ? (f >= to ? 1 : 0) : clamp01((f - from) / (to - from));
  if (p.kind === "pop") {
    return q(u < 1 ? 0.2 + 0.9 * u + 0.15 * Math.sin(Math.PI * u) : 1, qn);
  }
  if (p.kind === "rewind") {
    const rf = p.rewindFrom === undefined ? to : resolveRef(p.rewindFrom, beats);
    const span = p.forwardSpan ?? Math.max(1, rf - from);
    if (f < rf) return q(clamp01((f - from) / span), qn);
    return q(clamp01(1 - (f - rf) / Math.max(1, to - rf)) * (p.reverseScale ?? 0.9), qn);
  }
  const a = p.a ?? 0, b = p.b ?? 1;
  return q(a + (b - a) * u, qn);
}

const anchorPos = (a: AnchorRef, state: Record<string, number>, pt: (lvl: number, x: number, y: number, z: number) => V3, heights: number[], anchors?: (piece: string, name: string, args?: number[]) => AnchorFrame): V3 => {
  const o = a.offset ?? [0, 0, 0];
  let p: V3;
  if (anchors) {
    const f = anchors(a.piece, a.name, a.args);
    p = [f.pos[0] + f.x[0] * o[0] + f.y[0] * o[1] + f.z[0] * o[2],
         f.pos[1] + f.x[1] * o[0] + f.y[1] * o[1] + f.z[1] * o[2],
         f.pos[2] + f.x[2] * o[0] + f.y[2] * o[1] + f.z[2] * o[2]];
    if (a.worldOffset) p = [p[0] + a.worldOffset[0], p[1] + a.worldOffset[1], p[2] + a.worldOffset[2]];
    return p;
  }
  if (a.name === "levelTop") {
    const built = state.built ?? 0, lvl = Math.max(0, Math.min(heights.length - 1, Math.floor(built)));
    const top = heights[lvl] * clamp01(built - lvl);
    p = pt(lvl, o[0], top + o[1], o[2]);
  } else if (a.name === "levelCentre") {
    p = pt(a.args?.[0] ?? 0, o[0], o[1], o[2]);
  } else {
    p = pt(0, o[0], o[1], o[2]);
  }
  if (a.worldOffset) p = [p[0] + a.worldOffset[0], p[1] + a.worldOffset[1], p[2] + a.worldOffset[2]];
  return p;
};

export type FxContext = {
  f: number;
  beats: Beats;
  state: Record<string, number>;
  cam: CamInfo;
  pt: (lvl: number, x: number, y: number, z: number) => V3;
  levelHeights: number[];
  anchors?: (piece: string, name: string, args?: number[]) => AnchorFrame;
};

/** append every active effect event of this shot to the stage */
export function buildFx(doc: FXDoc, shot: number, ctx: FxContext): { place: FxPlace; order: number }[] {
  const out: { place: FxPlace; order: number }[] = [];
  for (const e of doc.events) {
    if (e.shot !== undefined) {
      const list = Array.isArray(e.shot) ? e.shot : [e.shot];
      if (!list.includes(shot)) continue;
    }
    const from = e.from === undefined ? -Infinity : resolveRef(e.from, ctx.beats);
    const to = e.to === undefined ? Infinity : resolveRef(e.to, ctx.beats);
    if (ctx.f < from || ctx.f >= to) continue;
    if (e.when) {
      const on = compileExpr(e.when)({ vars: ctx.state, beats: ctx.beats, frame: ctx.f });
      if (!on) continue;
    }
    const def = getFx(e.type);
    const u = progressAt(e.progress, ctx.f, ctx.beats);
    if (e.minProgress !== undefined && u <= e.minProgress) continue;
    let pos: V3;
    if (e.screen) {
      const P = ctx.cam.pos, L = ctx.cam.look ?? { x: P.x, y: P.y, z: P.z - 1 };
      const dx = L.x - P.x, dy = L.y - P.y, dz = L.z - P.z, len = Math.hypot(dx, dy, dz) || 1;
      const hz = Math.hypot(dx, dz) || 1, right = [-dz / hz, 0, dx / hz];
      pos = [
        P.x + (dx / len) * e.screen.dist + right[0] * (e.screen.right ?? 0),
        P.y + (dy / len) * e.screen.dist + (e.screen.up ?? 0),
        P.z + (dz / len) * e.screen.dist + right[2] * (e.screen.right ?? 0),
      ];
    } else if (e.anchor) pos = anchorPos(e.anchor, ctx.state, ctx.pt, ctx.levelHeights, ctx.anchors);
    else pos = e.at ?? [0, 0, 0];
    const [w0, h0] = e.size ?? [1, 1];
    const k = e.pop ? u : 1;
    const key = (e.key ?? e.type).replace("{p}", String(u));
    const place: FxPlace = {
      key, cw: widthOf(e), ch: heightOf(e), draw: (p) => def.draw(p, u),
      x: pos[0], y: pos[1], z: pos[2], w: w0 * k, h: h0 * k,
    };
    if (e.flat) place.flat = true;
    if (e.soft) place.soft = true;
    if (e.rot !== undefined) place.rot = e.rot;
    out.push({ place, order: e.order ?? 0 });
  }
  return out;
}

const CANVAS: Record<string, [number, number]> = {
  mud: [400, 260], mudPuff: [300, 300], creak: [300, 300], drops: [400, 300], cracks: [600, 600],
  burst: [500, 500], stars: [420, 210], dust: [600, 400], banana: [300, 900], fallingBrick: [200, 1600], halo: [280, 160],
};
const widthOf = (e: FXEventDoc) => CANVAS[e.type]?.[0] ?? 300;
const heightOf = (e: FXEventDoc) => CANVAS[e.type]?.[1] ?? 300;
