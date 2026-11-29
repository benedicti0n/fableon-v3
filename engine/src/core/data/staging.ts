// Cast as data: per-shot actor lists plus crowd generators. The runtime places lit character cards with the
// same card engine the reference film uses; every pose value is resolved from the actor document and the state
// tracks at the current frame. Effects come from fx.json in data/fx.ts.
import { CamInfo, Stage, person, blob, setLight, prepareLight, lidAt, viewOf, q } from "../cards";
import { type FrontOpts, type SideOpts, type Expr, type Prop } from "../toon";
import type { V3 } from "../camera";
import { getOutfit } from "../library/outfits";
import { type ActorDoc, type AnchorFrame, type AnchorRef, type CrowdDoc, type KeyNum, type PoseDoc, expandCrowd } from "../library/crowds";
import { buildFx } from "./fx";
import type { FXDoc } from "./fx";
import type { Beats, FrameRef } from "./refs";
import { resolveRef } from "./refs";
import { compileExpr } from "./expr";

export type { ActorDoc, CrowdDoc, PoseDoc } from "../library/crowds";
export type { FXDoc, FXEventDoc } from "./fx";

export type CastShot = { actors?: ActorDoc[]; crowds?: CrowdDoc[] };
export type CastDoc = { version: 1; fps?: number; shots: Record<string, CastShot> };

/** hammer cycle 0 raised .. 1 struck: quick strike, slow lift (shared with audio cue timing) */
export const hammerStrike = (t: number, rate: number, offset: number) => {
  const u = (t * rate + offset) % 1;
  return q(u < 0.22 ? u / 0.22 : 1 - (u - 0.22) / 0.78, 30);
};

export type AnchorResolver = (piece: string, name: string, args?: number[]) => AnchorFrame;
export type StageFn = (id: number, f: number, state: Record<string, number>, cam: CamInfo,
  pt: (lvl: number, x: number, y: number, z: number) => V3, fps?: number, light?: "day" | "golden", anchors?: AnchorResolver) => Stage;

