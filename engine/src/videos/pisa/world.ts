// The Piazza in Pisa as one scene: the Pisa pieces (piazza, cathedral, baptistery, houses, the tower) on
// top of the reusable core FilmWorld. update(id, f, camera) is a pure function of shot + frame.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, quad, tri, Kit, Ray, kitClone, house, prop, setSight } from "../../core/build";
import { ctex, rep, roofHD, grassHD, cobbleHD, stoneHD, beam, brick, rng } from "../../core/paint";
import { LIGHTS } from "../../core/lights";
import { FilmWorld } from "../../core/FilmWorld";
import { stage } from "./staging";
import { Cam, D0, SHOTS, TowerState, camAt, towerAt, LEVEL_H, R_BASE, CURVE_DEG, V3 } from "./story";

// ---------------- assets (Kenney CC0 kit, optional: vegetation is procedural) ----------------
const KENNEY = ["cart", "lantern"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};


// ---------------- painted marble ----------------
const MARBLE = "#efe7d6", MARBLE_DK = "#d9cfbb", VEIN = "#c9c0b0";
/** warm white marble ashlar: courses every 64 px, faint grey veins, soft block joints (1024 px = 8 m) */
const marbleTex = () => ctex("marbleHD", 1024, 1024, (g, r) => {
  g.fillStyle = MARBLE; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 64) {
    let x = -r() * 160;
    while (x < 1024) {
      const w = 110 + r() * 150, t = r();
      g.fillStyle = t < 0.3 ? "#f3ece0" : t < 0.6 ? "#ebe2d0" : "#e7ddca"; g.fillRect(x + 2, y + 2, w - 3, 61);
      x += w;
      g.fillStyle = MARBLE_DK; g.fillRect(x - 1, y, 2, 64);
    }
    g.fillStyle = MARBLE_DK; g.fillRect(0, y, 1024, 2);
  }
  g.strokeStyle = VEIN; g.lineWidth = 1.5; g.globalAlpha = 0.5;
  for (let i = 0; i < 26; i++) { g.beginPath(); let x = r() * 1024, y = r() * 1024; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 120; y += r() * 60; g.lineTo(x, y); } g.stroke(); }
  g.globalAlpha = 1;
});
/** one gallery level's arcade around the full circumference: n arches; columns, archivolts and the balustrade band opaque,
 *  the openings transparent (alphaTest), so the ink pass draws every arch against the core behind it */
