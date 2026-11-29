// Crowd generators: compact cast entries that expand into individual actors at a frame. Generators are data:
// spots, groundCrew (builders with hammer cycles), column (marching files) and ring (a crew round a tower level).
import type { FrameRef } from "../data/refs";
import { resolveRef } from "../data/refs";
import type { Beats } from "../data/refs";

export type V3 = [number, number, number];
export type AnchorFrame = { pos: V3; x: V3; y: V3; z: V3 };
export type AnchorRef = { piece: string; name: string; args?: number[]; offset?: V3; worldOffset?: V3 };
export type KeyNum = { at: FrameRef; value: number };
export type KeyStr = { at: FrameRef; value: string };

export type PoseDoc = {
  mode?: "stand" | "march" | "stroll" | "sit" | "look_up" | "fall" | "flee";
  sideMode?: "stand" | "march" | "stroll" | "push" | "swing";
  sideExpr?: string | KeyStr[];
  phase?: number | { rate: number; offset?: number; from?: FrameRef };
  prop?: "hammer" | null;
  propFrom?: FrameRef;
  propUntil?: FrameRef;
  hammer?: { rate?: number; offset?: number; expr?: string; quantize?: number };
  hold?: number | KeyNum[];
  wave?: { amp: number; hz: number; phase?: number; from?: FrameRef; until?: FrameRef; env?: string; quantize?: number };
  gesture?: "point_up" | "cheer" | "no_danger";
  gestureFrom?: FrameRef;
  tilt?: number | KeyNum[];
  tiltOsc?: { amp: number; hz: number; phase?: number; from?: FrameRef; env?: string; quantize?: number };
  hop?: { amp: number; hz: number; phase?: number; from?: FrameRef; until?: FrameRef; env?: string; rectify?: boolean };
  sink?: { from: FrameRef; to: FrameRef; amount: number; kind?: "smooth" | "linear" };
  facing?: number;
  look?: number | KeyNum[];
  stomp?: number;
  stride?: number | { base: number; fs?: boolean };
};

export type ActorDoc = {
  /** face seed (who.i) */
  id?: number;
  outfit: string;
  variant?: number;
  okey?: string;
  at?: V3;
  anchor?: AnchorRef;
  view?: "front" | "side" | "auto";
  dir?: [number, number];
  viewFrom?: FrameRef;
  move?: { from?: FrameRef; velocity: [number, number]; up?: number };
  pose?: PoseDoc;
  expr?: string | KeyStr[];
  blink?: number;
  scale?: number;
  shadow?: boolean;
  /** FrontOpts/SideOpts key order (canvas-pool keys are serialized in this order) */
  order?: string[];
  sideOrder?: string[];
  when?: string;
};

type VariantSel = number | { cycle: number; offset?: number; factor?: number };
type IdSel = number | { base: number; factor?: number };

export type ActorTemplate = Omit<ActorDoc, "at" | "id" | "variant"> & { id?: IdSel; variant?: VariantSel; exprCycle?: string[]; blinkBase?: number };

export type CrowdDoc =
  | { type: "spots"; spots: [number, number][]; y?: number; actor: ActorTemplate }
  | {
      type: "groundCrew"; spots: [number, number][]; y?: number;
      actor: ActorTemplate & { exprCycle?: string[]; hammer?: { rate: number; offsets: number[]; skip?: number[]; skipMod?: number }; facing?: "sign-x" | number; blinkBase?: number };
    }
  | {
      type: "column"; rows: number; files: number; from: [number, number]; start: FrameRef;
      spacing: [number, number]; fileOffsetX?: number; velocity: [number, number];
      phase?: { rate: number; rowOffset?: number }; idleView?: boolean;
      actor: ActorTemplate & { variantFactor?: number };
    }
  | {
      type: "ring"; anchor: AnchorRef; count: number; radius: number; radiusByLevel?: Record<string, number>;
      centre?: number; step: number; lift?: number; minY?: number;
      actor: ActorTemplate & { hammer?: { rate: number; offsets: number[]; even?: boolean } };
    };

export const CROWD_TYPES = [
  { type: "spots", description: "an actor on each spot", params: ["spots", "y", "actor"] },
  { type: "groundCrew", description: "ground crew on spots with hammer cycles and per-index expressions", params: ["spots", "y", "actor.exprCycle", "actor.hammer", "actor.facing", "actor.blinkBase"] },
  { type: "column", description: "rows x files marching column with a start frame and velocity", params: ["rows", "files", "from", "start", "spacing", "fileOffsetX", "velocity", "phase"] },
  { type: "ring", description: "a crew round a tower level anchor", params: ["anchor", "count", "radius", "radiusByLevel", "centre", "step", "lift", "minY"] },
];

export type CrowdCtx = {
  f: number;
  state: Record<string, number>;
  fps: number;
  beats: Beats;
  pt: (lvl: number, x: number, y: number, z: number) => V3;
  levelHeights: number[];
  anchor?: (piece: string, name: string, args?: number[]) => AnchorFrame;
};

