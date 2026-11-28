// Boundary check for the data layer:
//  - core/ imports nothing from reference/ (the Pisa reference video) or videos/
//  - the reference video is imported only by the PisaShort composition in Root.tsx and by the parity tests
//  - there is no engine/src/videos directory any more (the bridge is gone)
// usage: node tools/check_boundaries.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "engine", "src");
const CORE = path.join(SRC, "core") + path.sep;
const REF = path.join(SRC, "reference") + path.sep;
const VIDEOS = path.join(SRC, "videos");

const files = [];
const walk = (dir) => {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
};
walk(SRC);

const importsOf = (file) => {
  const text = fs.readFileSync(file, "utf8");
  const out = [];
  const re = /(?:from\s+|import\s*\()\s*["']([^"']+)["']/g;
  for (let m; (m = re.exec(text));) if (m[1].startsWith(".")) out.push(path.resolve(path.dirname(file), m[1]));
  return out;
};

const bad = [];
for (const file of files) {
  const inCore = file.startsWith(CORE);
  const inRef = file.startsWith(REF);
  const isRoot = path.basename(file) === "Root.tsx";
  for (const resolved of importsOf(file)) {
    if (inCore && (resolved.startsWith(REF) || resolved.startsWith(VIDEOS + path.sep))) {
      bad.push(`${path.relative(ROOT, file)} -> ${path.relative(ROOT, resolved)} (core must not import reference/videos)`);
    }
    if (!inRef && !isRoot && resolved.startsWith(REF)) {
      bad.push(`${path.relative(ROOT, file)} -> ${path.relative(ROOT, resolved)} (only PisaShort and parity tests may use the reference)`);
    }
  }
}
if (fs.existsSync(VIDEOS)) bad.push("engine/src/videos still exists (the bridge must be deleted)");

if (bad.length) {
  console.error("boundary violations:\n" + bad.map((b) => "  " + b).join("\n"));
  process.exit(1);
}
console.log(`boundaries OK: ${files.length} source files; core imports no reference/videos; reference only in PisaShort`);
