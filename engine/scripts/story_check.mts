// Validate 05_shots/plan.json against the story rubric.
import fs from "node:fs";
import { validateStory } from "../src/core/story.ts";
const file = process.argv[2];
if (!file) { console.error("usage: story_check.mts <plan.json>"); process.exit(2); }
const doc = JSON.parse(fs.readFileSync(file, "utf8"));
const errors = validateStory(doc);
for (const e of errors) console.error(`plan: ${e}`);
if (errors.length) process.exit(1);
console.log(`story plan ok: ${doc.cards.length} cards`);
