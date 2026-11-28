import { Pen, fxBurst, fxStars, fxCreak, fxPuff, fxBanana, fxMud, fxDrops, fxCracks, fxDust, BUILDER, OLDMAN, MEDSOLDIER, TOURIST, Outfit, Expr, FrontOpts, SideOpts } from "../../core/toon";
import { CamInfo, Stage, FxPlace, Who, person, blob, setLight, prepareLight, hh, q, lidAt, viewOf } from "../../core/cards";
import { FPS, D0, SHOTS, V3, smooth, clamp01, TOURIST1, LEAN0, HAMMER_HIT, IMPACT, REW0, REW1, BANANA_AT, QUAKE0, quakeEnv, TowerState, camAt, LEVEL_H } from "./story";

const BUILDERS = [0, 1, 2, 3, 4].map((v) => BUILDER(v));
const SOLDIERS = [0, 1, 2, 3].map((v) => MEDSOLDIER(v));
const TOURISTS = [0, 1, 2, 3, 4, 5, 6, 7].map((v) => TOURIST(v));

// Pisa staging: tourists, builders, the war march, the old builder, the "what if" and the quake.
/** world point of a spot on the tower (level, local x, y, z) as the tower stands at this frame (world.ts) */
export type TowerPt = (level: number, x: number, y: number, z: number) => V3;
const W = (i: number, o: Outfit, key: string): Who => ({ i, o, okey: key });
/** hammer cycle 0 raised .. 1 struck: quick strike, slow lift */
const hammer = (t: number, rate: number, off: number) => { const u = (t * rate + off) % 1; return q(u < 0.22 ? u / 0.22 : 1 - (u - 0.22) / 0.78, 30); };

// tourists on the lawn in front of the tower (+z side): [x, z, hold arm (-1 / 1 / 0 = none), variant]
const TSPOTS: [number, number, number, number][] = [
  [-4.6, 43.2, 1, 0], [-2.4, 45.6, 1, 1], [-0.6, 42.4, 0, 2], [1.6, 44.8, -1, 3], [3.4, 42.0, -1, 4], [5.4, 45.2, 0, 5], [-6.4, 46.4, 0, 6], [7.2, 43.0, -1, 7],
];
const tourists = (cam: CamInfo, f: number, out: Stage, mood: "pose" | "quake" | "relief") => {
  const t = f / FPS, e = quakeEnv(f);
  TSPOTS.forEach(([x, z, hold, v], i) => {
    const shaken = mood === "quake" && f >= QUAKE0 + 3;
    const expr: Expr = shaken ? (["shock", "nervous", "shock", "nervous"] as Expr[])[i % 4] : (["grin", "smile", "laugh", "smile_closed"] as Expr[])[i % 4];
    const tilt = shaken ? q(7 * e * Math.sin(f * 0.9 + i * 1.7), 2) : hold ? -4 * hold : 0;
    const fo: FrontOpts = { mode: "stand", expr, hold: hold && !shaken ? hold : undefined, wave: !hold && !shaken && i % 2 === 0 ? q(Math.sin(t * 6 + i), 10) : undefined, tilt, blink: lidAt(t, i + 300) };
    const hop = shaken ? Math.max(0, Math.sin(f * 0.8 + i)) * 0.08 * e : 0;
    out.places.push(person(cam, W(i + 300, TOURISTS[v], `t${v}`), x, D0 + hop, z, { side: false, mirror: false }, fo, {}));
    blob(out, x, D0, z);
  });
};
/** the forced-perspective tourist close to the lens (shot 2) */
const tourist1 = (cam: CamInfo, f: number, out: Stage) => {
  const t = f / FPS, [x, y, z] = TOURIST1;
  const fo: FrontOpts = { mode: "stand", expr: f < 92 ? "grin" : "laugh", hold: -1, tilt: 5, blink: lidAt(t, 333), facing: -1 };
  out.places.push(person(cam, W(333, TOURISTS[1], "t1"), x, y, z, { side: false, mirror: false }, fo, {}));
  blob(out, x, y, z);
};