const variantOf = (v: VariantSel | undefined, i: number): number | undefined => {
  if (v === undefined) return undefined;
  if (typeof v === "number") return v;
  return (((i * (v.factor ?? 1) + (v.offset ?? 0)) % v.cycle) + v.cycle) % v.cycle;
};
const idOf = (v: IdSel | undefined, i: number): number | undefined => {
  if (v === undefined) return undefined;
  if (typeof v === "number") return v;
  return v.base + i * (v.factor ?? 1);
};
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

const base = (t: ActorTemplate, i: number): ActorDoc => {
  const a: ActorDoc = clone(t as ActorDoc);
  const id = idOf(t.id, i); if (id !== undefined) a.id = id;
  const variant = variantOf(t.variant, i); if (variant !== undefined) a.variant = variant;
  return a;
};

export function expandCrowd(doc: CrowdDoc, ctx: CrowdCtx): ActorDoc[] {
  const out: ActorDoc[] = [];
  if (doc.type === "spots") {
    doc.spots.forEach(([x, z], i) => {
      const a = base(doc.actor, i);
      a.at = [x, doc.y ?? 0, z];
      out.push(a);
    });
  } else if (doc.type === "groundCrew") {
    doc.spots.forEach(([x, z], i) => {
      const a = base(doc.actor, i);
      a.at = [x, doc.y ?? 0, z];
      if (doc.actor.exprCycle?.length) a.expr = doc.actor.exprCycle[i % doc.actor.exprCycle.length];
      a.blink = (doc.actor.blinkBase ?? 0) + i;
      a.pose = a.pose ?? {};
      if (doc.actor.facing === "sign-x") a.pose.facing = x > 0 ? -1 : 1;
      else if (doc.actor.facing !== undefined) a.pose.facing = doc.actor.facing;
      const h = doc.actor.hammer;
      const skip = h ? (h.skipMod ? (h.skip ?? []).includes(i % h.skipMod) : (h.skip ?? []).includes(i)) : false;
      if (h && !skip) a.pose.prop = "hammer"; else a.pose.prop = null;
      if (h) a.pose.hammer = { rate: h.rate, offset: h.offsets[i] ?? 0 };
      out.push(a);
    });
  } else if (doc.type === "column") {
    const start = resolveRef(doc.start, ctx.beats);
    for (let i = 0; i < doc.rows * doc.files; i++) {
      const row = Math.floor(i / doc.files), file = i % doc.files;
      const a = base(doc.actor, i);
      if (doc.actor.variantFactor !== undefined) {
        const cycle = typeof doc.actor.variant === "object" ? doc.actor.variant.cycle : 4;
        a.variant = (i * doc.actor.variantFactor) % cycle;
      }
      const x0 = doc.from[0] - row * doc.spacing[0] - file * (doc.fileOffsetX ?? 0);
      const z = doc.from[1] + file * doc.spacing[1];
      a.at = [x0, 0, z];
      a.move = { from: start, velocity: doc.velocity };
      a.view = "auto";
      a.dir = [1, 0];
      a.viewFrom = start;
      a.pose = a.pose ?? {};
      a.pose.phase = { rate: doc.phase?.rate ?? 1, offset: (doc.phase?.rowOffset ?? 0) * (row % 2), from: 0 };
      out.push(a);
    }
  } else {
    const built = ctx.state.built ?? 0;
    const lvl = Math.max(0, Math.min(ctx.levelHeights.length - 1, Math.floor(built)));
    const localTop = ctx.levelHeights[lvl] * Math.max(0, Math.min(1, built - lvl));
    const r = doc.radiusByLevel?.[String(lvl)] ?? doc.radius;
    const frame = ctx.anchor ? ctx.anchor(doc.anchor.piece, doc.anchor.name, doc.anchor.args) : null;
    for (let i = 0; i < doc.count; i++) {
      const a = base(doc.actor, i);
      const ang = (doc.centre ?? Math.PI / 2) + (i - (doc.count - 1) / 2) * doc.step;
      const y = Math.max(doc.minY ?? 0.2, localTop + (doc.lift ?? 0));
      if (frame) {
        const lx = r * Math.cos(ang), lz = r * Math.sin(ang);
        const ly = doc.anchor.name === "levelTop" ? Math.max(doc.minY ?? 0.2, localTop + (doc.lift ?? 0)) - localTop : (doc.lift ?? 0);
        a.at = [frame.pos[0] + frame.x[0] * lx + frame.y[0] * ly + frame.z[0] * lz,
                frame.pos[1] + frame.x[1] * lx + frame.y[1] * ly + frame.z[1] * lz,
                frame.pos[2] + frame.x[2] * lx + frame.y[2] * ly + frame.z[2] * lz];
      } else a.at = ctx.pt(lvl, r * Math.cos(ang), y, r * Math.sin(ang));
      if (doc.actor.exprCycle?.length) a.expr = doc.actor.exprCycle[i % doc.actor.exprCycle.length];
      a.blink = (doc.actor.blinkBase ?? 0) + i;
      a.shadow = false;
      a.pose = a.pose ?? {};
      const h = doc.actor.hammer;
      if (h) {
        const even = h.even === false ? true : i % 2 === 0;
        a.pose.prop = even ? "hammer" : null;
        a.pose.hammer = { rate: h.rate, offset: h.offsets[i] ?? 0 };
      }
      out.push(a);
    }
  }
  return out;
}
