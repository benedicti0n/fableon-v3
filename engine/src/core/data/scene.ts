// Scene as data: DataWorld builds every piece named in scene.json from the piece registry (one shared RNG
// stream in declared order), poses pieces from the state tracks each frame and hands anchors to the stage.
import * as THREE from "three";
import { Batch, Kit, Ray, V, setSight } from "../build";
import { rng } from "../paint";
import { LIGHTS } from "../lights";
import { FilmWorld, ShotLike } from "../FilmWorld";
import { Cam, frameShot, parseFrameTarget, pushK } from "../camera";
import type { FrameCamDoc, Shot as CamShot, V3 } from "../camera";
import { compileExpr } from "./expr";
import type { BuiltPiece, PieceDef } from "../library/pieces";
import { getPiece } from "../library/pieces";
import type { LoadedShots } from "./shots";
import type { LoadedTracks } from "./tracks";
import type { AnchorResolver, StageFn } from "./staging";
import type { CamInfo, Stage } from "../cards";
import type { AnchorFrame } from "../library/crowds";
import type { Beats } from "./refs";

export type ScenePieceDoc = {
  id: string;
  type: string;
  params?: Record<string, unknown>;
  position?: [number, number, number];
  visibleWhen?: string;
  poseFrom?: string;
  seed?: number;
};
export type SceneDoc = {
  version: 1;
  rng?: { seed: number };
  ground?: Record<string, number>;
  pieces: ScenePieceDoc[];
};

type Built = { doc: ScenePieceDoc; def: PieceDef; piece: BuiltPiece; visible: ((vars: Record<string, number>, f: number) => number) | null };

