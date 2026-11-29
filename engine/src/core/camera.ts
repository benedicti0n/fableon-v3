// Generic camera grammar: keyframed glides, push-ins, dolly/zoom helpers, impact kicks, DOF and layers.
// A film passes its own tables; nothing here knows about Pisa.
import { clamp01 } from "./math.ts";
export type V3 = [number, number, number];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type Shot = Partial<Cam> & { pos: V3; look: V3 };
export type FrameCamDoc = {
  kind: "frame";
  target: V3 | string;
  dist: number;
  az_deg: number;
  el_deg?: number;
  height?: number;
  fov: number;
  lookOffset?: V3;
  roll?: number;
  follow?: boolean;
  at?: number;
  push?: { from: number; rate: number; punch?: number; n?: number };
};
export type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot; frame?: FrameCamDoc };
export type Cams = Record<number, Key[]>;
export type Kick = [number, number];
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export type ShotRange = { id: number; a: number; b: number };
export type Xfade = Record<number, number>;

export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3,
  look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k,
  roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
export const run = (keys: Key[], f: number, frameAt?: (doc: FrameCamDoc, f: number) => Shot) => {
  const shotAt = (k: Key) => k.frame && frameAt ? frameAt(k.frame, f) : k.s(f);
  let cur = full(shotAt(keys[0]));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(shotAt(k)) : mix(cur, full(shotAt(k)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
export const secs = (f: number, fps = 30) => f / fps;
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for the first n frames */
export const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
export const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
export const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
export const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

export const parseFrameTarget = (target: string): { piece: string; anchor: string; args: number[] } | null => {
  const m = /^([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)(?:\(([-0-9., ]*)\))?$/.exec(target.trim());
  if (!m) return null;
  const args = m[3] ? m[3].split(",").map((x) => Number(x.trim())).filter((x) => Number.isFinite(x)) : [];
  return { piece: m[1], anchor: m[2], args };
};

/** Target-relative framing: aim at a point from `dist` metres at an azimuth and elevation
 *  (or an absolute camera height), then apply lookOffset/roll. Pure and testable. */
export const frameShot = (target: V3, dist: number, azDeg: number, elDeg: number | undefined,
                           height: number | undefined, fov: number, lookOffset: V3 = [0, 0, 0], roll = 0): Shot => {
  const az = (azDeg * Math.PI) / 180;
  let pos: V3;
  if (height !== undefined) {
    pos = [target[0] + Math.cos(az) * dist, height, target[2] + Math.sin(az) * dist];
  } else {
    const el = ((elDeg ?? 0) * Math.PI) / 180;
    const r = Math.cos(el) * dist;
    pos = [target[0] + Math.cos(az) * r, target[1] + Math.sin(el) * dist, target[2] + Math.sin(az) * r];
  }
  return { pos, look: [target[0] + lookOffset[0], target[1] + lookOffset[1], target[2] + lookOffset[2]], fov, roll };
};

/** impact kicks: the image offset flips sign every frame, decays to 0 in 7 f; plus a continuous shake (quake) */
export const kickAt = (f: number, kicks: Kick[], shake: (f: number) => number) => {
  let a = 0;
  for (const [f0, g] of kicks) {
    const n = Math.floor(f - f0 + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  const e = shake(f);
  if (e > 0) a += e * 1.1 * (Math.floor(f) % 2 ? -1 : 1) * (0.6 + 0.4 * Math.abs(Math.sin(f * 0.37) + Math.sin(f * 0.91)));
  return a;
};
export const camAt = (id: number, f: number, cams: Cams, kicks: Kick[], shake: (f: number) => number,
  frameAt?: (doc: FrameCamDoc, f: number) => Shot): Cam => {
  const c = run(cams[id], f, frameAt), a = kickAt(f, kicks, shake);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number, cams: Cams) => {
  let e = 0;
  for (const k of cams[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

/** lens: interpolate cInf and use the current key's focus function */
export const dofAt = (f: number, dof: Dof[]) => {
  if (!dof.length) return { cInf: 0.1, focus: undefined };
  let i = 0; while (i + 1 < dof.length && f >= dof[i + 1].f) i++;
  const d = dof[i], p = dof[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number, dof: Dof[], cam: (id: number, f: number) => Cam): V3 => {
  const d = dofAt(f, dof);
  return d.focus ? d.focus(f) : cam(id, f).look;
};

/** crossfade windows: [previous shot at 1, next shot fading in] around each shot's start */
export const layersAt = (f: number, shots: ShotRange[], xfade: Xfade): { id: number; alpha: number }[] => {
  for (const s of shots) {
    const x = xfade[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  const cur = shots.find((s) => f >= s.a && f < s.b) ?? shots[shots.length - 1];
  return [{ id: cur.id, alpha: 1 }];
};