const arcadeTex = (key: string, n: number, W = 4096, H = 640) => ctex(key, W, H, (g) => {
  const cw = W / n, top = 0.16 * H, bal = 0.86 * H, colW = cw * 0.2, rArch = (cw - colW) / 2, spring = top + 0.04 * H + rArch;
  g.fillStyle = MARBLE; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * cw;
    g.beginPath(); g.moveTo(cx - rArch, bal); g.lineTo(cx - rArch, spring); g.arc(cx, spring, rArch, Math.PI, 0); g.lineTo(cx + rArch, bal); g.closePath(); g.fill();
  }
  g.globalCompositeOperation = "source-over";
  g.strokeStyle = MARBLE_DK; g.lineWidth = 6;
  for (let i = 0; i < n; i++) { // archivolt rings + capitals
    const cx = (i + 0.5) * cw;
    g.beginPath(); g.arc(cx, spring, rArch + 10, Math.PI, 0); g.stroke();
    g.fillStyle = MARBLE_DK; g.fillRect(i * cw - colW * 0.65, spring - 14, colW * 1.3, 14);
  }
  g.fillStyle = MARBLE_DK; g.fillRect(0, top - 6, W, 8); g.fillRect(0, bal, W, 6);
  g.fillStyle = "#e6ddca"; g.fillRect(0, bal + 6, W, H - bal - 6);
});
/** ground floor: blind arcade of tall arches (recess painted darker), opaque */
const blindTex = () => ctex("blindArcade", 4096, 1024, (g) => {
  const n = 15, cw = 4096 / n, colW = cw * 0.16, rA = (cw - colW) / 2, spring = 0.32 * 1024, base = 0.94 * 1024;
  g.fillStyle = MARBLE; g.fillRect(0, 0, 4096, 1024);
  for (let i = 0; i < n; i++) {
    const cx = (i + 0.5) * cw;
    g.beginPath(); g.moveTo(cx - rA, base); g.lineTo(cx - rA, spring); g.arc(cx, spring, rA, Math.PI, 0); g.lineTo(cx + rA, base); g.closePath();
    g.fillStyle = "#ddd2bd"; g.fill(); g.strokeStyle = "#b9ae9a"; g.lineWidth = 8; g.stroke();
    g.beginPath(); g.arc(cx, spring, rA + 14, Math.PI, 0); g.strokeStyle = MARBLE_DK; g.lineWidth = 10; g.stroke();
    // lozenge inlay + a door on the front arch
    g.fillStyle = "#c7bba5"; g.beginPath(); g.moveTo(cx, spring - 60); g.lineTo(cx + 34, spring - 26); g.lineTo(cx, spring + 8); g.lineTo(cx - 34, spring - 26); g.closePath(); g.fill();
  }
  g.fillStyle = MARBLE_DK; g.fillRect(0, base, 4096, 1024 - base);
});
/** striped cathedral marble with a blind arcade row (8 m tile) */
const duomoTex = () => ctex("duomoWall", 1024, 1024, (g) => {
  g.fillStyle = "#efe7d6"; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 96) { g.fillStyle = "#b9b4ae"; g.fillRect(0, y, 1024, 22); }
  for (let i = 0; i < 4; i++) {
    const cx = 128 + i * 256;
    g.beginPath(); g.moveTo(cx - 90, 900); g.lineTo(cx - 90, 520); g.arc(cx, 520, 90, Math.PI, 0); g.lineTo(cx + 90, 900); g.closePath();
    g.fillStyle = "#ddd3c1"; g.fill(); g.strokeStyle = "#a9a39b"; g.lineWidth = 10; g.stroke();
    g.fillStyle = "#3b4150"; g.fillRect(cx - 26, 600, 52, 120);
  }
});
const dirtTex = () => ctex("siteDirt", 1024, 1024, (g, r) => {
  g.fillStyle = "#b9966a"; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? "#a8855c" : "#c7a677"; const s = 4 + r() * 14; g.fillRect(r() * 1024, r() * 1024, s, s * 0.7); }
});

/** tube (open cylinder) with rows ordered bottom -> top, so drawRange can reveal it course by course */
const tube = (r: number, h: number, radial = 64, rows = 24, uRep = 1, vRep = 1) => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= radial; i++) {
    const a = (i / radial) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    pos.push(r * x, (h * j) / rows, r * z); nor.push(x, 0, z); uv.push((i / radial) * uRep, (j / rows) * vRep);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < radial; i++) {
    const a = j * (radial + 1) + i, b = a + 1, c = a + radial + 1, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  (g.userData as { rows: number; radial: number }).rows = rows; (g.userData as { rows: number; radial: number }).radial = radial;
  return g;
};
const ringUp = (r0: number, r1: number, y: number, seg = 64) => { const g = new THREE.RingGeometry(r0, r1, seg, 1); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };
const disc = (r0: number, h: number, y: number, seg = 64) => new THREE.CylinderGeometry(r0, r0, h, seg, 1).translate(0, y + h / 2, 0);

type Level = { g: THREE.Group; reveal: THREE.Mesh[]; whole: THREE.Object3D[]; scaffold: THREE.Group };

/** every lens position of the film looking at its subject (houses there are left out) */
const sightLines = (camAtFn: (id: number, f: number) => Cam = camAt): Ray[] => {
  const out: Ray[] = [];
  for (const s of SHOTS) for (let f = s.a - 8; f < s.b + 8; f += 3) {
    const c = camAtFn(s.id, Math.max(0, f)), o = V(...c.pos), look = V(...c.look);
    const fw = look.clone().sub(o), len = fw.length();
    fw.normalize();
    const rt = fw.clone().cross(V(0, 1, 0)).normalize(), up = rt.clone().cross(fw);
    const ty = Math.tan((c.fov * Math.PI) / 360), tx = ty * (9 / 16);
    for (const [sx, sy] of [[0, 0], [-0.6, 0], [0.6, 0], [0, 0.6], [0, -0.4]])
      out.push({ o, d: fw.clone().addScaledVector(rt, sx * tx).addScaledVector(up, sy * ty), len, core: sx === 0 && sy === 0 });
  }
  return out;
};

export type WorldOptions = {
  camAt?: (id: number, f: number) => Cam;
  stateAt?: (id: number, f: number) => TowerState;
  stage?: typeof stage;
};

