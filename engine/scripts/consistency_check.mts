// Check a story card plan against the film JSON that will render it.
// usage: consistency_check.mts <plan.json> <shots.json> <cast.json> <scene.json>
import fs from "node:fs";
import { checkConsistency } from "../src/core/consistency.ts";
const [plan, shots, cast, scene] = process.argv.slice(2);
if (!plan || !shots || !cast || !scene) { console.error("usage: consistency_check.mts plan.json shots.json cast.json scene.json"); process.exit(2); }
const read = (p: string) => JSON.parse(fs.readFileSync(p, "utf8"));
const errors = checkConsistency(read(plan), { shots: read(shots), cast: read(cast), scene: read(scene) });
for (const e of errors) console.error(`consistency: ${e}`);
if (errors.length) process.exit(1);
console.log("consistency ok");
