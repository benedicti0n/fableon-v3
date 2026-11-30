// One subject resolver shared by the framing measurement and the solver. DOM-free.
import { pieceBoxes, unionBox, type Box } from "../probe.ts";
import type { FilmDoc } from "../data/film.ts";

export type V3 = [number, number, number];
export type Primary = { id: string; base: V3; height: number; box: Box };

const actorHeight = (outfit: string) => outfit === "cat" ? 0.6 : outfit === "pigeon" ? 0.3 : 1.75;

export function resolvePrimary(doc: FilmDoc, shotId: number, primaryId: string, frame: number): Primary | null {
  const [pieceId, anchor] = primaryId.split(".");
  const piece = doc.scene.pieces.find((p) => p.id === pieceId);
  if (piece) {
    if (anchor === "crack" || anchor === "northCrack") {
      const pr = (piece.params ?? {}) as Record<string, number>;
      const h = typeof pr.height === "number" ? pr.height : 50;
      const base: V3 = [0, 8, -6];
      return { id: primaryId, base, height: Math.max(4, h - 12), box: { min: [base[0] - 6, 8, -8], max: [base[0] + 6, 8 + h - 4, -5] } };
    }
    const boxes = pieceBoxes(piece);
    if (!boxes.length) return null;
    const b = unionBox(boxes);
    const foot = boxes[0];
    return { id: primaryId, base: [(foot.min[0] + foot.max[0]) / 2, b.min[1], (foot.min[2] + foot.max[2]) / 2], height: b.max[1] - b.min[1], box: b };
  }
  const actors: { id?: number; outfit: string; at?: V3; scale?: number; move?: { from?: number; velocity: [number, number]; up?: number } }[] =
    ((doc.cast.shots as Record<string, { actors?: unknown[] }>)[String(shotId)]?.actors ?? []) as never;
  const group = ["group", "crowd", "town", "rescuers"].includes(primaryId);
  const chosen = group ? actors : actors.filter((a) => String(a.id) === primaryId || a.outfit === primaryId);
  if (!chosen.length) return null;
  const pts = chosen.map((a) => {
    let at = a.at ?? [0, 0, 0];
    if (a.move && frame >= (typeof a.move.from === "number" ? a.move.from : 0)) {
      const dt = (frame - (typeof a.move.from === "number" ? a.move.from : 0)) / doc.clock.fps;
      at = [at[0] + a.move.velocity[0] * dt, at[1] + (a.move.up ?? 0) * dt, at[2] + a.move.velocity[1] * dt];
    }
    return at;
  });
  const base: V3 = [pts.reduce((s, p) => s + p[0], 0) / pts.length, Math.min(...pts.map((p) => p[1])), pts.reduce((s, p) => s + p[2], 0) / pts.length];
  const height = Math.max(...chosen.map((a) => actorHeight(a.outfit) * (a.scale ?? 1)));
  const b: Box = { min: [base[0] - 2, base[1], base[2] - 2], max: [base[0] + 2, base[1] + height, base[2] + 2] };
  return { id: primaryId, base, height, box: b };
}
