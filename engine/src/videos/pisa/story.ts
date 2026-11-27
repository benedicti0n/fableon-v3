// Timeline of the Pisa short ("टेढ़ी मीनार जिसे जंग ने बचाया", ~34 s): shots timed to the Hindi words
// (~/pisa-short/voice/words.json, 30 fps; every visual beat lands 0-3 frames before its word), the tower's story state
// (floors built, lean, the curved upper floors, the "what if" fall + rewind, the earthquake sway) and the camera
// grammar of the template: smootherstep glides, creeping push-ins on every hold, cuts on big jumps, flip kicks.
export const FPS = 30;
export const TOTAL = 1023; // voice.wav 34.096 s
export const D0 = 0; // ground level (m)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
const lerp = (a: number, b: number, u: number) => a + (b - a) * clamp01(u);
const span = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));

// ---------------- the tower ----------------
// 8 levels: 0 = ground floor (blind arcade), 1-6 = open galleries, 7 = belfry. Levels 0-2 were built before the
// war pause (the lean starts as level 2 completes); levels 3-7 after it, each tilted back toward vertical by CURVE_DEG
// (the "banana"). The lean (toward +x = screen right for the +z cameras) pivots on the base centre and the whole tower
// sinks so the high side stays flush: the low side disappears into the soft ground.
export const LEVEL_H = [10.5, 6.4, 6.4, 6.4, 6.4, 6.4, 6.4, 7.0];
export const R_BASE = 7.5;
export const LEAN_DEG = 4.6;
export const CURVE_DEG = 1.5;
export type TowerState = {
  built: number;   // levels complete (integer part) + progress of the level being built (fraction)
  lean: number;    // degrees toward +x
  curve: number;   // 0..1: post-pause levels tilt back by curve * CURVE_DEG each
  fall: number;    // degrees, the "what if": rotation about the low base edge
  sway: number;    // degrees, earthquake
  scaffold: number; // level index carrying the scaffold (-1 = none)
  decay: number;   // 0..1 the abandoned scaffold leaning over (100-year pause)
  weeds: number;   // 0..1
  era: "medieval" | "modern";
};

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type Crowd = "tourists" | "tourist1" | "site" | "builders" | "mud" | "lean" | "war" | "none" | "oldman" | "whatif" | "rebuild" | "banana" | "quake" | "ending";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; sunAz?: number; sunEl?: number; fog?: number };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 70, light: "day", crowd: "tourists", sunAz: 130 },          // L0 hook: tourists "holding up" the tower
  { id: 2, a: 70, b: 119, light: "day", crowd: "tourist1", sunAz: 130 },        // cut on "जंग" (72): one tourist, forced perspective
  { id: 3, a: 119, b: 209, light: "day", crowd: "site", sunAz: 120, fog: 3 }, // white flash, L1 "सन 1173 ... पीसा शहर": aerial of the site
  { id: 4, a: 209, b: 270, light: "day", crowd: "builders", sunAz: 130 },       // "नया घंटाघर बना रहा था" (212)
  { id: 5, a: 270, b: 314, light: "day", crowd: "mud", sunAz: 130 },            // L2 "पर मिट्टी नरम थी" (273): a builder sinks
  { id: 6, a: 314, b: 402, light: "day", crowd: "lean", sunAz: 130 },           // "दूसरी मंज़िल बनते ही" (317) ... "झुकने" (378)
  { id: 7, a: 402, b: 457, light: "day", crowd: "war", sunAz: 130 },            // L3 "तभी पीसा जंगों में" (405): soldiers march, builders follow
  { id: 8, a: 457, b: 505, light: "day", crowd: "none", sunAz: 130 },           // "और काम लगभग सौ साल रुका रहा" (460): time-lapse
  { id: 9, a: 505, b: 546, light: "golden", crowd: "none", sunAz: 150, sunEl: 11 },        //   ... dissolve to golden on "सौ साल" (503)
  { id: 10, a: 546, b: 626, light: "day", crowd: "oldman", sunAz: 130 },        // L4 "मिट्टी दबकर सख़्त" (549-629): the hammer bounces (603)
  { id: 11, a: 626, b: 703, light: "day", crowd: "whatif", sunAz: 130 },        // white flash: "जल्दी बनाते, तो मीनार गिर जाती" (629-697)
  { id: 12, a: 703, b: 791, light: "day", crowd: "rebuild", sunAz: 130 },       // L5 "फिर ऊपर की मंज़िलें" (706): floors stack, tilted back
  { id: 13, a: 791, b: 886, light: "day", crowd: "banana", sunAz: 130 },        // "इसलिए मीनार केले जैसी" (794-850): banana on "केले" (830)
  { id: 14, a: 886, b: 965, light: "day", crowd: "quake", sunAz: 130 },         // L6 "और वही नरम मिट्टी" (889) ... "भूकंपों" (949)
  { id: 15, a: 965, b: TOTAL, light: "golden", crowd: "ending", sunAz: 150, sunEl: 11 },   // "बचाती है" (968): tourists again, crane out
];
/** crossfades (frames) at time changes; white 4-frame flashes after the hook and into the "what if" */
export const XFADE: Record<number, number> = { 9: 12, 15: 10 };
export const FLASHES = [119, 626];

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// story beats (frames)
export const LEAN0 = 370, LEAN1 = 396;            // the lean starts just before "झुकने" (378)
export const HAMMER_HIT = 603;                    // "सख़्त" (605): the old builder's hammer bounces off the hard soil
export const STACK0 = 632, STACK1 = 662;          // "what if": floors stack fast
export const FALL0 = 664, IMPACT = 680;           // falls, hits the ground on "गिर" (682)
export const REW0 = 690, REW1 = 702;              // rewind
export const BANANA_AT = 827;                     // "केले" (830)
export const QUAKE0 = 929, QUAKE1 = 990;          // "आज इसे भूकंपों से" (932-966)
export const quakeEnv = (f: number) => (f < QUAKE0 || f > QUAKE1 ? 0 : smooth((f - QUAKE0) / 10) * (1 - smooth((f - (QUAKE1 - 22)) / 22)));

