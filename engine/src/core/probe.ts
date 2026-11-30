// DOM-free film probe: camera, tracks, piece bounds and screen coverage, used before any render.
import * as THREE from "three";
import { getPiece } from "./library/pieces/index.ts";
import { Batch } from "./build.ts";
import { rng } from "./paint.ts";
import { loadShots } from "./data/shots.ts";
import { loadTracks } from "./data/tracks.ts";
import { frameShot, pushK } from "./camera.ts";
import type { FrameCamDoc, V3 } from "./camera.ts";
import type { FilmDoc } from "./data/film.ts";

export type Box = { min: V3; max: V3 };
export type ProbeIssue = { frame: number; kind: string; message: string };
export type SubjectProbe = { subject: string; actor: boolean; inside: number; headInside: number; height: number; distance: number; visible: boolean };
export type FrameProbe = {
  frame: number;
  shot: number;
  cam: { pos: V3; look: V3; fov: number };
  horizon: number;
  insidePiece: string | null;
  clearance: number;
  near: string[];
  subjects: SubjectProbe[];
};

const box = (cx: number, cy: number, cz: number, w: number, h: number, d: number): Box => ({
  min: [cx - w / 2, cy, cz - d / 2], max: [cx + w / 2, cy + h, cz + d / 2],
});

const boxesCache = new Map<string, Box[]>();
const builtCache = new Map<string, import("./library/pieces/types.ts").BuiltPiece>();

const pieceKey = (piece: { type: string; params?: Record<string, unknown>; position?: V3 }) =>
  JSON.stringify([piece.type, piece.params ?? {}, piece.position ?? null]);

const buildPiece = (piece: { type: string; params?: Record<string, unknown>; position?: V3 }) => {
  const key = pieceKey(piece);
  const hit = builtCache.get(key);
  if (hit) return hit;
  const def = getPiece(piece.type);
  const batch = new Batch();
  const built = def.build(piece.params ?? {}, {
    batch, rng: rng(1), kit: {}, sight: [], fps: 30,
  });
  batch.build(built.root);
  if (piece.position) built.root.position.set(...piece.position);
  built.root.updateMatrixWorld(true);
  builtCache.set(key, built);
  return built;
};

const flatBoxes = (piece: { type: string; params?: Record<string, unknown>; position?: V3 }): Box[] | null => {
  const p = piece.position ?? [0, 0, 0];
  const pr = piece.params ?? {};
  const n = (k: string, d: number) => (typeof pr[k] === "number" ? (pr[k] as number) : d);
  switch (piece.type) {
    case "groundPlane": return [{ min: [p[0] - 450, -0.2, p[2] - 450], max: [p[0] + 450, 0, p[2] + 450] }];
    case "pavedSquare": {
      const [sx, sz] = (pr.size as [number, number]) ?? [90, 90], y = n("y", 0.02);
      return [{ min: [p[0] - sx / 2, y - 0.02, p[2] - sz / 2], max: [p[0] + sx / 2, y, p[2] + sz / 2] }];
    }
    case "waterPlane": {
      const [sx, sz] = (pr.size as [number, number]) ?? [160, 40], at = (pr.at as [number, number]) ?? [0, -70], y = n("y", -0.15);
      return [{ min: [at[0] - sx / 2, y - 0.1, at[1] - sz / 2], max: [at[0] + sx / 2, y + 0.1, at[1] + sz / 2] }];
    }
    // scenery towns / blocks: one merged mesh per material makes a useless bounding box, and cameras are
    // legitimately between houses. They are checked by the render and look pass, not by collision.
    case "houseRows":
    case "scatterHouses":
    case "siteBlocks":
    case "hills":
    case "treeRows":
    case "scatterTrees":
    case "weeds": return [];
    default: return null;
  }
};

