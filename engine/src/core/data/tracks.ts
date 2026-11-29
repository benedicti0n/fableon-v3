// Data-driven state tracks: per shot (or default), per field, segments of easing or safe expressions.
import { clamp01, easeOut, smooth } from "../math.ts";
import { glide } from "../camera.ts";
import { resolveRef } from "./refs.ts";
import type { Beats } from "./refs.ts";
import { compileExpr } from "./expr.ts";
import type { EvalContext } from "./expr.ts";

export type FrameRef = number | string;
export type EaseKind = "const" | "linear" | "smooth" | "glide" | "easeOut4" | "easeOutOvershoot" | "accelerate" | "step";
export type OscDoc = { amp: number; hz: number; from: FrameRef; env?: { from: FrameRef; to: FrameRef; rampIn: number; rampOut: number } };
export type SegmentDoc = {
  from: FrameRef;
  to?: FrameRef;
  kind: EaseKind;
  a?: number;
  b?: number;
  params?: Record<string, number>;
  expr?: string;
  osc?: OscDoc;
};
export type FieldDoc = SegmentDoc[] | { segments: SegmentDoc[]; osc?: OscDoc };
export type TracksDoc = {
  version: 1;
  fps: number;
  tracks: Record<string, Record<string, FieldDoc>>;
};
export type State = Record<string, number>;

const FIELDS = ["built", "lean", "curve", "fall", "sway", "scaffold", "decay", "weeds", "era", "crack", "collapse", "collapseTop", "detach", "rebuilt"] as const;
export type Field = typeof FIELDS[number];

function normalize(doc: FieldDoc): { segments: SegmentDoc[]; osc?: OscDoc } {
  return Array.isArray(doc) ? { segments: doc } : doc;
}

function oscValue(o: OscDoc, f: number, beats: Beats, fps: number): number {
  const from = resolveRef(o.from, beats);
  let env = 1;
  if (o.env) {
    const a = resolveRef(o.env.from, beats), b = resolveRef(o.env.to, beats);
    if (f < a || f > b) return 0;
    env = smooth((f - a) / o.env.rampIn) * (1 - smooth((f - (b - o.env.rampOut)) / o.env.rampOut));
  }
  return o.amp * Math.sin((2 * Math.PI * o.hz * (f - from)) / fps) * env;
}

function evalSegment(seg: SegmentDoc, f: number, state: State, beats: Beats, fps: number, exprCache: Map<string, (ctx: EvalContext) => number>): number {
  const from = resolveRef(seg.from, beats);
  if (seg.expr) {
    let fn = exprCache.get(seg.expr);
    if (!fn) { fn = compileExpr(seg.expr); exprCache.set(seg.expr, fn); }
    return fn({ vars: state, beats, frame: f });
  }
  const a = seg.a ?? 0, b = seg.b ?? a;
  const to = seg.to === undefined ? undefined : resolveRef(seg.to, beats);
  if (seg.kind === "const") return a;
  if (seg.kind === "step") return f < (to ?? from) ? a : b;
  if (seg.kind === "accelerate") {
    const g = seg.params?.g ?? 1, jerk = seg.params?.jerk ?? 0, cap = seg.params?.cap ?? Infinity;
    const t = Math.max(0, (f - from) / fps);
    return Math.min(cap, 0.5 * g * t * t * (1 + jerk * t));
  }
  const u = to === undefined ? 1 : clamp01((f - from) / (to - from));
  switch (seg.kind) {
    case "linear": return a + (b - a) * u;
    case "smooth": return a + (b - a) * smooth(u);
    case "glide": return a + (b - a) * glide(u);
    case "easeOut4": return a + (b - a) * easeOut(u);
    case "easeOutOvershoot": {
      const k = seg.params?.k ?? 0;
      return a + (b - a) * (easeOut(u) + k * Math.sin(Math.PI * u) * (u > 0.5 ? 1 : 0));
    }
  }
  return a;
}

export function loadTracks(doc: TracksDoc, beats: Beats) {
  const fps = doc.fps;
  const defaultFields = doc.tracks.default ?? {};
  const exprCache = new Map<string, (ctx: EvalContext) => number>();

  const fieldValue = (shotId: number, field: Field, f: number, state: State): number => {
    const docField = doc.tracks[String(shotId)]?.[field] ?? defaultFields[field];
    if (!docField) return 0;
    const { segments, osc } = normalize(docField);
    if (segments.length === 0) return 0;
    let chosen = segments[0];
    for (const seg of segments) {
      if (resolveRef(seg.from, beats) <= f) chosen = seg;
      else break;
    }
    let value = evalSegment(chosen, f, state, beats, fps, exprCache);
    if (chosen.osc) value += oscValue(chosen.osc, f, beats, fps);
    if (osc) value += oscValue(osc, f, beats, fps);
    return value;
  };

  const stateAt = (shotId: number, f: number): State => {
    const state: State = {};
    for (const field of FIELDS) state[field] = fieldValue(shotId, field, f, state);
    return state;
  };

  return {
    doc,
    fps,
    fields: FIELDS,
    stateAt,
    valueAt: (shotId: number, field: Field, f: number) => stateAt(shotId, f)[field],
  };
}

export type LoadedTracks = ReturnType<typeof loadTracks>;