export class World extends FilmWorld {
  private opts: WorldOptions;
  private fallPivot = new THREE.Group(); private fallChild = new THREE.Group(); private leanG = new THREE.Group();
  private levels: Level[] = [];
  private site = new THREE.Group(); private modern = new THREE.Group();
  private weeds: { o: THREE.Object3D }[] = [];

  constructor(kit: Kit, opts: WorldOptions = {}) {
    super();
    this.opts = opts;
    const R = this.root;

    // ---- ground + town (static batch) ----
    setSight(sightLines(this.opts.camAt ?? camAt));
    const b = new Batch(), r = rng(1173);
    const grass = lam("grassHD", () => ({ map: grassHD() })), cob = lam("cobbleHD", () => ({ map: cobbleHD() }));
    const marble = lam("marble", () => ({ map: rep(marbleTex(), 1, 1) })), lead = lam("roofLead", () => ({ map: roofHD("#8f97a8", true), side: THREE.DoubleSide }));
    const duomo = lam("duomo", () => ({ map: duomoTex() })), tile = lam("roofTile", () => ({ map: roofHD("#c9775a"), side: THREE.DoubleSide }));
    const brickM = lam("cityWall", () => ({ map: rep(brick(), 1, 1) }));
    const plane = (x0: number, x1: number, z0: number, z1: number, u: number, v: number, y = 0) => quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), u, v);
    b.add(plane(-900, 900, -900, 900, 450, 450), grass);
    // cobbles float 3 cm over the lawn with a depth offset: at 0.6 m lens height (shot 2) 1.2 cm z-fought into grass on some frames
    Object.assign(cob, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    b.add(plane(-200, 200, 86, 98, 100, 3, 0.03), cob);            // street in front of the south row
    b.add(plane(-3, 3, 17.5, 86, 1.5, 17.1, 0.03), cob);           // path from the street to the tower (starts outside the 17 m site ring)
    // cathedral: nave + aisles + transept + apse + dome (white marble with grey stripes, lead roofs)
    const box = (x0: number, x1: number, z0: number, z1: number, h: number, m: THREE.Material, tileM = 8) => b.add(boxGeo(V(x0, 0, z0), V(x1, h, z1), tileM), m);
    const gable = (x0: number, x1: number, z0: number, z1: number, h: number, rh: number, alongX: boolean) => {
      if (alongX) {
        const zm = (z0 + z1) / 2;
        b.add(quad(V(x0, h, z1 + 0.6), V(x1, h, z1 + 0.6), V(x1, h + rh, zm), V(x0, h + rh, zm), (x1 - x0) / 4, 3), lead);
        b.add(quad(V(x1, h, z0 - 0.6), V(x0, h, z0 - 0.6), V(x0, h + rh, zm), V(x1, h + rh, zm), (x1 - x0) / 4, 3), lead);
        b.add(tri(V(x0, h, z0), V(x0, h, z1), V(x0, h + rh, zm)), duomo); b.add(tri(V(x1, h, z1), V(x1, h, z0), V(x1, h + rh, zm)), duomo);
      } else {
        const xm = (x0 + x1) / 2;
        b.add(quad(V(x1 + 0.6, h, z1), V(x1 + 0.6, h, z0), V(xm, h + rh, z0), V(xm, h + rh, z1), (z1 - z0) / 4, 3), lead);
        b.add(quad(V(x0 - 0.6, h, z0), V(x0 - 0.6, h, z1), V(xm, h + rh, z1), V(xm, h + rh, z0), (z1 - z0) / 4, 3), lead);
        b.add(tri(V(x1, h, z0), V(x0, h, z0), V(xm, h + rh, z0)), duomo); b.add(tri(V(x0, h, z1), V(x1, h, z1), V(xm, h + rh, z1)), duomo);
      }
    };
    box(-128, -52, -9, 9, 24, duomo); gable(-128, -52, -9, 9, 24, 6, true);
    for (const s of [-1, 1]) { box(-128, -52, s < 0 ? -17 : 9, s < 0 ? -9 : 17, 14, duomo); }
    box(-92, -76, -36, 36, 21, duomo); gable(-92, -76, -36, 36, 21, 5.5, false);
    b.add(new THREE.CylinderGeometry(9, 9, 20, 32, 1, false, 0, Math.PI).translate(0, 10, 0), duomo, new THREE.Matrix4().makeTranslation(-52, 0, 0));
    b.add(new THREE.SphereGeometry(9, 32, 12, 0, Math.PI, 0, Math.PI / 2), lead, new THREE.Matrix4().makeTranslation(-52, 20, 0));
    b.add(new THREE.CylinderGeometry(8.5, 8.5, 5, 32).translate(0, 2.5, 0), duomo, new THREE.Matrix4().makeTranslation(-84, 24, 0));
    b.add(new THREE.SphereGeometry(8.6, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), lead, new THREE.Matrix4().compose(V(-84, 29, 0), new THREE.Quaternion(), V(1, 1.15, 1)));
    b.add(new THREE.CylinderGeometry(1.2, 1.6, 3, 12).translate(0, 1.5, 0), marble, new THREE.Matrix4().makeTranslation(-84, 38.8, 0));
    // baptistery (round, domed) and the long wall building behind
    b.add(new THREE.CylinderGeometry(17, 17, 26, 48, 1).translate(0, 13, 0), duomo, new THREE.Matrix4().makeTranslation(-175, 0, 0));
    b.add(new THREE.ConeGeometry(14, 16, 48).translate(0, 8, 0), lead, new THREE.Matrix4().makeTranslation(-175, 26, 0));
    b.add(new THREE.SphereGeometry(8, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lead, new THREE.Matrix4().makeTranslation(-175, 36, 0));
    box(-200, -40, -62, -48, 11, duomo); gable(-200, -40, -62, -48, 11, 3.5, true);
    // city wall with merlons, north of everything
    b.add(boxGeo(V(-320, 0, -94), V(220, 11, -90), 4), brickM);
    for (let x = -318; x < 218; x += 3.2) b.add(boxGeo(V(x, 11, -94), V(x + 1.7, 12.6, -90), 4), brickM);
    // Italian houses ringing the piazza (warm ochre / cream / sandstone, terracotta roofs; never timber-framed)
    const ST = [0, 1, 4, 6], pick = <T,>(a: T[]) => a[Math.floor(r() * a.length) % a.length];
    for (const [zf, yaw] of [[104, Math.PI], [124, 0], [140, Math.PI]] as const) {
      let x = -210 + r() * 6;
      while (x < 210) { const w = pick([8, 10, 12]), h = pick([9.8, 11.2, 12.6]); if (r() > 0.08) house(b, x + w / 2, zf, yaw, w, 10, h, pick(ST)); x += w + (r() < 0.2 ? 3 : 0.3); }
    }
    for (const [xf, yaw] of [[96, -Math.PI / 2], [118, Math.PI / 2], [-226, Math.PI / 2]] as const) {
      let z = -80 + r() * 6;
      while (z < 92) { const w = pick([8, 10, 12]), h = pick([9.8, 11.2, 12.6]); house(b, xf, z + w / 2, yaw, w, 10, h, pick(ST)); z += w + (r() < 0.2 ? 3 : 0.3); }
    }
    for (let i = 0; i < 70; i++) { // the town beyond: scattered blocks
      const x = (r() - 0.5) * 700, z = r() < 0.5 ? 160 + r() * 260 : -130 - r() * 240;
      house(b, x, z, pick([0, Math.PI / 2, Math.PI]), pick([8, 10, 12]), 10, pick([9.8, 11.2, 12.6, 14]), pick(ST));
    }
    // cypresses + umbrella pines along the lawn edges, hills and blue mountains far away
    for (let x = -190; x <= 80; x += 9) prop(b, kit, "tree_cone", x + r() * 3, 0, 80 + r() * 3, 9 + r() * 4, r() * 6);
    for (let z = -70; z <= 70; z += 10) prop(b, kit, "tree_cone", 84 + r() * 3, 0, z + r() * 3, 9 + r() * 4, r() * 6);
    for (let i = 0; i < 26; i++) prop(b, kit, i % 3 ? "tree_cone" : "tree_fat", (r() - 0.5) * 600, 0, (r() < 0.5 ? 1 : -1) * (170 + r() * 250), 9 + r() * 5, r() * 6);
    const hill = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const hm = [lam("hillA", () => ({ color: "#8fae5a" })), lam("hillB", () => ({ color: "#7f9e52" })), lam("mtn", () => ({ color: "#7d8fb0" }))];
    ([[-420, -380, 260, 70, 120, 2], [60, -520, 320, 110, 140, 2], [480, -360, 240, 80, 130, 2], [-560, 260, 200, 40, 140, 0], [300, 520, 260, 46, 140, 1],
      [560, 120, 160, 40, 120, 0]] as const).forEach(([x, z, sx, sy, sz, k]) =>
      b.add(hill, hm[k], new THREE.Matrix4().compose(V(x, -2, z), new THREE.Quaternion(), V(sx, sy, sz))));
    b.build(R);

    // ---- construction site (medieval) and the modern pavement, toggled per era ----
    const sb = new Batch();
    sb.add(ringUp(R_BASE - 0.2, 17, 0.014, 72), lam("dirt", () => ({ map: rep(dirtTex(), 4, 4) })));
    const blocks = lam("blocks", () => ({ map: rep(marbleTex(), 0.25, 0.25) }));
    for (const [x, z, n] of [[-11, 9, 6], [10, 11, 5], [-13, -3, 4], [13, 4, 3]] as const)
      for (let k = 0; k < n; k++) { const bx = x + (k % 3) * 1.15, bz = z + Math.floor(k / 3) * 0.9, by = k >= 3 && n > 4 ? 0.55 : 0; sb.add(boxGeo(V(bx, by, bz), V(bx + 1.05, by + 0.55, bz + 0.8)), blocks); }
    sb.build(this.site); R.add(this.site);
    const mb = new Batch();
    mb.add(ringUp(R_BASE - 0.2, 11.5, 0.016, 72), lam("pave", () => ({ map: rep(marbleTex(), 0.5, 0.5) })));
    mb.build(this.modern); R.add(this.modern);

    // ---- the tower ----
    R.add(this.fallPivot); this.fallPivot.add(this.fallChild); this.fallChild.add(this.leanG);
    this.fallPivot.position.set(R_BASE, 0, 0); this.fallChild.position.set(-R_BASE, 0, 0);
    const marbleT = marbleTex();
    const mMarble = (u: number, v: number) => lam(`twMarble${u}_${v}`, () => ({ map: rep(marbleT, u, v) }));
    const mBlind = lam("twBlind", () => ({ map: blindTex() }));
    const mCore = lam("twCore", () => ({ color: "#d8cdb8" }));
    const mArc = (n: number) => lam(`twArc${n}`, () => ({ map: arcadeTex(`arcade${n}`, n), alphaTest: 0.5, side: THREE.DoubleSide }));
    const mFloor = lam("twFloor", () => ({ color: "#e2d8c5", side: THREE.DoubleSide }));
    const wood = lam("scaffoldWood", () => ({ map: beam() }));
    let parent: THREE.Object3D = this.leanG;
    for (let k = 0; k < 8; k++) {
      const H = LEVEL_H[k], g = new THREE.Group(), belfry = k === 7, reveal: THREE.Mesh[] = [], whole: THREE.Object3D[] = [];
      g.position.y = k === 0 ? 0 : LEVEL_H[k - 1];
      parent.add(g); parent = g;
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, isReveal: boolean) => {
        const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
        (isReveal ? reveal : whole).push(mesh);
      };
      const rows = Math.round(H * 2.4);
      if (k === 0) {
        add(tube(7.4, H, 96, rows, 1, 1), mBlind, true);
        add(disc(7.75, 0.6, 0), mMarble(6, 0.15), false);
      } else {
        const rc = belfry ? 4.9 : 6.3, rs = belfry ? 5.5 : 7.3;
        add(tube(rc, H, 72, rows, 5, 1), mCore, true);
        add(tube(rs, H - 0.45, 96, rows, 1, 1), mArc(belfry ? 12 : 30), true);
        add(ringUp(rc, rs, 0.46), mFloor, false);
        add(disc(belfry ? 5.75 : 7.62, 0.46, 0), mMarble(6, 0.12), false);
      }
      // cornice on top of the finished level (the next one sits on it); the belfry gets a parapet
      const rTop = belfry ? 5.8 : k === 0 ? 7.7 : 7.6;
      const cor = new THREE.Mesh(disc(rTop, 0.5, H - 0.5), mMarble(6, 0.12)); cor.castShadow = true; g.add(cor); whole.push(cor);
      if (belfry) { const pp = new THREE.Mesh(tube(5.6, 1.0, 64, 2), mMarble(4, 0.2)); pp.position.y = H; g.add(pp); whole.push(pp); }
      // scaffold: poles round the level, rails every 2 m, a plank walk ring (leans with the tower)
      const sc = new THREE.Group(), sbt = new Batch(), rp = (belfry ? 5.5 : k === 0 ? 7.4 : 7.3) + 0.9, N = 20;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, x = rp * Math.sin(a), z = rp * Math.cos(a);
        sbt.add(boxGeo(V(x - 0.07, -1.2, z - 0.07), V(x + 0.07, H + 1.8, z + 0.07)), wood);
        const a2 = ((i + 1) / N) * Math.PI * 2, x2 = rp * Math.sin(a2), z2 = rp * Math.cos(a2);
        for (let y = 1.6; y < H + 1.6; y += 2) {
          const m = new THREE.Matrix4().compose(V((x + x2) / 2, y, (z + z2) / 2), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(x2 - x, z2 - z)), V(1, 1, 1));
          sbt.add(new THREE.BoxGeometry(0.06, 0.07, Math.hypot(x2 - x, z2 - z)), wood, m);
        }
      }
      sbt.add(ringUp(rp - 0.75, rp + 0.35, H - 0.05, 48), wood);
      sbt.build(sc); sc.visible = false; g.add(sc);
      this.levels.push({ g, reveal, whole, scaffold: sc });
    }
    // weeds round the abandoned stump (100-year pause)
    for (const [a, d, h] of [[0.35, 8.9, 1.0], [0.6, 9.4, 1.3], [0.15, 10.2, 0.9], [2.55, 9.0, 1.2], [2.8, 9.6, 1.1], [2.3, 10.6, 0.8], [3.0, 8.9, 0.9]] as const) {
      const o = kitClone(kit, "plant_bush", h);
      if (!o) continue;
      o.position.set(d * Math.cos(a), 0, d * Math.sin(a)); o.visible = false; R.add(o);
      this.weeds.push({ o });
    }
  }

  private poseTower(id: number, f: number) {
    const tw = (this.opts.stateAt ?? towerAt)(id, f), deg = THREE.MathUtils.degToRad;
    const lean = tw.lean + tw.sway;
    this.leanG.rotation.z = -deg(lean);
    this.leanG.position.y = -R_BASE * Math.sin(deg(Math.max(0, lean))); // high side flush, low side sinks
    this.fallPivot.rotation.z = -deg(tw.fall);
    for (let k = 0; k < 8; k++) {
      const L = this.levels[k], p = Math.max(0, Math.min(1, tw.built - k));
      L.g.visible = p > 0;
      L.g.rotation.z = k >= 3 ? deg(tw.curve * CURVE_DEG) : 0;
      for (const m of L.reveal) {
        const ud = m.geometry.userData as { rows: number; radial: number };
        const rowsOn = Math.max(1, Math.ceil(ud.rows * p));
        m.geometry.setDrawRange(0, rowsOn * ud.radial * 6);
      }
      // bottom parts (plinth / floor ring + bottom cornice) are there as soon as the level starts, the top cornice when it is done
      L.whole.forEach((o, i) => { o.visible = p >= 1 || i < (k === 0 ? 1 : 2); });
      L.scaffold.visible = tw.scaffold === k && p > 0;
      L.scaffold.rotation.z = -deg(10 * tw.decay);
      L.scaffold.position.y = -0.6 * tw.decay;
    }
    for (const w of this.weeds) { w.o.visible = tw.weeds > 0.02; w.o.scale.setScalar(Math.max(0.001, tw.weeds)); }
    this.site.visible = tw.era === "medieval";
    this.modern.visible = tw.era === "modern";
    return tw;
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const s = SHOTS[id - 1], L = LIGHTS[s.light];
    const camAtFn = this.opts.camAt ?? camAt;
    const c = camAtFn(id, f);
    const focus = this.setupCamera(cam, c);
    this.applyLook(id, s, L, cam, scene, camAtFn, c);
    const tw = this.poseTower(id, f);
    this.root.updateMatrixWorld(true);
    const pt = (lvl: number, x: number, y: number, z: number): V3 => { const p = this.levels[lvl].g.localToWorld(this.v.set(x, y, z)); return [p.x, p.y, p.z]; };
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = (this.opts.stage ?? stage)(id, f, tw, { pos: cam.position, right }, pt, this.fps);
    this.poseCards(st, cam, s.light, L.actorShadow);
    return focus;
  }
}