/** Bounds straight from the piece library's own build() so the probe cannot drift from the set. */
export function pieceBoxes(piece: { id: string; type: string; params?: Record<string, unknown>; position?: V3 }): Box[] {
  const flat = flatBoxes(piece);
  if (flat) return flat;
  const key = pieceKey(piece);
  const hit = boxesCache.get(key);
  if (hit) return hit;
  try {
    const built = buildPiece(piece);
    const root = built.root;
    root.updateMatrixWorld(true);
    const ud = (built as { userData?: Record<string, unknown> }).userData;
    const effects = new Set<THREE.Object3D>();
    for (const k of ["frags", "rocks", "rubble", "debris"]) {
      const o = ud?.[k];
      if (o instanceof THREE.Object3D) effects.add(o);
    }
    const groups = root.children.filter((c) => c.type === "Group" && c.children.length > 0 && !effects.has(c));
    const parts = groups.length ? groups : [root];
    const out: Box[] = [];
    for (const part of parts) {
      const b = new THREE.Box3().setFromObject(part);
      if (!Number.isFinite(b.min.x) || b.max.x <= b.min.x) continue;
      out.push({ min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] });
    }
    if (out.length) { boxesCache.set(key, out); return out; }
  } catch { /* fall through to the hand-written table */ }
  const p = piece.position ?? [0, 0, 0];
  const pr = piece.params ?? {};
  const n = (k: string, d: number) => (typeof pr[k] === "number" ? (pr[k] as number) : d);
  const fallback: Box[] = (() => {
    switch (piece.type) {
      case "leaningTower": return [box(p[0], 0, p[2], 8, 56, 8)];
      case "campanile": return [box(p[0], 0, p[2], 12, n("height", 60), 12)];
      case "cathedral": return [box(p[0], 0, p[2], 32, 30, 60)];
      case "baptistery": return [box(p[0], 0, p[2], 20, 25, 20)];
      case "longBuilding": return [box(p[0], 0, p[2], n("box", 20), n("ridge", 8), 10)];
      case "crenellatedWall": return [box(p[0], 0, p[2], 60, 8, 2)];
      case "houseRows":
      case "scatterHouses":
      case "siteBlocks": return [box(p[0], 0, p[2], 120, 12, 120)];
      case "treeRows":
      case "scatterTrees": return [box(p[0], 0, p[2], 60, n("height", 10), 60)];
      case "hills": return [box(p[0], 0, p[2], 300, n("y", 30), 300)];
      case "weeds": return [box(p[0], 0, p[2], 30, 2, 30)];
      default: return [box(p[0], 0, p[2], 20, 10, 20)];
    }
  })();
  boxesCache.set(key, fallback);
  return fallback;
}

/** Union of a piece's part boxes, used to frame a whole subject (tower, basilica, arcade). */
export const unionBox = (boxes: Box[]): Box => ({
  min: [Math.min(...boxes.map((b) => b.min[0])), Math.min(...boxes.map((b) => b.min[1])), Math.min(...boxes.map((b) => b.min[2]))],
  max: [Math.max(...boxes.map((b) => b.max[0])), Math.max(...boxes.map((b) => b.max[1])), Math.max(...boxes.map((b) => b.max[2]))],
});

/** The library's own anchor (top, belfry, northCrack, ...) in world metres. */
export function pieceAnchor(piece: { id: string; type: string; params?: Record<string, unknown>; position?: V3 }, name: string, state: Record<string, number>): V3 | null {
  try {
    const built = buildPiece(piece);
    const fn = built.anchors[name];
    if (!fn) return null;
    const f = fn([], state);
    return [f.pos[0], f.pos[1], f.pos[2]];
  } catch { return null; }
}

/** Buildings that a camera must never be inside and should clear by 1.5 m. */
export const SOLID = new Set(["leaningTower", "campanile", "cathedral", "baptistery", "longBuilding",
  "crenellatedWall", "houseRows", "scatterHouses", "siteBlocks", "arcadeRow", "basilica", "hills"]);

const corners = (b: Box): V3[] => {
  const out: V3[] = [];
  for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) out.push([x, y, z]);
  return out;
};

const anchorFor = (piece: { id: string; type: string; params?: Record<string, unknown>; position?: V3 }, name: string, state: Record<string, number>): V3 => {
  const actual = pieceAnchor(piece, name, state);
  if (actual) return actual;
  const boxes = pieceBoxes(piece);
  if (!boxes.length) return [0, 0, 0];
  const b = unionBox(boxes);
  const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, h = b.max[1];
  if (name === "top" || name === "domeTop") return [cx, h, cz];
  if (name === "belfry") return [cx, h * 0.75, cz];
  if (name === "base" || name === "bottom" || name === "centre") return [cx, b.min[1], cz];
  if (name === "northCrack") return [cx, h * 0.5, b.min[2] - 0.2];
  return [cx, h * 0.5 + (state.lean ?? 0), cz];
};

export function subjectPoint(subject: string, doc: FilmDoc, state: Record<string, number>, shotId?: number, frame?: number): V3 | null {
  const [id, anchor] = subject.split(".");
  const piece = doc.scene.pieces.find((p) => p.id === id);
  if (piece) {
    if (!anchor) { const boxes = pieceBoxes(piece); if (!boxes.length) return [0, 0, 0]; const b = boxes[0]; return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]; }
    return anchorFor(piece, anchor, state);
  }
  const shots = doc.cast.shots as Record<string, { actors?: { id?: number; outfit: string; at?: V3; move?: { from?: number; velocity: [number, number] } }[] }>;
  const ordered = shotId !== undefined ? [shots[String(shotId)], ...Object.values(shots)].filter(Boolean) : Object.values(shots);
  for (const cs of ordered) {
    const actor = cs?.actors?.find((a) => String(a.id) === id || a.outfit === id);
    if (actor) {
      let at = actor.at ?? [0, 0, 0];
      if (actor.move && frame !== undefined) {
        const from = typeof actor.move.from === "number" ? actor.move.from : 0;
        const dt = Math.max(0, frame - from) / doc.clock.fps;
        at = [at[0] + actor.move.velocity[0] * dt, at[1], at[2] + actor.move.velocity[1] * dt];
      }
      return [at[0], at[1], at[2]];
    }
  }
  return null;
}

