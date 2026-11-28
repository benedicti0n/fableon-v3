// Generate projects/<id>/13_qa/planned.json from shots/beats (cuts, flashes, kicks, shakes, xfades).
// usage: node engine/scripts/planned.mjs <project-dir>
import fs from "node:fs";
import path from "node:path";

const project = process.argv[2];
if (!project) { console.error("usage: node engine/scripts/planned.mjs <project-dir>"); process.exit(2); }
const root = path.resolve(project);
const read = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
const shotsDoc = read("05_shots/shots.json");
const beats = read("05_shots/beats.json");
const ref = (v) => {
  if (typeof v === "number") return v;
  const m = /^@([A-Za-z_][A-Za-z0-9_]*)([+-]\d+)?$/.exec(String(v).trim());
  if (!m || !beats[m[1]]) throw new Error(`bad frame ref ${v}`);
  return beats[m[1]].frame + (m[2] ? Number(m[2]) : 0);
};
const shots = shotsDoc.shots.map((s) => ({ id: s.id, a: ref(s.a), b: ref(s.b) }));
const xfade = Object.entries(shotsDoc.xfade ?? {}).map(([id, x]) => {
  const s = shots.find((q) => q.id === Number(id));
  return [Math.floor(s.a - x / 2), Math.ceil(s.a + x / 2)];
});
const planned = [];
for (const f of shotsDoc.flashes ?? []) { const a = ref(f); planned.push([a, a + 4]); }
for (const [f] of shotsDoc.kicks ?? []) { const a = ref(f); planned.push([a - 8, a + 8]); }
for (const s of shotsDoc.shakes ?? []) planned.push([ref(s.from) - 2, ref(s.to) + 2]);
if (beats.FALL0 && beats.REW1) planned.push([beats.FALL0.frame, beats.REW1.frame + 2]);
const fxPath = path.join(root, "07_cast/fx.json");
if (fs.existsSync(fxPath)) {
  const fx = JSON.parse(fs.readFileSync(fxPath, "utf8"));
  for (const e of fx.events ?? []) {
    const a = e.from === undefined ? 0 : ref(e.from);
    const b = e.to === undefined ? 0 : ref(e.to);
    if (b > a) planned.push([Math.floor(a) - 1, Math.ceil(b) + 1]);
  }
}
const out = path.join(root, "13_qa/planned.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ shots, xfade, planned }, null, 1) + "\n");
console.log(`planned ${out}: ${planned.length} ranges`);
