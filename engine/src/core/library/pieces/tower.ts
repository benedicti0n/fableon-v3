// Library piece: the leaning tower. Floors are nested groups revealed course by course from the built track;
// lean, curve, fall, sway, scaffold decay and weeds are all posed from state. Anchors expose the current level
// top (for scaffold crews), a level centre and the base.
import * as THREE from "three";
import { boxGeo, Batch, lam, V } from "../../build";
import { beam, rep } from "../../paint";
import { arcadeTex, blindTex, disc, marbleTex, ringUp, tube } from "../textures";
import type { AnchorFrame, BuiltPiece, PieceDef } from "./types";

type Level = { g: THREE.Group; reveal: THREE.Mesh[]; whole: THREE.Object3D[]; scaffold: THREE.Group };

const DEFAULTS = {
  levels: [10.5, 6.4, 6.4, 6.4, 6.4, 6.4, 6.4, 7.0],
  baseRadius: 7.5,
  curveDeg: 1.5,
  groundOuter: 7.4,
  groundPlinth: 7.75,
  coreRadius: 6.3,
  shellRadius: 7.3,
  belfryCore: 4.9,
  belfryShell: 5.5,
  belfryDisc: 5.75,
  galleryDisc: 7.62,
  galleryTop: 7.6,
  groundTop: 7.7,
  belfryTop: 5.8,
  galleryArcade: 30,
  belfryArcade: 12,
  scaffoldPoles: 20,
  scaffoldOffset: 0.9,
};

const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const arr = (v: unknown, d: number[]) => (Array.isArray(v) && v.length ? v as number[] : d);

const frameOf = (o: THREE.Object3D): AnchorFrame => {
  o.updateWorldMatrix(true, false);
  const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld);
  const x = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 0).normalize();
  const y = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 1).normalize();
  const z = new THREE.Vector3().setFromMatrixColumn(o.matrixWorld, 2).normalize();
  return { pos: [p.x, p.y, p.z], x: [x.x, x.y, x.z], y: [y.x, y.y, y.z], z: [z.x, z.y, z.z] };
};