// builders around the base: ground crew in front (+z) and a crew on the scaffold of the level being built
const ground = (cam: CamInfo, f: number, out: Stage, spots: [number, number][], scale = 1) => {
  const t = f / FPS;
  spots.forEach(([x, z], i) => {
    const swing = i % 3 !== 1;
    const fo: FrontOpts = { mode: "stand", expr: (["neutral", "smile_closed", "stern"] as Expr[])[i % 3], prop: swing ? ["hammer", hammer(t, 1.3, hh(i, 4))] : null, blink: lidAt(t, i + 100), facing: x > 0 ? -1 : 1 };
    out.places.push(person(cam, W(i + 100, BUILDERS[i % 5], `b${i % 5}`), x, D0, z, { side: false, mirror: false }, fo, {}, scale));
    blob(out, x, D0, z, scale);
  });
};
const scaffoldCrew = (cam: CamInfo, f: number, out: Stage, tw: TowerState, pt: TowerPt, n: number, exprAt: (i: number) => Expr, work = true) => {
  const lvl = Math.max(0, Math.min(7, Math.floor(tw.built)));
  const top = LEVEL_H[lvl] * clamp01(tw.built - lvl), r = lvl === 7 ? 6.0 : 8.3, t = f / FPS;
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i - (n - 1) / 2) * 0.42; // around the +z face
    const [x, y, z] = pt(lvl, r * Math.cos(a), Math.max(0.2, top - 0.15), r * Math.sin(a));
    const fo: FrontOpts = { mode: "stand", expr: exprAt(i), prop: work && i % 2 === 0 ? ["hammer", hammer(t, 1.4, hh(i, 7))] : null, blink: lidAt(t, i + 150) };
    out.places.push(person(cam, W(i + 150, BUILDERS[(i + 2) % 5], `b${(i + 2) % 5}`), x, y, z, { side: false, mirror: false }, fo, {}));
  }
};
const fxAt = (out: Stage, key: string, cw: number, ch: number, draw: (p: Pen) => void, x: number, y: number, z: number, w: number, h: number, extra: Partial<FxPlace> = {}) =>
  out.fx.push({ key, cw, ch, draw, x, y, z, w, h, ...extra });

