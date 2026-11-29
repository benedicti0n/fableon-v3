// Reusable choreography: a compact beat-timed action expands into actor documents and effect events.
// Data stays explicit (spots, beat, speed), so the same move can be re-used across shots and tested without a render.
import type { ActorDoc, AnchorRef } from "./crowds";
import type { FrameRef } from "../data/refs";
import type { FXEventDoc } from "../data/fx";

export type ChoreoDoc =
  | { type: "crowd_evacuate"; spots: [number, number][]; from: FrameRef; speed?: number; actor: { outfit: string; variant?: number; expr?: string; idBase?: number } }
  | { type: "reaction"; spots: [number, number][]; from: FrameRef; expr?: string; hop?: number; actor: { outfit: string; variant?: number; idBase?: number } }
  | { type: "point_up"; spots: [number, number][]; from: FrameRef; actor: { outfit: string; variant?: number; idBase?: number } }
  | { type: "cheer"; spots: [number, number][]; from: FrameRef; actor: { outfit: string; variant?: number; idBase?: number } }
  | { type: "pigeons_takeoff"; spots: [number, number][]; from: FrameRef; speed?: number; up?: number; actor?: { outfit?: string; variant?: number; idBase?: number } }
  | { type: "cat_sit"; at: [number, number]; mode?: "sit" | "look_up"; from?: FrameRef; actor?: { outfit?: string; variant?: number; idBase?: number } };

export type ChoreoCtx = { anchor?: [number, number]; fps?: number };
export type ChoreoOut = { actors: ActorDoc[]; fx: FXEventDoc[] };

const dirAway = (p: [number, number], c: [number, number]): [number, number] => {
  const dx = p[0] - c[0], dz = p[1] - c[1], l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
};

export function expandChoreo(doc: ChoreoDoc, ctx: ChoreoCtx = {}): ChoreoOut {
  const out: ChoreoOut = { actors: [], fx: [] };
  if (doc.type === "crowd_evacuate") {
    const speed = doc.speed ?? 1.8;
    doc.spots.forEach(([x, z], i) => {
      const [dx, dz] = dirAway([x, z], ctx.anchor ?? [0, 0]);
      out.actors.push({
        id: (doc.actor.idBase ?? 100) + i, outfit: doc.actor.outfit, variant: (doc.actor.variant ?? 0) + i,
        at: [x, 0, z], view: "auto", dir: [dx, dz], viewFrom: doc.from,
        move: { from: doc.from, velocity: [dx * speed, dz * speed] },
        expr: doc.actor.expr ?? "nervous",
        pose: { mode: "march", phase: { rate: 1.05, offset: (i % 4) * 0.13, from: doc.from } },
      });
    });
  } else if (doc.type === "reaction") {
    doc.spots.forEach(([x, z], i) => {
      out.actors.push({
        id: (doc.actor.idBase ?? 200) + i, outfit: doc.actor.outfit, variant: (doc.actor.variant ?? 0) + i,
        at: [x, 0, z], view: "front",
        expr: [{ at: 0, value: "neutral" }, { at: doc.from, value: doc.expr ?? "shock" }],
        pose: { hop: doc.hop === undefined ? { amp: 0.12, hz: 2.2, from: doc.from, rectify: true } : { amp: doc.hop, hz: 2.2, from: doc.from, rectify: true } },
      });
    });
  } else if (doc.type === "point_up" || doc.type === "cheer") {
    doc.spots.forEach(([x, z], i) => {
      out.actors.push({
        id: (doc.actor.idBase ?? 300) + i, outfit: doc.actor.outfit, variant: (doc.actor.variant ?? 0) + i,
        at: [x, 0, z], view: "front", expr: "grin",
        pose: { gesture: doc.type, gestureFrom: doc.from },
      });
    });
  } else if (doc.type === "pigeons_takeoff") {
    const speed = doc.speed ?? 3.2, up = doc.up ?? 1.1;
    doc.spots.forEach(([x, z], i) => {
      const a = (i / Math.max(1, doc.spots.length)) * Math.PI * 2;
      out.actors.push({
        id: (doc.actor?.idBase ?? 400) + i, outfit: doc.actor?.outfit ?? "pigeon", variant: doc.actor?.variant ?? i % 3,
        at: [x, 0.05, z], view: "side", scale: 0.2,
        move: { from: doc.from, velocity: [Math.cos(a) * speed, Math.sin(a) * speed], up },
        pose: { mode: "stand", phase: { rate: 2.4, offset: i * 0.17, from: doc.from } },
      });
    });
    out.fx.push({ type: "burst", from: doc.from, to: typeof doc.from === "number" ? doc.from + 8 : doc.from, at: [doc.spots[0]?.[0] ?? 0, 0.8, doc.spots[0]?.[1] ?? 0], size: [1.4, 1.4], order: -1 });
  } else {
    const [x, z] = doc.at;
    out.actors.push({
      id: doc.actor?.idBase ?? 500, outfit: doc.actor?.outfit ?? "cat", variant: doc.actor?.variant ?? 0,
      at: [x, 0, z], view: "side", scale: 0.42,
      pose: { mode: doc.mode ?? "sit" },
    });
  }
  return out;
}

/** Effect helpers with the same beat-timed contract as the choreography. */
export const fallingBrick = (at: AnchorRef | [number, number, number], from: FrameRef, to: FrameRef, size: [number, number] = [0.55, 0.8]): FXEventDoc =>
  ({ type: "fallingBrick", ...(Array.isArray(at) ? { at } : { anchor: at }), from, to, size, progress: { kind: "linear", from, to }, order: 1 });

export const halo = (at: AnchorRef | [number, number, number], from: FrameRef, to: FrameRef): FXEventDoc =>
  ({ type: "halo", ...(Array.isArray(at) ? { at } : { anchor: at }), from, to, size: [0.65, 0.4], progress: { kind: "pop", from, to }, order: 2 });