const MODERN: TowerState = { built: 8, lean: LEAN_DEG, curve: 1, fall: 0, sway: 0, scaffold: -1, decay: 0, weeds: 0, era: "modern" };
const MED = (built: number, lean: number, extra: Partial<TowerState> = {}): TowerState =>
  ({ built, lean, curve: 0, fall: 0, sway: 0, scaffold: built < 8 ? Math.floor(built) : -1, decay: 0, weeds: 0, era: "medieval", ...extra });
/** lean onset: eases in with a small overshoot and settles */
const leanOnset = (f: number) => {
  const u = span(f, LEAN0, LEAN1);
  return 4.2 * (easeOut(u) + 0.08 * Math.sin(Math.PI * u) * (u > 0.5 ? 1 : 0));
};
export const towerAt = (id: number, f: number): TowerState => {
  switch (id) {
    case 1: case 2: return MODERN;
    case 3: return MED(lerp(0.3, 0.72, span(f, 119, 209)), 0);
    case 4: return MED(lerp(0.78, 1.3, span(f, 209, 270)), 0, { scaffold: 0 }); // keep the level-0 scaffold in shot (no pop at 235)
    case 5: return MED(lerp(1.55, 1.9, span(f, 270, 314)), 0);
    case 6: return MED(lerp(2.2, 3.0, smooth(span(f, 316, 352))), leanOnset(f), { scaffold: 2 });
    case 7: return MED(3, 4.2, { scaffold: 2 });
    case 8: case 9: { const u = span(f, 457, 546); return MED(3, 4.2 + 0.4 * u, { scaffold: 2, decay: smooth(u * 1.2), weeds: smooth(u) }); }
    case 10: return MED(3, LEAN_DEG, { scaffold: -1, weeds: 0.7 });
    case 11: {
      if (f >= REW0) { // rewind: everything runs backwards to the abandoned stump
        const k = 1 - smooth(span(f, REW0, REW1));
        const built = 3 + 5 * k, lean = LEAN_DEG + 8 * k;
        return MED(built, lean, { scaffold: -1, fall: 86 * k, weeds: 1 });
      }
      const built = lerp(3, 8, span(f, STACK0, STACK1));
      const lean = LEAN_DEG + 1.6 * (built - 3);
      const tf = Math.max(0, f - FALL0) / FPS, fall = Math.min(86, 0.5 * 1500 * tf * tf * (1 + 0.6 * tf)); // accelerating topple
      return MED(built, lean, { scaffold: built < 8 ? Math.floor(built) : -1, fall: f >= IMPACT ? 86 : fall, weeds: 1 });
    }
    case 12: {
      const built = f < 772 ? lerp(3, 7, span(f, 708, 772)) : lerp(7, 8, span(f, 774, 790));
      return { ...MED(built, LEAN_DEG), curve: 1 };
    }
    case 13: return { ...MED(8, LEAN_DEG), curve: 1, scaffold: -1 };
    case 14: case 15: { const e = quakeEnv(f); return { ...MODERN, sway: 1.3 * e * Math.sin((2 * Math.PI * 0.8 * (f - QUAKE0)) / FPS) }; }
  }
  return MODERN;
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });

// tourist spots (shots 1, 2, 14, 15) and the people on the site
export const TOURIST1: V3 = [0.9, D0, 52.3];

