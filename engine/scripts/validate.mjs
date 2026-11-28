// Validate a project's JSON documents against schemas/*.schema.json (draft 2020-12).
// usage: node engine/scripts/validate.mjs <project-dir>
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const projectArg = process.argv[2];
if (!projectArg) {
  console.error("usage: node engine/scripts/validate.mjs <project-dir>");
  process.exit(2);
}
const projectDir = path.resolve(projectArg);
const schemaDir = path.join(ROOT, "schemas");

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const schemas = new Map();
for (const file of fs.readdirSync(schemaDir).filter((f) => f.endsWith(".schema.json"))) {
  const schema = JSON.parse(fs.readFileSync(path.join(schemaDir, file), "utf8"));
  schemas.set(file, schema);
  ajv.addSchema(schema, schema.$id ?? `https://fablion.dev/schemas/${file}`);
}

if (projectArg.endsWith(".json")) {
  const data = JSON.parse(fs.readFileSync(projectDir, "utf8"));
  const validate = ajv.getSchema("https://fablion.dev/schemas/film.schema.json");
  if (!validate || !validate(data)) {
    for (const err of validate?.errors ?? []) console.error(`${projectArg}: ${err.instancePath || "/"} ${err.message}`);
    process.exit(1);
  }
  console.log(`validated ${path.basename(projectArg)} against film.schema.json`);
  process.exit(0);
}

const schemaIdx = process.argv.indexOf("--schema");
if (schemaIdx >= 0) {
  const schemaFile = process.argv[schemaIdx + 1];
  const schema = schemas.get(path.basename(schemaFile)) ?? schemas.get(schemaFile);
  if (!schema) { console.error(`unknown schema ${schemaFile}`); process.exit(2); }
  const input = fs.readFileSync(0, "utf8");
  let data;
  try { data = JSON.parse(input); } catch (e) { console.error(`invalid JSON: ${e.message}`); process.exit(1); }
  const validate = ajv.getSchema(schema.$id ?? `https://fablion.dev/schemas/${path.basename(schemaFile)}`);
  if (!validate || !validate(data)) {
    for (const err of validate?.errors ?? []) console.error(`${err.instancePath || "/"} ${err.message}`);
    process.exit(1);
  }
  console.log("valid");
  process.exit(0);
}

const DOCS = [
  ["project.json", "project.schema.json"],
  ["01_research/facts.json", "facts.schema.json"],
  ["02_script/script.json", "script.schema.json"],
  ["04_timing/words.json", "words.schema.json"],
  ["04_timing/clock.json", "clock.schema.json"],
  ["05_shots/beats.json", "beats.schema.json"],
  ["05_shots/shots.json", "shots.schema.json"],
  ["06_scene/tracks.json", "tracks.schema.json"],
  ["06_scene/scene.json", "scene.schema.json"],
  ["07_cast/cast.json", "cast.schema.json"],
  ["07_cast/fx.json", "fx.schema.json"],
  ["07_cast/events.json", "events.schema.json"],
  ["10_score/score.json", "score.schema.json"],
  ["11_sfx/cues.json", "cues.schema.json"],
  ["12_mix/mix.json", "mix.schema.json"],
  ["07_cast/film.json", "film.schema.json"],
];

let errors = 0;
let checked = 0;
for (const [relative, schemaFile] of DOCS) {
  const file = path.join(projectDir, relative);
  if (!fs.existsSync(file)) continue;
  const schema = schemas.get(schemaFile);
  if (!schema) {
    console.error(`${relative}: no schema ${schemaFile}`);
    errors++;
    continue;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`${relative}: invalid JSON: ${e.message}`);
    errors++;
    continue;
  }
  const validate = ajv.getSchema(schema.$id ?? `https://fablion.dev/schemas/${schemaFile}`);
  checked++;
  if (!validate(data)) {
    for (const err of validate.errors ?? []) {
      console.error(`${relative}: ${err.instancePath || "/"} ${err.message}`);
    }
    errors += validate.errors?.length ?? 1;
  }
}
if (errors) {
  console.error(`validation failed: ${errors} error(s) in ${checked} document(s)`);
  process.exit(1);
}
console.log(`validated ${checked} document(s) against ${schemas.size} schema(s)`);