/** every lens position of the film looking at its subject (houses there are left out) — same sampling as the Pisa world */
export const sightLines = (shots: { id: number; a: number; b: number }[], camAtFn: (id: number, f: number) => Cam): Ray[] => {
  const out: Ray[] = [];
  for (const s of shots) for (let f = s.a - 8; f < s.b + 8; f += 3) {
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

export type DataWorldOptions = {
  shots: LoadedShots;
  tracks: LoadedTracks;
  scene: SceneDoc;
  fps: number;
  beats: Beats;
  /** stage generator (the data cast/fx runtime once ported; the Pisa bridge during Phase 3b) */
  stage?: StageFn;
  /** the piece that supplies level anchors for the stage (defaults to "leaningTower") */
  anchorPiece?: string;
};

const EMPTY: Stage = { places: [], fx: [] };

export class DataWorld extends FilmWorld {
  private opts: DataWorldOptions;
  private pieces: Built[] = [];
  private tower: Built | null = null;
  private shotLikes: ShotLike[];
  private camAt: (id: number, f: number) => Cam;
  private pt: (lvl: number, x: number, y: number, z: number) => [number, number, number];
  private frameState: Record<string, number> = {};
  private frameAnchors?: AnchorResolver;
  private staticFrames = new Map<string, V3>();

  constructor(kit: Kit, opts: DataWorldOptions) {
    super();
    this.opts = opts;
    this.camAt = opts.shots.camAtWith((doc, f) => this.frameShot(doc, f));
    this.shotLikes = opts.shots.shots.map((s) => ({
      id: s.id, a: s.a, b: s.b, light: s.light,
      sunAz: s.doc.sun?.az, sunEl: s.doc.sun?.el, fog: s.doc.fog,
    }));
    const rays = sightLines(opts.shots.shots, this.camAt);
    setSight(rays);
    const shared = rng(opts.scene.rng?.seed ?? 1173);
    for (const doc of opts.scene.pieces) {
      const def = getPiece(doc.type);
      const batch = new Batch();
      const piece = def.build(doc.params ?? {}, { batch, rng: doc.seed === undefined ? shared : rng(doc.seed), kit, sight: rays, fps: opts.fps });
      batch.build(piece.root);
      if (doc.position) piece.root.position.set(...doc.position);
      piece.root.name = doc.id;
      this.root.add(piece.root);
      const fn = doc.visibleWhen ? compileExpr(doc.visibleWhen) : null;
      const visible = fn ? (vars: Record<string, number>, f: number) => fn({ vars, beats: opts.beats, frame: f }) : null;
      const built: Built = { doc, def, piece, visible };
      this.pieces.push(built);
      if (doc.type === (opts.anchorPiece ?? "leaningTower")) this.tower = built;
    }
    setSight([]);
    const tower = this.tower as Built | null;
    if (tower) {
      const levels = (tower.piece.root.userData.tower as { levels: { g: THREE.Group }[] }).levels;
      const v = new THREE.Vector3();
      this.pt = (lvl, x, y, z) => { const p = levels[Math.max(0, Math.min(levels.length - 1, lvl))].g.localToWorld(v.set(x, y, z)); return [p.x, p.y, p.z]; };
    } else this.pt = (lvl, x, y, z) => [x, y + lvl * 0, z];
  }

  /** world point on a tower level, as the tower stands at this frame */
  towerPoint = (lvl: number, x: number, y: number, z: number): [number, number, number] => this.pt(lvl, x, y, z);

  /** Resolve a target-relative camera key against the current piece anchors. */
  private frameShot(doc: FrameCamDoc, f: number): CamShot {
    const key = `${doc.at ?? 0}|${String(doc.target)}`;
    const cached = doc.follow === true ? undefined : this.staticFrames.get(key);
    let target: V3 = cached ?? [0, 0, 0];
    if (!cached) {
      if (Array.isArray(doc.target)) target = doc.target;
      else if (this.frameAnchors) {
        const p = parseFrameTarget(doc.target);
        if (p) target = this.frameAnchors(p.piece, p.anchor, p.args).pos;
      }
      if (doc.follow !== true) this.staticFrames.set(key, target);
    }
    const k = doc.push ? pushK(f, doc.push.from, doc.push.rate, doc.push.punch ?? 0, doc.push.n ?? 35) : 1;
    return frameShot(target, doc.dist * k, doc.az_deg, doc.el_deg, doc.height, doc.fov, doc.lookOffset, doc.roll ?? 0);
  }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const s = this.shotLikes[id - 1], L = LIGHTS[s.light];
    const state = this.opts.tracks.stateAt(id, f);
    for (const b of this.pieces) {
      b.def.pose?.(b.piece, state, f);
      const on = (b.def.visibility ? b.def.visibility(state, f) : true) && (b.visible ? b.visible(state, f) !== 0 : true);
      b.piece.root.visible = on;
    }
    this.root.updateMatrixWorld(true);
    const anchors: AnchorResolver = (pieceId, name, args) => {
      const b = this.pieces.find((p) => p.doc.id === pieceId);
      if (!b) throw new Error(`anchor: unknown piece "${pieceId}"`);
      const fn = b.piece.anchors[name];
      if (!fn) throw new Error(`anchor: piece "${pieceId}" has no anchor "${name}"`);
      const f = fn(args ?? [], state);
      if (b.def.meta.anchorsAreWorld) return f;
      b.piece.root.updateWorldMatrix(true, false);
      const m = b.piece.root.matrixWorld;
      const p = new THREE.Vector3(...f.pos).applyMatrix4(m);
      const axis = (a: [number, number, number]) => { const v = new THREE.Vector3(...a).transformDirection(m).normalize(); return [v.x, v.y, v.z] as [number, number, number]; };
      const out: AnchorFrame = { pos: [p.x, p.y, p.z], x: axis(f.x), y: axis(f.y), z: axis(f.z) };
      return out;
    };
    this.frameState = state;
    this.frameAnchors = anchors;
    const c = this.camAt(id, f);
    const focus = this.setupCamera(cam, c);
    this.applyLook(id, s, L, cam, scene, this.camAt, c);
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = this.opts.stage ? this.opts.stage(id, f, state, { pos: cam.position, right, look: new THREE.Vector3(...c.look) } as CamInfo, this.pt, this.fps, s.light, anchors) : EMPTY;
    this.poseCards(st, cam, s.light, L.actorShadow);
    return focus;
  }
}
