// Data-driven shots + camera + lens + crossfades. Loads beats/shots JSON and builds the generic camera tables.
import {
  camAt as camCore, keyEnd as keyEndCore, kickAt as kickCore, dofAt as dofCore, layersAt as layersCore,
  pushK, dolly, zoom, frameShot,
} from "../camera.ts";
import type { Cam, Cams, Dof, Key, Kick, FrameCamDoc, Shot as CamShot } from "../camera.ts";
import { smooth } from "../math.ts";
import { resolveRef } from "./refs.ts";
import type { Beats } from "./refs.ts";

export type V3 = [number, number, number];
export type ClassicCamDoc = {
  f: number | string;
  kind: "zoom" | "dolly";
  pos: V3;
  look: V3;
  fov: number;
  push: { from: number | string; rate: number; punch?: number; n?: number };
  roll?: number;
  dur?: number;
  cut?: boolean;
};
export type FrameCam = FrameCamDoc & {
  f: number | string;
  dur?: number;
  cut?: boolean;
};
export type CamDoc = ClassicCamDoc | FrameCam;
export type ShotDoc = {
  id: number;
  a: number | string;
  b: number | string;
  light: "day" | "golden";
  sun?: { az?: number; el?: number };
  fog?: number;
  stage: string;
  camsFrom?: number;
  subjects?: string[];
  foreground?: string[];
  cams: CamDoc[];
};
export type DofDoc = { f: number | string; dur?: number; cInf: number; focus?: V3 };
export type ShakeDoc = { name?: string; from: number | string; to: number | string; gain: number; rampIn: number; rampOut: number };
export type ShotsDoc = {
  version: 1;
  shots: ShotDoc[];
  xfade?: Record<string, number>;
  flashes?: (number | string)[];
  kicks?: [number | string, number][];
  shakes?: ShakeDoc[];
  dof?: DofDoc[];
};

export type Shot = { id: number; a: number; b: number; light: "day" | "golden"; doc: ShotDoc };
export type LoadedShots = {
  doc: ShotsDoc;
  shots: Shot[];
  cams: Cams;
  kicks: Kick[];
  dof: Dof[];
  flashes: number[];
  shakeAt: (f: number) => number;
  shakeNamedAt: (name: string | undefined, f: number) => number;
  kickAt: (f: number) => number;
  camAt: (id: number, f: number) => Cam;
  camAtWith: (resolve: (doc: FrameCamDoc, f: number) => CamShot) => (id: number, f: number) => Cam;
  keyEnd: (id: number, f: number) => number;
  dofAt: (f: number) => { cInf: number; focus?: (f: number) => V3 };
  focusAt: (id: number, f: number) => V3;
  layersAt: (f: number) => { id: number; alpha: number }[];
  shotAt: (f: number) => Shot;
};

export function loadShots(doc: ShotsDoc, beats: Beats): LoadedShots {
  const shots: Shot[] = doc.shots.map((s) => ({ id: s.id, a: resolveRef(s.a, beats), b: resolveRef(s.b, beats), light: s.light, doc: s }));
  const cams: Cams = {};

  for (const shot of shots) {
    if (shot.doc.camsFrom !== undefined) {
      cams[shot.id] = cams[shot.doc.camsFrom] ?? [];
      continue;
    }
    cams[shot.id] = (shot.doc.cams ?? []).map((c) => {
      const f = resolveRef(c.f, beats);
      if (c.kind === "frame") {
        const push = c.push ? { from: resolveRef(c.push.from, beats), rate: c.push.rate, punch: c.push.punch, n: c.push.n } : undefined;
        const doc: FrameCamDoc = {
          kind: "frame", target: c.target, dist: c.dist, az_deg: c.az_deg, el_deg: c.el_deg,
          height: c.height, fov: c.fov, lookOffset: c.lookOffset, roll: c.roll, follow: c.follow, at: f,
          push,
        };
        return {
          f, dur: c.dur, cut: c.cut, frame: doc,
          s: (ff: number) => {
            const k = push ? pushK(ff, push.from, push.rate, push.punch ?? 0, push.n ?? 35) : 1;
            const target = Array.isArray(c.target) ? c.target : ([0, 0, 0] as V3);
            return frameShot(target, c.dist * k, c.az_deg, c.el_deg, c.height, c.fov, c.lookOffset, c.roll ?? 0);
          },
        };
      }
      return {
        f, dur: c.dur, cut: c.cut,
        s: (ff: number) => {
          const k = pushK(ff, resolveRef(c.push.from, beats), c.push.rate, c.push.punch ?? 0, c.push.n ?? 35);
          const rest: Partial<Cam> = {};
          if (c.roll !== undefined) rest.roll = c.roll;
          return c.kind === "zoom" ? zoom(c.pos, c.look, c.fov, k, rest) : dolly(c.pos, c.look, k, { fov: c.fov, ...rest });
        },
      };
    });
  }

  const kicks: Kick[] = (doc.kicks ?? []).map(([f, gain]) => [resolveRef(f, beats), gain]);
  const dof: Dof[] = (doc.dof ?? []).map((d) => ({
    f: resolveRef(d.f, beats),
    dur: d.dur,
    cInf: d.cInf,
    focus: d.focus ? () => d.focus as V3 : undefined,
  }));
  const flashes = (doc.flashes ?? []).map((f) => resolveRef(f, beats));

  const shakeNamedAt = (name: string | undefined, f: number) => {
    let e = 0;
    for (const s of doc.shakes ?? []) {
      if (name !== undefined && s.name !== name) continue;
      const from = resolveRef(s.from, beats), to = resolveRef(s.to, beats);
      if (f < from || f > to) continue;
      e += s.gain * smooth((f - from) / s.rampIn) * (1 - smooth((f - (to - s.rampOut)) / s.rampOut));
    }
    return e;
  };
  const shakeAt = (f: number) => shakeNamedAt(undefined, f);

  const camAt = (id: number, f: number) => camCore(id, f, cams, kicks, shakeAt);
  const camAtWith = (resolve: (doc: FrameCamDoc, f: number) => CamShot) => (id: number, f: number) =>
    camCore(id, f, cams, kicks, shakeAt, resolve);
  const dofAt = (f: number) => dofCore(f, dof);
  const focusAt = (id: number, f: number): V3 => {
    const d = dofAt(f);
    return d.focus ? d.focus(f) : camAt(id, f).look;
  };
  const shotAt = (f: number) => shots.find((s) => f >= s.a && f < s.b) ?? shots[shots.length - 1];

  return {
    doc, shots, cams, kicks, dof, flashes,
    shakeAt,
    shakeNamedAt,
    kickAt: (f) => kickCore(f, kicks, shakeAt),
    camAt,
    camAtWith,
    keyEnd: (id, f) => keyEndCore(id, f, cams),
    dofAt,
    focusAt,
    layersAt: (f) => layersCore(f, shots, doc.xfade ?? {}),
    shotAt,
  };
}
