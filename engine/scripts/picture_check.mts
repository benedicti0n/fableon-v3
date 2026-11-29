// Model-independent picture checks on a film from its story cards.
// usage: picture_check.mts <plan.json> <film.json> [--json out]
import fs from "node:fs";
import { probeFilm } from "../src/core/probe.ts";
import { checkPicture } from "../src/core/picture.ts";
const [planPath, filmPath] = process.argv.slice(2);
if (!planPath || !filmPath) { console.error("usage: picture_check.mts plan.json film.json"); process.exit(2); }
const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));
const film = JSON.parse(fs.readFileSync(filmPath, "utf8"));
const probe = probeFilm(film);
const issues = [...probe.issues.filter((i) => i.kind === "camera-inside" || i.kind === "subject").map((i) => ({ shot: -1, frame: i.frame, check: i.kind, value: 0, threshold: 0, hint: i.message })), ...checkPicture(plan, probe.frames, film.shots.shots, (film.shots.shakes ?? []).length > 0)];
const outIdx = process.argv.indexOf("--json");
if (outIdx >= 0 && process.argv[outIdx + 1]) fs.writeFileSync(process.argv[outIdx + 1], JSON.stringify({ frames: probe.frames.length, issues }, null, 1));
console.log(JSON.stringify({ frames: probe.frames.length, issueCount: issues.length, issues: issues.slice(0, 30) }, null, 1));
process.exit(issues.length ? 1 : 0);
