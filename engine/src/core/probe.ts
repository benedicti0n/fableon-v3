// DOM-free film probe: camera, tracks, piece bounds and screen coverage, used before any render.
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

export function pieceBoxes(piece: { id: string; type: string; params?: Record<string, unknown>; position?: V3 }): Box[] {
  const p = piece.position ?? [0, 0, 0];
  const pr = piece.params ?? {};
  const n = (k: string, d: number) => (typeof pr[k] === "number" ? (pr[k] as number) : d);
  switch (piece.type) {
    case "groundPlane": return [{ min: [p[0] - 450, -0.2, p[2] - 450], max: [p[0] + 450, 0, p[2] + 450] }];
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
}

const corners = (b: Box): V3[] => {
  const out: V3[] = [];
  for (const x of [b.min[0], b.max[0]]) for (const y of [b.min[1], b.max[1]]) for (const z of [b.min[2], b.max[2]]) out.push([x, y, z]);
  return out;
};

const anchorFor = (piece: { id: string; type: string; position?: V3 }, name: string, state: Record<string, number>): V3 => {
  const p = piece.position ?? [0, 0, 0];
  const h = piece.type === "leaningTower" ? 56 : piece.type === "campanile" ? 60 : piece.type === "cathedral" ? 30 : 10;
  if (name === "top") return [p[0], h, p[2]];
  if (name === "belfry") return [p[0], h * 0.75, p[2]];
  if (name === "base" || name === "bottom") return [p[0], 0, p[2]];
  if (name === "northCrack") return [p[0], h * 0.5, p[2] - 6];
  return [p[0], h * 0.5 + (state.lean ?? 0), p[2]];
};

export function subjectPoint(subject: string, doc: FilmDoc, state: Record<string, number>, shotId?: number, frame?: number): V3 | null {
  const [id, anchor] = subject.split(".");
  const piece = doc.scene.pieces.find((p) => p.id === id);
  if (piece) {
    if (!anchor) { const b = pieceBoxes(piece)[0]; return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]; }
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
      const solid = new Set(["leaningTower", "campanile"]);
      const inside = doc.scene.pieces.find((p) => solid.has(p.type) && pieceBoxes(p).some((b) => c.pos[0] >= b.min[0] && c.pos[0] <= b.max[0] && c.pos[1] >= b.min[1] && c.pos[1] <= b.max[1] && c.pos[2] >= b.min[2] && c.pos[2] <= b.max[2]))?.id ?? null;
      if (inside) issues.push({ frame: f, kind: "camera-inside", message: `camera is inside ${inside}` });
      let clearance = Infinity;
      const near: string[] = [];
      const mainPiece = (shotDoc?.subjects?.[0] ?? "").split(".")[0];
      for (const p of doc.scene.pieces) {
        if (p.type === "groundPlane" || p.type === "pathStrip" || p.type === "ringDecal" || p.id === mainPiece) continue;
        for (const b of pieceBoxes(p)) {
          const dx = Math.max(b.min[0] - c.pos[0], 0, c.pos[0] - b.max[0]);
          const dy = Math.max(b.min[1] - c.pos[1], 0, c.pos[1] - b.max[1]);
          const dz = Math.max(b.min[2] - c.pos[2], 0, c.pos[2] - b.max[2]);
          const dist = Math.hypot(dx, dy, dz);
          if (solid.has(p.type)) clearance = Math.min(clearance, dist);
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
        const pt = subjectPoint(subject, doc, state, shot.id, f);
        if (!pt) { issues.push({ frame: f, kind: "subject", message: `unknown subject ${subject}` }); continue; }
        const piece = doc.scene.pieces.find((p) => p.id === subject.split(".")[0]);
        const isAnchor = subject.includes(".");
        const ah = subject === "cat" ? 0.6 : subject === "pigeon" ? 0.3 : 1.75;
        const b = isAnchor ? { min: [pt[0] - 1.5, pt[1] - 1.5, pt[2] - 1.5] as V3, max: [pt[0] + 1.5, pt[1] + 1.5, pt[2] + 1.5] as V3 } : (piece ? pieceBoxes(piece)[0] : { min: [pt[0] - 0.45, pt[1], pt[2] - 0.05] as V3, max: [pt[0] + 0.45, pt[1] + ah, pt[2] + 0.05] as V3 });
        const hb = piece ? pieceBoxes(piece)[0] : b;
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
        if (main && visible && (inCount / ps.length < 0.8 || hFrac / 2 < 0.06)) {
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
