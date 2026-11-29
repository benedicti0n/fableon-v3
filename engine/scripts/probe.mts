// Probe a film before rendering: camera framing, subjects, near-lens objects and camera collisions.
// usage: npx tsx engine/scripts/probe.mts <film.json> [--out probe.json] [--allow-near]
import fs from "node:fs";
import { probeFilm } from "../src/core/probe.ts";

const file = process.argv[2];
if (!file) { console.error("usage: probe.mts <film.json> [--out probe.json]"); process.exit(2); }
const doc = JSON.parse(fs.readFileSync(file, "utf8"));
const { frames, issues } = probeFilm(doc);
const outIdx = process.argv.indexOf("--out");
if (outIdx >= 0 && process.argv[outIdx + 1]) fs.writeFileSync(process.argv[outIdx + 1], JSON.stringify({ frames, issues }, null, 1));
console.log(JSON.stringify({
  frames: frames.length,
  shots: [...new Set(frames.map((f) => f.shot))].length,
  issues: issues.slice(0, 20),
  issueCount: issues.length,
  sample: frames.slice(0, 3),
}, null, 1));
if (issues.length) process.exit(1);