export const leaningTower: PieceDef = {
  type: "leaningTower",
  meta: {
    category: "library",
    description: "Marble tower with stacked gallery levels, arcades, cornices and a scaffold per level",
    params: {
      levels: { type: "array", items: "number", default: DEFAULTS.levels, description: "floor heights (last is the belfry)" },
      baseRadius: { type: "number", default: 7.5, description: "fall pivot radius from the centre" },
      curveDeg: { type: "number", default: 1.5, description: "tilt-back per upper level when curve = 1" },
      groundOuter: { type: "number", default: 7.4, description: "ground-floor tube radius" },
      groundPlinth: { type: "number", default: 7.75, description: "ground-floor plinth disc radius" },
      coreRadius: { type: "number", default: 6.3, description: "inner core radius of a gallery" },
      shellRadius: { type: "number", default: 7.3, description: "arcade shell radius of a gallery" },
      belfryCore: { type: "number", default: 4.9, description: "belfry core radius" },
      belfryShell: { type: "number", default: 5.5, description: "belfry arcade radius" },
      galleryArcade: { type: "int", default: 30, description: "arches round a gallery" },
      belfryArcade: { type: "int", default: 12, description: "arches round the belfry" },
      scaffoldPoles: { type: "int", default: 20, description: "scaffold poles per level" },
      scaffoldOffset: { type: "number", default: 0.9, description: "scaffold radius beyond the wall" },
    },
    anchorsAreWorld: true,
    anchors: [
      { name: "levelTop", description: "top of the level currently being built (progress height)" },
      { name: "levelCentre", args: ["k"], description: "origin of level k" },
      { name: "base", description: "tower base centre" },
    ],
  },
  build(params, ctx) {
    const P = { ...DEFAULTS, ...Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined)) } as typeof DEFAULTS;
    const heights = arr(params.levels, DEFAULTS.levels);
    const root = new THREE.Group();
    const fallPivot = new THREE.Group(), fallChild = new THREE.Group(), leanG = new THREE.Group();
    root.add(fallPivot); fallPivot.add(fallChild); fallChild.add(leanG);
    fallPivot.position.set(P.baseRadius, 0, 0); fallChild.position.set(-P.baseRadius, 0, 0);
    const marbleT = marbleTex();
    const mMarble = (u: number, v: number) => lam(`twMarble${u}_${v}`, () => ({ map: rep(marbleT, u, v) }));
    const mBlind = lam("twBlind", () => ({ map: blindTex() }));
    const mCore = lam("twCore", () => ({ color: "#d8cdb8" }));
    const mArc = (n: number) => lam(`twArc${n}`, () => ({ map: arcadeTex(`arcade${n}`, n), alphaTest: 0.5, side: THREE.DoubleSide }));
    const mFloor = lam("twFloor", () => ({ color: "#e2d8c5", side: THREE.DoubleSide }));
    const wood = lam("scaffoldWood", () => ({ map: beam() }));
    const levels: Level[] = [];
    let parent: THREE.Object3D = leanG;
    for (let k = 0; k < heights.length; k++) {
      const H = heights[k], belfry = k === heights.length - 1;
      const g = new THREE.Group(), reveal: THREE.Mesh[] = [], whole: THREE.Object3D[] = [];
      g.position.y = k === 0 ? 0 : heights[k - 1];
      parent.add(g); parent = g;
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, isReveal: boolean) => {
        const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh);
        (isReveal ? reveal : whole).push(mesh);
      };
      const rows = Math.round(H * 2.4);
      if (k === 0) {
        add(tube(P.groundOuter, H, 96, rows, 1, 1), mBlind, true);
        add(disc(P.groundPlinth, 0.6, 0), mMarble(6, 0.15), false);
      } else {
        const rc = belfry ? P.belfryCore : P.coreRadius, rs = belfry ? P.belfryShell : P.shellRadius;
        add(tube(rc, H, 72, rows, 5, 1), mCore, true);
        add(tube(rs, H - 0.45, 96, rows, 1, 1), mArc(belfry ? P.belfryArcade : P.galleryArcade), true);
        add(ringUp(rc, rs, 0.46), mFloor, false);
        add(disc(belfry ? P.belfryDisc : P.galleryDisc, 0.46, 0), mMarble(6, 0.12), false);
      }
      const rTop = belfry ? P.belfryTop : k === 0 ? P.groundTop : P.galleryTop;
      const cor = new THREE.Mesh(disc(rTop, 0.5, H - 0.5), mMarble(6, 0.12)); cor.castShadow = true; g.add(cor); whole.push(cor);
      if (belfry) { const pp = new THREE.Mesh(tube(5.6, 1.0, 64, 2), mMarble(4, 0.2)); pp.position.y = H; g.add(pp); whole.push(pp); }
      // scaffold: poles round the level, rails every 2 m, a plank walk ring (leans with the tower)
      const sc = new THREE.Group(), sbt = new Batch();
      const rp = (belfry ? P.belfryShell : k === 0 ? P.groundOuter : P.shellRadius) + P.scaffoldOffset, N = P.scaffoldPoles;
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
      levels.push({ g, reveal, whole, scaffold: sc });
    }
    root.userData.tower = { levels, fallPivot, leanG, heights, baseRadius: P.baseRadius, curveDeg: P.curveDeg };

    const anchors: BuiltPiece["anchors"] = {
      base: () => frameOf(levels[0].g),
      levelCentre: (args) => frameOf(levels[Math.max(0, Math.min(levels.length - 1, Math.floor(args[0] ?? 0)))].g),
      levelTop: (_args, state) => {
        const lvl = Math.max(0, Math.min(levels.length - 1, Math.floor(state.built ?? 0)));
        const top = heights[lvl] * Math.max(0, Math.min(1, (state.built ?? 0) - lvl));
        const f = frameOf(levels[lvl].g);
        return { ...f, pos: [f.pos[0] + f.y[0] * top, f.pos[1] + f.y[1] * top, f.pos[2] + f.y[2] * top] };
      },
    };
    return { root, anchors, params };
  },
  pose(piece, state) {
    const tw = piece.root.userData.tower as { levels: Level[]; fallPivot: THREE.Group; leanG: THREE.Group; heights: number[]; baseRadius: number; curveDeg: number };
    const deg = THREE.MathUtils.degToRad;
    const lean = (state.lean ?? 0) + (state.sway ?? 0);
    tw.leanG.rotation.z = -deg(lean);
    tw.leanG.position.y = -tw.baseRadius * Math.sin(deg(Math.max(0, lean)));
    tw.fallPivot.rotation.z = -deg(state.fall ?? 0);
    for (let k = 0; k < tw.levels.length; k++) {
      const L = tw.levels[k], p = Math.max(0, Math.min(1, (state.built ?? 0) - k));
      L.g.visible = p > 0;
      L.g.rotation.z = k >= 3 ? deg((state.curve ?? 0) * tw.curveDeg) : 0;
      for (const m of L.reveal) {
        const ud = m.geometry.userData as { rows: number; radial: number };
        const rowsOn = Math.max(1, Math.ceil(ud.rows * p));
        m.geometry.setDrawRange(0, rowsOn * ud.radial * 6);
      }
      L.whole.forEach((o, i) => { o.visible = p >= 1 || i < (k === 0 ? 1 : 2); });
      L.scaffold.visible = state.scaffold === k && p > 0;
      L.scaffold.rotation.z = -deg(10 * (state.decay ?? 0));
      L.scaffold.position.y = -0.6 * (state.decay ?? 0);
    }
  },
};
