// Assemble projects/<id>/07_cast/film.json from the project documents.
// usage: node engine/scripts/assemble_film.mjs <project-dir>
import fs from "node:fs";
import path from "node:path";

const project = process.argv[2];
if (!project) { console.error("usage: node engine/scripts/assemble_film.mjs <project-dir>"); process.exit(2); }
const root = path.resolve(project);
const read = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
const meta = read("project.json");
const film = {
  width: meta.width,
  height: meta.height,
  clock: read("04_timing/clock.json"),
  beats: read("05_shots/beats.json"),
  shots: read("05_shots/shots.json"),
  tracks: read("06_scene/tracks.json"),
  scene: read("06_scene/scene.json"),
  cast: read("07_cast/cast.json"),
  fx: read("07_cast/fx.json"),
};
const out = path.join(root, "07_cast/film.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(film, null, 2) + "\n");
console.log(`assembled ${out} (${fs.statSync(out).size} bytes)`);
