// Export 07_cast/events.json from the assembled film bundle (S7 output).
// usage: npx tsx engine/scripts/events.mts <project-dir>
import fs from "node:fs";
import path from "node:path";
import { buildEvents } from "../src/core/data/events.ts";

const project = process.argv[2];
if (!project) { console.error("usage: npx tsx engine/scripts/events.mts <project-dir>"); process.exit(2); }
const root = path.resolve(project);
const film = JSON.parse(fs.readFileSync(path.join(root, "07_cast", "film.json"), "utf8"));
const doc = buildEvents({
  fps: film.clock.fps, total: film.clock.total, beats: film.beats, shots: film.shots,
  tracks: film.tracks, scene: film.scene, cast: film.cast, fx: film.fx,
});
const out = path.join(root, "07_cast", "events.json");
fs.writeFileSync(out, JSON.stringify(doc, null, 2) + "\n");
console.log(`events ${out}: ${doc.events.length} events`);
