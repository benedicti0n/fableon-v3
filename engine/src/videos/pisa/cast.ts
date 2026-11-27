// Pisa cast as lit flat sprites in the 3D world (the template's card machinery, new staging below).
// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, fxBurst, fxStars, fxCreak, fxShadow, fxContact, fxPuff, fxBanana, fxMud, fxDrops, fxCracks, fxDust,
  BUILDER, OLDMAN, MEDSOLDIER, TOURIST, Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, D0, SHOTS, V3, smooth, clamp01, TOURIST1, LEAN0, HAMMER_HIT, IMPACT, REW0, REW1, BANANA_AT, QUAKE0, quakeEnv, TowerState, camAt, LEVEL_H,
} from "./story";
import { NOINK } from "../../core/ink";
import { cardShade, blobMaterial, CARD_K } from "../../core/cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const BUILDERS = [0, 1, 2, 3, 4].map((v) => BUILDER(v));
const SOLDIERS = [0, 1, 2, 3].map((v) => MEDSOLDIER(v));
const TOURISTS = [0, 1, 2, 3, 4, 5, 6, 7].map((v) => TOURIST(v));
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

// ---------------- Pisa staging ----------------
export type Stage = { places: Place[]; fx: FxPlace[] };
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

export const stage = (id: number, f: number, tw: TowerState, cam: CamInfo, pt: TowerPt): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1], t = f / FPS;
  LNAME = s.light;
  findSun(cam, SUN);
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
export { FPS };