export const stage = (id: number, f: number, tw: TowerState, cam: CamInfo, pt: TowerPt, fps = 30): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], t = f / fps;
  setLight(s.light);
  prepareLight(cam);
  switch (s.crowd) {
    case "tourists": case "ending": tourists(cam, f, out, s.crowd === "ending" ? "relief" : "pose"); break;
    case "quake": tourists(cam, f, out, "quake"); break;
    case "tourist1": tourist1(cam, f, out); break;
    case "site": {
      ground(cam, f, out, [[-6, 12], [4, 11.5], [9, 9], [-10, 7], [1, 14], [12, 3], [-12, -2]]);
      scaffoldCrew(cam, f, out, tw, pt, 4, () => "neutral");
      break;
    }
    case "builders": {
      ground(cam, f, out, [[1.6, 10.6], [-1.9, 10.2], [3.9, 9.6], [-4.2, 9.4]]);
      scaffoldCrew(cam, f, out, tw, pt, 3, (i) => (i === 1 ? "smile_closed" : "neutral"));
      break;
    }
    case "mud": {
      // "नरम" (295): his feet go into the soft ground (the card sinks below the lawn, which hides it)
      const sink = 0.75 * smooth((f - 287) / 16), shocked = f >= 292;
      const fo: FrontOpts = { mode: "stand", expr: shocked ? "shock" : "neutral", prop: shocked ? null : ["hammer", hammer(t, 1.3, 0.3)], blink: lidAt(t, 120), facing: -1, tilt: shocked ? 3 : 0 };
      out.places.push(person(cam, W(120, BUILDERS[0], "b0"), 1.7, D0 - sink, 12.1, { side: false, mirror: false }, fo, {}));
      fxAt(out, "mud", 400, 260, fxMud, 1.7, D0 + 0.03, 12.15, 2.2, 1.4, { flat: true });
      if (f >= 287 && f < 300) { const u = q((f - 287) / 13, 15); fxAt(out, `mudpuff${u}`, 300, 300, (p) => fxPuff(p, u), 1.7, D0 + 0.35, 12.3, 1.2, 1.2, { soft: true }); }
      const fo2: FrontOpts = { mode: "stand", expr: f >= 297 ? "nervous" : "smile_closed", blink: lidAt(t, 121), facing: 1, look: f >= 297 ? 1 : 0 };
      out.places.push(person(cam, W(121, BUILDERS[3], "b3"), -0.4, D0, 10.9, { side: false, mirror: false }, fo2, {}));
      blob(out, -0.4, D0, 10.9);
      break;
    }
    case "lean": {
      scaffoldCrew(cam, f, out, tw, pt, 3, () => (f >= LEAN0 + 4 ? "shock" : "neutral"), f < LEAN0);
      ground(cam, f, out, [[-3.5, 13], [4.5, 12.5]]);
      if (f >= LEAN0 && f < LEAN0 + 30) {
        const [x, y, z] = pt(0, 7.6, 1.2, 1.5);
        fxAt(out, `creak${q((f - LEAN0) / 30, 10)}`, 300, 300, (p) => fxCreak(p, (f - LEAN0) / 30), x + 0.8, y, z + 2, 2.4, 2.4);
      }
      break;
    }
    case "war": {
      // two files of soldiers marching across (+x), 2 steps/s; builders drop their tools and follow
      for (let i = 0; i < 16; i++) {
        const row = i >> 1, file = i & 1, x = 5 + (f - 402) * (1.84 / FPS) - row * 1.6 - (file ? 0.4 : 0), z = 17.2 + file * 1.5;
        const phase = q((t * 1.0 + 0.5 * (row % 2)) % 1, 30), view = viewOf(cam, x, z, 1, 0);
        const so: SideOpts = { mode: "march", phase, expr: "stern", stomp: 1, stride: 0.9 * view.fs };
        const fo: FrontOpts = { mode: "march", phase, expr: "stern" };
        out.places.push(person(cam, W(i + 400, SOLDIERS[(i * 3) % 4], `m${(i * 3) % 4}`), x, D0, z, view, fo, so));
        blob(out, x, D0, z);
      }
      [[1.4, 11.2], [-2.6, 10.6], [3.8, 10.2]].forEach(([x0, z0], i) => {
        const go = Math.max(0, f - 436 - i * 4), x = x0 + go * (1.9 / FPS);
        const view = go > 0 ? viewOf(cam, x, z0, 1, 0) : { side: false, mirror: false, fs: 1 };
        const phase = q((go / FPS) * 1.2 % 1, 30);
        const fo: FrontOpts = { mode: "stand", expr: f >= 426 ? "shock" : "neutral", prop: f < 426 ? ["hammer", hammer(t, 1.3, i * 0.3)] : null, blink: lidAt(t, i + 410), look: f >= 426 ? 1 : 0 };
        const so: SideOpts = { mode: "march", phase, expr: "nervous", stomp: 0.6, stride: 0.8 * view.fs };
        out.places.push(person(cam, W(i + 410, BUILDERS[i], `b${i}`), x, D0, z0, view, fo, so));
        blob(out, x, D0, z0);
      });
      break;
    }
    case "oldman": {
      // a hundred years later: water squeezed out, the ground dries hard, the hammer bounces off it ("सख़्त" 605)
      const k = f < HAMMER_HIT - 14 ? 0 : f < HAMMER_HIT ? q((f - (HAMMER_HIT - 14)) / 14, 14) : Math.max(0.15, 1 - (f - HAMMER_HIT) / 6);
      const dazed = f >= HAMMER_HIT + 4;
      const fo: FrontOpts = { mode: "stand", expr: dazed ? "dazed" : "stern", prop: ["hammer", q(k, 14)], blink: lidAt(t, 500), facing: -1, tilt: dazed ? q(4 * Math.sin((f - HAMMER_HIT) * 0.4), 2) : 0 };
      out.places.push(person(cam, W(500, OLDMAN, "old"), 1.5, D0, 9.95, { side: false, mirror: false }, fo, {}));
      blob(out, 1.5, D0, 9.95);
      const ck = clamp01((f - 556) / 46);
      fxAt(out, `cracks${q(ck, 12)}`, 600, 600, (p) => fxCracks(p, q(ck, 12)), 0.6, D0 + 0.03, 9.4, 3.4, 3.4, { flat: true }); // over the dirt ring (0.014)
      for (const [x0, z0, f0] of [[0.2, 8.9, 552], [2.4, 9.1, 566], [-0.8, 9.4, 578]] as const) if (f >= f0 && f < f0 + 20) {
        const u = q((f - f0) / 20, 20);
        fxAt(out, `drops${u}`, 400, 300, (p) => fxDrops(p, u), x0, D0 + 0.3, z0, 0.9, 0.7);
      }
      if (f >= HAMMER_HIT && f < HAMMER_HIT + 6) { const u = q((f - HAMMER_HIT) / 6, 6); fxAt(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u), 1.95, D0 + 0.15, 10.2, 0.9, 0.9); } // under the hammer (his right = screen right)
      if (dazed) { const u = q(((f - HAMMER_HIT) / 20) % 1, 20); fxAt(out, `stars${u}`, 420, 210, (p) => fxStars(p, u), 1.5, D0 + 1.85, 9.95, 0.8, 0.4); }
      break;
    }
    case "whatif": {
      if (f >= IMPACT && f < REW1) {
        // dust cloud where the tower lands (runs backwards during the rewind)
        const u = f < REW0 ? q((f - IMPACT) / 14, 14) : q(Math.max(0, 1 - (f - REW0) / (REW1 - REW0)) * 0.9, 14);
        if (u > 0) fxAt(out, `dust${u}`, 600, 400, (p) => fxDust(p, u), 19, D0 + 13, 12, 40, 27, { soft: true }); // puffs sit at canvas y ~330 -> ~4 m up; inside the frame
      }
      break;
    }
    case "rebuild": scaffoldCrew(cam, f, out, tw, pt, 3, (i) => (i === 1 ? "smile_closed" : "stern")); break;
    case "banana": {
      if (f >= BANANA_AT) {
        // pops in beside the tower, the same height on screen, leaning like it
        const c = camAt(id, f), u = clamp01((f - BANANA_AT) / 7), pop = q(u < 1 ? 0.2 + 0.9 * u + 0.15 * Math.sin(Math.PI * u) : 1, 30);
        const P = c.pos, L = c.look, dx = L[0] - P[0], dy = L[1] - P[1], dz = L[2] - P[2], len = Math.hypot(dx, dy, dz);
        // screen-locked: 8 m in front of the lens, 1.3 m right of the axis (the free sky right of the tower), 3.6 m tall
        const dist = 8, hz = Math.hypot(dx, dz), right = [-dz / hz, 0, dx / hz];
        const x = P[0] + (dx / len) * dist + right[0] * 1.3, y = P[1] + (dy / len) * dist + 0.2, z = P[2] + (dz / len) * dist + right[2] * 1.3;
        fxAt(out, "banana", 300, 900, fxBanana, x, y, z, 1.2 * pop, 3.6 * pop, { rot: -0.03 });
      }
      break;
    }
  }
  return out;
};
