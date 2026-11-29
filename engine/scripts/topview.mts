// Top view of a film plan: piece footprints, actors and one camera frustum wedge per shot.
// usage: npx tsx engine/scripts/topview.mts <film.json> <out.png>
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pieceBoxes, probeFilm, SOLID, unionBox } from "../src/core/probe.ts";
import type { FilmDoc } from "../src/core/data/film.ts";

const filmPath = process.argv[2];
const out = process.argv[3] ?? "topview.png";
if (!filmPath) { console.error("usage: topview.mts <film.json> <out.png>"); process.exit(2); }
const doc = JSON.parse(fs.readFileSync(filmPath, "utf8")) as FilmDoc & { width?: number; height?: number };
const { frames, issues } = probeFilm(doc);

const pieces = doc.scene.pieces.map((p) => ({
  id: p.id, type: p.type, boxes: pieceBoxes(p),
}));
const actors: { shot: number; id: number | string; outfit: string; at: [number, number, number] }[] = [];
const cast = doc.cast.shots as Record<string, { actors?: { id?: number; outfit: string; at?: [number, number, number] }[] }>;
for (const [shot, cs] of Object.entries(cast)) {
  for (const a of cs.actors ?? []) {
    if (a.at) actors.push({ shot: Number(shot), id: a.id ?? a.outfit, outfit: a.outfit, at: a.at });
  }
}

const width = doc.width ?? 1080, height = doc.height ?? 1920;
const first = new Map<number, (typeof frames)[number]>();
for (const f of frames) if (!first.has(f.shot)) first.set(f.shot, f);
const cameras = [...first.values()].map((f) => {
  const [px, , pz] = f.cam.pos, [lx, , lz] = f.cam.look;
  const dist = Math.hypot(lx - px, lz - pz) || 1;
  const hfov = 2 * Math.atan(Math.tan((f.cam.fov * Math.PI) / 360) * (width / height));
  const inside = doc.scene.pieces.find((p) => SOLID.has(p.type) && pieceBoxes(p).some((b) =>
    px >= b.min[0] && px <= b.max[0] && f.cam.pos[1] >= b.min[1] && f.cam.pos[1] <= b.max[1] && pz >= b.min[2] && pz <= b.max[2]))?.id ?? null;
  let clearance = Infinity;
  for (const p of doc.scene.pieces) {
    if (!SOLID.has(p.type)) continue;
    for (const b of pieceBoxes(p)) {
      const dx = Math.max(b.min[0] - px, 0, px - b.max[0]);
      const dy = Math.max(b.min[1] - f.cam.pos[1], 0, f.cam.pos[1] - b.max[1]);
      const dz = Math.max(b.min[2] - pz, 0, pz - b.max[2]);
      clearance = Math.min(clearance, Math.hypot(dx, dy, dz));
    }
  }
  return { shot: f.shot, pos: f.cam.pos, look: f.cam.look, fov: f.cam.fov, hfov, inside, clearance: Number.isFinite(clearance) ? clearance : null };
});

const all = [
  ...pieces.flatMap((p) => p.boxes),
  ...actors.map((a) => ({ min: [a.at[0], 0, a.at[2]], max: [a.at[0], 0, a.at[2]] })),
  ...cameras.map((c) => ({ min: [c.pos[0], 0, c.pos[2]], max: [c.pos[0], 0, c.pos[2]] })),
];
const u = unionBox(all as { min: [number, number, number]; max: [number, number, number] }[]);
const data = { pieces, actors, cameras, bounds: u, issues: issues.filter((i) => i.kind === "camera-inside" || i.kind === "near-lens") };
const jsonPath = out.replace(/\.png$/i, "") + ".json";
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(jsonPath, JSON.stringify(data, null, 1));

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const py = path.join(scriptDir, "topview.py");
const venv = path.resolve(scriptDir, "../../.venv/bin/python");
const python = fs.existsSync(venv) ? venv : "python3";
execFileSync(python, [py, jsonPath, out], { stdio: "inherit" });
console.log(JSON.stringify({ out, json: jsonPath, pieces: pieces.length, cameras: cameras.length, actors: actors.length,
  inside: cameras.filter((c) => c.inside).map((c) => c.shot),
  tight: cameras.filter((c) => !c.inside && c.clearance !== null && c.clearance < 1.5).map((c) => c.shot),
  issues: data.issues.length }, null, 1));
if (data.issues.length) process.exitCode = 1;
