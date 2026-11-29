// Story-card -> film consistency: every card's subject, characters and pieces must exist in its shots.
import type { StoryDoc } from "./story.ts";

type Shot = { id: number; a: number; b: number; subjects?: string[]; stage?: string; cams?: unknown[] };
type CastShot = { actors?: { outfit?: string }[]; crowds?: { actor?: { outfit?: string } }[] };
type Piece = { id: string; type: string };
export type FilmLike = {
  shots: { shots: Shot[] };
  cast: { shots: Record<string, CastShot> };
  scene: { pieces: Piece[] };
};

const overlaps = (s: Shot, a: number, b: number) => s.a < b && s.b > a;

export function checkConsistency(doc: StoryDoc, film: FilmLike): string[] {
  const errors: string[] = [];
  const pieces = film.scene?.pieces ?? [];
  for (const card of doc.cards) {
    const shots = (film.shots?.shots ?? []).filter((s) => overlaps(s, card.a, card.b));
    if (!shots.length) { errors.push(`card ${card.id}: no shot covers ${card.a}-${card.b}`); continue; }
    const subjects = shots.flatMap((s) => s.subjects ?? []);
    if (!subjects.some((x) => x === card.subject || x.startsWith(`${card.subject}.`))) {
      errors.push(`card ${card.id}: subject "${card.subject}" is not in its shots (${subjects.join(", ") || "none"})`);
    }
    for (const character of card.characters) {
      const found = shots.some((s) => {
        const cast = film.cast?.shots?.[String(s.id)];
        const actors = (cast?.actors ?? []).map((a) => a.outfit);
        const crowds = (cast?.crowds ?? []).map((c) => c.actor?.outfit);
        return [...actors, ...crowds].includes(character);
      });
      if (!found) errors.push(`card ${card.id}: character "${character}" is not cast in its shots`);
    }
    for (const piece of card.pieces) {
      if (!pieces.some((p) => p.id === piece || p.type === piece)) errors.push(`card ${card.id}: piece "${piece}" is not in the scene`);
    }
  }
  return errors;
}