export type StagingOptions = {
  beats: Beats;
  levelHeights?: number[];
  shakeAt?: (name: string, f: number) => number;
  fps?: number;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

const keyed = (v: number | KeyNum[] | undefined, f: number, beats: Beats): number | undefined => {
  if (v === undefined) return undefined;
  if (typeof v === "number") return v;
  let out: number | undefined;
  for (const k of v) if (resolveRef(k.at, beats) <= f) out = k.value;
  return out;
};

const exprAt = (v: string | { at: FrameRef; value: string }[] | undefined, f: number, beats: Beats): Expr => {
  if (v === undefined) return "neutral";
  if (typeof v === "string") return v as Expr;
  let out: string = "neutral";
  for (const k of v) if (resolveRef(k.at, beats) <= f) out = k.value;
  return out as Expr;
};

const anchorPos = (a: AnchorRef, state: Record<string, number>, pt: (lvl: number, x: number, y: number, z: number) => V3, heights: number[], anchors?: AnchorResolver): V3 => {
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

const osc = (o: { amp: number; hz: number; phase?: number; env?: string; quantize?: number }, f: number, fps: number, shakeAt?: (name: string, f: number) => number) => {
  const env = o.env && shakeAt ? shakeAt(o.env.replace(/^shake:/, ""), f) : 1;
  return o.amp * env * Math.sin((2 * Math.PI * o.hz * f) / fps + (o.phase ?? 0));
};

const DEFAULT_FRONT = ["mode", "expr", "phase", "prop", "hold", "wave", "gesture", "tilt", "look", "blink", "facing"];
const DEFAULT_SIDE = ["mode", "phase", "expr", "stomp", "stride"];

type Resolved = { fo: FrontOpts; so: SideOpts; p: V3; ground: V3; view: { side: boolean; mirror: boolean; fs: number }; scale: number };

function resolveActor(a: ActorDoc, f: number, state: Record<string, number>, cam: CamInfo, pt: (lvl: number, x: number, y: number, z: number) => V3, heights: number[], fps: number, beats: Beats, shakeAt?: (name: string, f: number) => number, anchors?: AnchorResolver): Resolved {
  const pose = a.pose ?? {};
  let [x, y, z] = a.anchor ? anchorPos(a.anchor, state, pt, heights, anchors) : (a.at ?? [0, 0, 0]);
  if (a.move) {
    const from = a.move.from === undefined ? 0 : resolveRef(a.move.from, beats);
    const go = Math.max(0, f - from);
    x += go * a.move.velocity[0];
    z += go * a.move.velocity[1];
    y += go * (a.move.up ?? 0);
  }
  const ground: V3 = [x, y, z];
  if (pose.sink) {
    const from = resolveRef(pose.sink.from, beats), to = resolveRef(pose.sink.to, beats);
    const u = pose.sink.kind === "linear" ? clamp01((f - from) / Math.max(1, to - from)) : smooth((f - from) / Math.max(1, to - from));
    y -= pose.sink.amount * u;
  }
  if (pose.hop) {
    const from = pose.hop.from === undefined ? -Infinity : resolveRef(pose.hop.from, beats);
    if (f >= from) {
      const h = osc(pose.hop, f, fps, shakeAt);
      y += pose.hop.rectify ? Math.max(0, h) : h;
    }
  }
  const t = f / fps;
  let view: { side: boolean; mirror: boolean; fs: number } = { side: false, mirror: false, fs: 1 };
  if (a.view === "auto") {
    const from = a.viewFrom === undefined ? -Infinity : resolveRef(a.viewFrom, beats);
    if (f >= from) view = viewOf(cam, x, z, a.dir?.[0] ?? 1, a.dir?.[1] ?? 0);
  } else if (a.view === "side") view = { side: true, mirror: false, fs: 1 };

  const expr = exprAt(a.expr, f, beats);
  const mode = pose.mode ?? "stand";
  const phase = pose.phase === undefined ? undefined : typeof pose.phase === "number"
    ? q(((pose.phase % 1) + 1) % 1, 30)
    : q((((f - (pose.phase.from === undefined ? 0 : resolveRef(pose.phase.from, beats))) / fps) * pose.phase.rate + (pose.phase.offset ?? 0)) % 1, 30);
  const propActive = pose.prop === "hammer" && (pose.propFrom === undefined || f >= resolveRef(pose.propFrom, beats)) && (pose.propUntil === undefined || f < resolveRef(pose.propUntil, beats));
  let hammerValue = 0;
  if (pose.hammer?.expr) hammerValue = compileExpr(pose.hammer.expr)({ vars: state, beats, frame: f });
  else hammerValue = hammerStrike(t, pose.hammer?.rate ?? 1, pose.hammer?.offset ?? 0);
  hammerValue = q(hammerValue, pose.hammer?.quantize ?? 30);
  const prop: Prop | undefined = pose.prop === undefined ? undefined : propActive ? ["hammer", hammerValue] : null;
  const holdRaw = keyed(pose.hold, f, beats);
  const hold = holdRaw ? holdRaw : undefined; // 0 is "no hold" (omitted from the drawing options)
  let wave: number | undefined;
  if (pose.wave) {
    const from = pose.wave.from === undefined ? -Infinity : resolveRef(pose.wave.from, beats);
    const until = pose.wave.until === undefined ? Infinity : resolveRef(pose.wave.until, beats);
    if (f >= from && f < until) wave = q(osc(pose.wave, f, fps, shakeAt), pose.wave.quantize ?? 10);
  }
  const tiltBase = keyed(pose.tilt, f, beats);
  let tilt: number | undefined = tiltBase;
  if (pose.tiltOsc) {
    const from = pose.tiltOsc.from === undefined ? -Infinity : resolveRef(pose.tiltOsc.from, beats);
    if (f >= from) tilt = (tiltBase ?? 0) + q(osc(pose.tiltOsc, f, fps, shakeAt), pose.tiltOsc.quantize ?? 2);
  }
  const look = keyed(pose.look, f, beats);
  const blink = a.blink === undefined ? undefined : lidAt(t, a.blink);
  const stride = pose.stride === undefined ? undefined : typeof pose.stride === "number" ? pose.stride : pose.stride.base * (pose.stride.fs ? view.fs : 1);
  const gestureOn = pose.gesture !== undefined && (pose.gestureFrom === undefined || f >= resolveRef(pose.gestureFrom, beats));
  const vals: Record<string, unknown> = { mode, expr, phase, prop, hold, wave, gesture: gestureOn ? pose.gesture : undefined, tilt, look, blink, facing: pose.facing };
  const fo: Record<string, unknown> = {};
  for (const k of a.order ?? DEFAULT_FRONT) if (vals[k] !== undefined) fo[k] = vals[k];
  const svals: Record<string, unknown> = { mode: pose.sideMode ?? mode, phase, expr: exprAt(pose.sideExpr ?? a.expr, f, beats), stomp: pose.stomp, stride };
  const so: Record<string, unknown> = {};
  for (const k of a.sideOrder ?? DEFAULT_SIDE) if (svals[k] !== undefined) so[k] = svals[k];
  return { fo: fo as FrontOpts, so: so as SideOpts, p: [x, y, z], ground, view, scale: a.scale ?? 1 };
}

export function loadStaging(cast: CastDoc, fx: FXDoc, opts: StagingOptions): StageFn {
  const heights = opts.levelHeights ?? [10.5, 6.4, 6.4, 6.4, 6.4, 6.4, 6.4, 7.0];
  const docFps = cast.fps ?? opts.fps ?? 30;
  const shakeAt = opts.shakeAt;
  return (id, f, state, cam, pt, fpsArg, light, anchors) => {
    const out: Stage = { places: [], fx: [] };
    const fps = fpsArg ?? docFps;
    setLight(light ?? "day");
    prepareLight(cam);
    const shot = cast.shots[String(id)] ?? {};
    const actors: ActorDoc[] = [];
    for (const c of shot.crowds ?? []) actors.push(...expandCrowd(c, { f, state, fps, beats: opts.beats, pt, levelHeights: heights, anchor: anchors }));
    actors.push(...(shot.actors ?? []));
    for (const a of actors) {
      if (a.when) {
        const on = compileExpr(a.when)({ vars: state, beats: opts.beats, frame: f });
        if (!on) continue;
      }
      const r = resolveActor(a, f, state, cam, pt, heights, fps, opts.beats, shakeAt, anchors);
      const outfit = getOutfit(a.outfit);
      const variant = a.variant ?? 0;
      const okey = a.okey ?? `${outfit.prefix}${variant}`;
      const who = { i: a.id ?? 1, o: outfit.make(variant), okey };
      const p = person(cam, who, r.p[0], r.p[1], r.p[2], r.view, r.fo, r.so, r.scale);
      out.places.push(p);
      if (a.shadow !== false) blob(out, r.ground[0], r.ground[1], r.ground[2], r.scale);
    }
    const events = buildFx(fx, id, { f, beats: opts.beats, state, cam, pt, levelHeights: heights, anchors });
    const before = events.filter((e) => e.order < 0).map((e) => e.place);
    const after = events.filter((e) => e.order >= 0).map((e) => e.place);
    out.fx = [...before, ...out.fx, ...after];
    return out;
  };
}
