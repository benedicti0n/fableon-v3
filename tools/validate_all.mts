// Validate every authored document set: projects/*/ and tests/films/*/.
// - ajv against schemas/ (delegated to engine/scripts/validate.mjs)
// - catalog ids resolve (pieces, outfits, crowds, fx)
// - every expression parses
// usage: npx tsx tools/validate_all.mjs
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { pieceRegistry } from "../engine/src/core/library/pieces/index.ts";
import { outfitRegistry } from "../engine/src/core/library/outfits.ts";
import { fxRegistry } from "../engine/src/core/library/fx.ts";
import { CROWD_TYPES } from "../engine/src/core/library/crowds.ts";
import { parseExpr } from "../engine/src/core/data/expr.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = ["engine/scripts/validate.mjs"];
const runValidate = (target: string) => {
  const r = spawnSync(process.env.NODE || "node", [...args, target], { cwd: ROOT, encoding: "utf8" });
  if (r.status !== 0) {
    console.error(r.stdout || "", r.stderr || "");
    throw new Error(`validation failed: ${target}`);
  }
};
const read = (p: string) => JSON.parse(fs.readFileSync(p, "utf8"));
const crowdIds = new Set(CROWD_TYPES.map((c) => c.type));

const films: { name: string; doc: any }[] = [];
const errors: string[] = [];
const fail = (where: string, msg: string) => errors.push(`${where}: ${msg}`);

const projectDirs = fs.existsSync(path.join(ROOT, "projects"))
  ? fs.readdirSync(path.join(ROOT, "projects")).map((d) => path.join(ROOT, "projects", d)).filter((d) => fs.existsSync(path.join(d, "project.json")))
  : [];
for (const dir of projectDirs) {
  const rel = path.relative(ROOT, dir);
  runValidate(rel);
  const film = path.join(dir, "07_cast", "film.json");
  if (fs.existsSync(film)) films.push({ name: rel, doc: read(film) });
}
const filmDirs = fs.existsSync(path.join(ROOT, "tests", "films"))
  ? fs.readdirSync(path.join(ROOT, "tests", "films")).map((d) => path.join(ROOT, "tests", "films", d)).filter((d) => fs.existsSync(path.join(d, "film.json")))
  : [];
for (const dir of filmDirs) {
  const rel = path.relative(ROOT, dir);
  runValidate(path.join(rel, "film.json"));
  films.push({ name: rel, doc: read(path.join(dir, "film.json")) });
}

for (const { name, doc } of films) {
  for (const p of doc.scene?.pieces ?? []) {
    if (!pieceRegistry[p.type]) fail(name, `scene piece "${p.type}" is not in the registry`);
    if (p.visibleWhen) try { parseExpr(p.visibleWhen); } catch (e) { fail(name, `visibleWhen: ${(e as Error).message}`); }
  }
  for (const [shot, entry] of Object.entries<any>(doc.cast?.shots ?? {})) {
    for (const a of entry.actors ?? []) {
      if (!outfitRegistry[a.outfit]) fail(name, `shot ${shot}: outfit "${a.outfit}"`);
      if (a.when) try { parseExpr(a.when); } catch (e) { fail(name, `shot ${shot} when: ${(e as Error).message}`); }
      if (a.pose?.hammer?.expr) try { parseExpr(a.pose.hammer.expr); } catch (e) { fail(name, `shot ${shot} hammer expr: ${(e as Error).message}`); }
    }
    for (const c of entry.crowds ?? []) if (!crowdIds.has(c.type)) fail(name, `shot ${shot}: crowd "${c.type}"`);
  }
  for (const e of doc.fx?.events ?? []) {
    if (!fxRegistry[e.type]) fail(name, `fx "${e.type}" is not in the registry`);
    if (e.when) try { parseExpr(e.when); } catch (err) { fail(name, `fx when: ${(err as Error).message}`); }
  }
}

if (errors.length) {
  console.error(`validate_all: ${errors.length} catalog/expr error(s)`);
  for (const e of errors.slice(0, 40)) console.error("  " + e);
  process.exit(1);
}
console.log(`validate_all OK: ${projectDirs.length} project(s), ${filmDirs.length} test film(s), ${films.length} bundle(s)`);