export function projectPoint(p: V3, cam: { pos: V3; look: V3; fov: number }, width: number, height: number): { x: number; y: number; z: number } {
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const f = norm(sub(cam.look, cam.pos));
  const r = norm(cross(f, [0, 1, 0]));
  const u = cross(r, f);
  const d = sub(p, cam.pos);
  const z = dot(d, f);
  if (z <= 0.001) return { x: 0, y: 0, z };
  const tv = Math.tan((cam.fov * Math.PI) / 360);
  const th = tv * (width / height);
  return { x: dot(d, r) / (z * th), y: dot(d, u) / (z * tv), z };
}

export function probeFilm(doc: FilmDoc, opts: { width?: number; height?: number } = {}): { frames: FrameProbe[]; issues: ProbeIssue[] } {
  const width = opts.width ?? doc.width ?? 1080, height = opts.height ?? doc.height ?? 1920;
  const beats = doc.beats;
  const S = loadShots(doc.shots, beats);
  const T = loadTracks(doc.tracks, beats);
  const frames: FrameProbe[] = [];
  const issues: ProbeIssue[] = [];
  for (const shot of S.shots) {
    const points = [shot.a, Math.floor((shot.a + shot.b) / 2), shot.b - 1];
    for (const k of S.doc.shots.find((s) => s.id === shot.id)?.cams ?? []) {
      const f = typeof k.f === "number" ? k.f : (beats[String(k.f).replace(/^@/, "")]?.frame ?? NaN);
      if (Number.isFinite(f) && f >= shot.a && f < shot.b && !points.includes(f)) points.push(f);
    }
    points.sort((a, b) => a - b);
    const shotDoc = S.doc.shots.find((s) => s.id === shot.id);
    const foreground = new Set(shotDoc?.foreground ?? []);
    for (const f of points) {
      const state = T.stateAt(shot.id, f);
      const resolve = (frameDoc: FrameCamDoc, ff: number) => {
        let target: V3 = [0, 0, 0];
        if (Array.isArray(frameDoc.target)) target = frameDoc.target;
        else {
          const p = frameDoc.target.split(".");
          const piece = doc.scene.pieces.find((q) => q.id === p[0]);
          if (piece) target = anchorFor(piece, p[1] ?? "", state);
        }
        const k = frameDoc.push ? pushK(ff, frameDoc.push.from, frameDoc.push.rate, frameDoc.push.punch ?? 0, frameDoc.push.n ?? 35) : 1;
        return frameShot(target, frameDoc.dist * k, frameDoc.az_deg, frameDoc.el_deg, frameDoc.height, frameDoc.fov, frameDoc.lookOffset, frameDoc.roll ?? 0);
      };
      const c = S.camAtWith(resolve)(shot.id, f);
      const horizon = (() => {
        const p = projectPoint([c.pos[0] + (c.look[0] - c.pos[0]) * 1000, c.pos[1], c.pos[2] + (c.look[2] - c.pos[2]) * 1000], c, width, height);
        return (1 - p.y) / 2;
      })();
      const inside = doc.scene.pieces.find((p) => SOLID.has(p.type) && pieceBoxes(p).some((b) => c.pos[0] >= b.min[0] && c.pos[0] <= b.max[0] && c.pos[1] >= b.min[1] && c.pos[1] <= b.max[1] && c.pos[2] >= b.min[2] && c.pos[2] <= b.max[2]))?.id ?? null;
      if (inside) issues.push({ frame: f, kind: "camera-inside", message: `camera is inside ${inside}` });
      let clearance = Infinity;
      const near: string[] = [];
      const mainPiece = (shotDoc?.subjects?.[0] ?? "").split(".")[0];
      for (const p of doc.scene.pieces) {
        if (p.type === "groundPlane" || p.type === "pathStrip" || p.type === "ringDecal" || p.type === "pavedSquare" || p.type === "waterPlane" || p.id === mainPiece) continue;
        for (const b of pieceBoxes(p)) {
          const dx = Math.max(b.min[0] - c.pos[0], 0, c.pos[0] - b.max[0]);
          const dy = Math.max(b.min[1] - c.pos[1], 0, c.pos[1] - b.max[1]);
          const dz = Math.max(b.min[2] - c.pos[2], 0, c.pos[2] - b.max[2]);
          const dist = Math.hypot(dx, dy, dz);
          if (SOLID.has(p.type)) clearance = Math.min(clearance, dist);
          let area = 0;
          const ps = corners(b).map((q) => projectPoint(q, c, width, height)).filter((q) => q.z > 0);
          if (ps.length) {
            const x0 = Math.min(...ps.map((q) => q.x)), x1 = Math.max(...ps.map((q) => q.x));
            const y0 = Math.min(...ps.map((q) => q.y)), y1 = Math.max(...ps.map((q) => q.y));
            area = Math.max(0, Math.min(2, x1) - Math.max(-2, x0)) * Math.max(0, Math.min(2, y1) - Math.max(-2, y0)) / 4;
          }
          if (!foreground.has(p.id) && (dist < 2.5 || (dist < 15 && area > 0.15))) near.push(p.id);
        }
      }
      const subjects: SubjectProbe[] = [];
      for (const subject of shotDoc?.subjects ?? []) {
        const subjectPiece = doc.scene.pieces.find((p) => p.id === subject.split(".")[0]);
        if (subjectPiece && pieceBoxes(subjectPiece).length === 0) continue;
        const pt = subjectPoint(subject, doc, state, shot.id, f);
        if (!pt) continue; // narrative name (newsboy, wave, leak): not a scene/cast id, no measurable box
        const piece = doc.scene.pieces.find((p) => p.id === subject.split(".")[0]);
        if (piece && pieceBoxes(piece).length === 0) continue; // scenery group (town/houses), not a measurable subject
        const isAnchor = subject.includes(".");
        const ah = subject === "cat" ? 0.6 : subject === "pigeon" ? 0.3 : 1.75;
        const pieceBox = piece ? unionBox(pieceBoxes(piece)) : null;
        const b = isAnchor ? { min: [pt[0] - 1.5, pt[1] - 1.5, pt[2] - 1.5] as V3, max: [pt[0] + 1.5, pt[1] + 1.5, pt[2] + 1.5] as V3 } : (pieceBox ?? { min: [pt[0] - 0.45, pt[1], pt[2] - 0.05] as V3, max: [pt[0] + 0.45, pt[1] + ah, pt[2] + 0.05] as V3 });
        const hb = isAnchor ? b : (pieceBox ?? b);
        const ps = (b ? corners(b) : [[pt[0], pt[1], pt[2]] as V3]).map((q) => projectPoint(q, c, width, height));
        const hps = (hb ? corners(hb) : [[pt[0], pt[1], pt[2]] as V3]).map((q) => projectPoint(q, c, width, height));
        const headBox = b ? { min: [b.min[0], b.max[1] - (b.max[1] - b.min[1]) * 0.25, b.min[2]] as V3, max: b.max } : null;
        const headPs = (headBox ? corners(headBox) : [[pt[0], pt[1], pt[2]] as V3]).map((q) => projectPoint(q, c, width, height));
        const headIn = headPs.filter((q) => q.z > 0 && Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1).length / headPs.length;
        const visible = ps.some((q) => q.z > 0);
        const inCount = ps.filter((q) => q.z > 0 && Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1).length;
        const ys = hps.filter((q) => q.z > 0).map((q) => q.y);
        const hFrac = ys.length ? Math.max(...ys) - Math.min(...ys) : 0;
        const sp = projectPoint(pt, c, width, height);
        subjects.push({ subject, actor: !piece, inside: visible ? inCount / ps.length : 0, headInside: headIn, height: hFrac / 2,
                        distance: Math.hypot(pt[0] - c.pos[0], pt[1] - c.pos[1], pt[2] - c.pos[2]), visible });
        const main = subject === shotDoc?.subjects?.[0];
        if (main && visible && (inCount / ps.length < 0.8 || (!isAnchor && hFrac / 2 < 0.06))) {
          issues.push({ frame: f, kind: "subject", message: `${subject} inside ${(inCount / ps.length * 100).toFixed(0)}% height ${(hFrac * 50).toFixed(1)}%` });
        }
        void sp;
      }
      if (near.length && (shotDoc?.subjects?.length ?? 0) > 0) {
        issues.push({ frame: f, kind: "near-lens", message: near.join(", ") });
      }
      frames.push({ frame: f, shot: shot.id, cam: { pos: c.pos, look: c.look, fov: c.fov }, horizon, insidePiece: inside, clearance, near: [...new Set(near)], subjects });
    }
  }
  return { frames, issues };
}

export type { FrameCamDoc };
