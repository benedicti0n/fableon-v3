// Data-driven shots + camera + lens + crossfades. Loads beats/shots JSON and builds the generic camera tables.
import {
  Cam, Cams, Dof, Key, Kick,
  camAt as camCore, keyEnd as keyEndCore, kickAt as kickCore, dofAt as dofCore, layersAt as layersCore,
  pushK, dolly, zoom,
} from "../camera";
import { smooth } from "../math";
import { Beats, resolveRef } from "./refs";

export type V3 = [number, number, number];
export type CamDoc = {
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
export type ShotDoc = {
  id: number;
  a: number | string;
  b: number | string;
  light: "day" | "golden";
  sun?: { az?: number; el?: number };
  fog?: number;
  stage: string;
  camsFrom?: number;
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
    cams[shot.id] = (shot.doc.cams ?? []).map((c) => ({
      f: resolveRef(c.f, beats),
      dur: c.dur,
      cut: c.cut,
      s: (f: number) => {
        const k = pushK(f, resolveRef(c.push.from, beats), c.push.rate, c.push.punch ?? 0, c.push.n ?? 35);
        const rest: Partial<Cam> = {};
        if (c.roll !== undefined) rest.roll = c.roll;
        return c.kind === "zoom" ? zoom(c.pos, c.look, c.fov, k, rest) : dolly(c.pos, c.look, k, { fov: c.fov, ...rest });
      },
    }));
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
    keyEnd: (id, f) => keyEndCore(id, f, cams),
    dofAt,
    focusAt,
    layersAt: (f) => layersCore(f, shots, doc.xfade ?? {}),
    shotAt,
  };
}
