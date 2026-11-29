// Generate 05_shots/plan.md from 05_shots/plan.json (story cards).
import fs from "node:fs";
const file = process.argv[2];
if (!file) { console.error("usage: plan_md.mts <plan.json>"); process.exit(2); }
const doc = JSON.parse(fs.readFileSync(file, "utf8"));
let md = "# Shot plan\n\n| # | frames | line (beat) | what we see (setting · characters & action) | camera | visual joke / reaction | sound hit |\n|---|---|---|---|---|---|---|\n";
for (const c of doc.cards) {
  md += `| ${c.id} | ${c.a}–${c.b} | ${c.line} ${c.beat} | ${c.setting} · ${c.action} | ${c.camera} (${c.size}, ${c.distance_m} m) | ${c.joke || "—"} | ${c.sound_hit} |\n`;
}
const out = file.replace(/plan\.json$/, "plan.md");
fs.writeFileSync(out, md);
console.log(`wrote ${out} (${doc.cards.length} cards)`);