const S1a = (f: number) => zoom([4, 1.5, 62], [1, 21, 0], 56, pushK(f, 0, 0.0022));
const S2a = (f: number) => zoom([0, 0.6, 55.6], [8, 14.5, 0], 64, pushK(f, 70, 0.0015, 0.004, 30), { roll: -0.02 });
const S3a = (f: number) => zoom([60, 48, 90], [-4, 4, 0], 42, pushK(f, 117, 0.0018));
const S3b = (f: number) => zoom([42, 30, 62], [-2, 4, 2], 42, pushK(f, 180, 0.0018, 0.005, 30));
const S4a = (f: number) => dolly([6.5, 1.5, 17.5], [1.0, 3.6, 9.8], pushK(f, 209, 0.0025), { fov: 50 });
const S5a = (f: number) => dolly([3.4, 1.45, 16.0], [1.7, 0.45, 12.1], pushK(f, 270, 0.002, 0.006, 30), { fov: 42 });
const S6a = (f: number) => zoom([0, 11, 60], [0, 11.5, 0], 40, pushK(f, 314, 0.0018));
const S7a = (f: number) => dolly([16, 2.6, 41], [0, 8, 6], pushK(f, 402, 0.0022), { fov: 46 });
const S8a = (f: number) => zoom([-13, 3.2, 46], [0, 11, 0], 42, pushK(f, 457, 0.0016));
const S10a = (f: number) => dolly([4.4, 0.9, 14.8], [1.3, 0.6, 9.7], pushK(f, 546, 0.002, 0.006, 30), { fov: 38 });
const S11a = (f: number) => zoom([10, 22, 95], [12, 22, 0], 50, pushK(f, 626, 0.0015));
const S12a = (f: number) => zoom([0, 12, 72], [0, 15, 0], 46, pushK(f, 703, 0.0015));
const S12b = (f: number) => zoom([0, 30, 88], [0, 33, 0], 46, pushK(f, 760, 0.0015));
const S13a = (f: number) => zoom([8, 2.2, 76], [2, 26, 0], 52, pushK(f, 791, 0.0018, 0.005, 30));
const S14a = (f: number) => zoom([-7, 1.6, 62], [1, 19, 0], 56, pushK(f, 886, 0.002));
const S15a = (f: number) => zoom([-7, 1.6, 62], [1, 19, 0], 56, pushK(f, 886, 0.002));
const S15b = (f: number) => zoom([40, 46, 96], [-2, 18, 0], 48, pushK(f, 1000, 0.001));

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }],
  2: [{ f: 70, s: S2a }],
  3: [{ f: 117, s: S3a }, { f: 180, dur: 26, s: S3b }], // glide centred on "पीसा" (184-195)
  4: [{ f: 209, s: S4a }],
  5: [{ f: 270, s: S5a }],
  6: [{ f: 314, s: S6a }, { f: LEAN0, dur: 26, s: rolled(S6a, -0.05) }], // the camera rolls with the lean
  7: [{ f: 402, s: S7a }],
  8: [{ f: 457, s: S8a }],
  10: [{ f: 546, s: S10a }],
  11: [{ f: 626, s: S11a }],
  12: [{ f: 703, s: S12a }, { f: 724, dur: 48, s: S12b }], // crane up with the new floors
  13: [{ f: 791, s: S13a }],
  14: [{ f: 886, s: S14a }],
  15: [{ f: 955, s: S15a }, { f: 978, dur: 45, s: S15b }], // crane out over the piazza to the end
};
CAMS[9] = CAMS[8];

// impact kicks: the image offset flips sign every frame, decays to 0 in 7 f
const KICKS: [number, number][] = [[LEAN0 + 2, 0.7], [LEAN1 - 4, 0.4], [427, 0.5], [HAMMER_HIT, 0.6], [IMPACT, 1.8]];
export const kickAt = (f: number) => {
  let a = 0;
  for (const [f0, g] of KICKS) {
    const n = Math.floor(f - f0 + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  // earthquake: a continuous flip shake with a slow random envelope (ground motion), plus small rolls
  const e = quakeEnv(f);
  if (e > 0) a += e * 1.1 * (Math.floor(f) % 2 ? -1 : 1) * (0.6 + 0.4 * Math.abs(Math.sin(f * 0.37) + Math.sin(f * 0.91)));
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(f);
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};

// ---------------- lens ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 0 },                                         // tourists + tower: both must read
  { f: 70, cInf: 5, focus: () => [TOURIST1[0], 1.6, TOURIST1[2]] }, // close tourist sharp, the tower a touch soft
  { f: 119, cInf: 0 },                                       // aerial
  { f: 209, cInf: 10 },                                      // builders MS, focus = look
  { f: 270, cInf: 14, focus: () => [1.7, 0.6, 12.1] },        // the sinking builder
  { f: 314, cInf: 0 },                                       // side view, war, pause
  { f: 546, cInf: 14, focus: () => [1.4, 1.1, 9.9] },         // the old builder at the base
  { f: 626, cInf: 0 },                                       // what if, rebuild, banana, quake, ending
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export { T as secs };
