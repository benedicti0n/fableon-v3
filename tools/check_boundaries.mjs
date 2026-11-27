// Fails if anything under engine/src/core imports from engine/src/videos (a video, e.g. Pisa).
// usage: node tools/check_boundaries.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CORE = path.join(ROOT, "engine", "src", "core");
const VIDEOS = path.join(ROOT, "engine", "src", "videos") + path.sep;
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(e.name)) files.push(p);
  }
};
walk(CORE);

const bad = [];
for (const file of files) {
  const text = fs.readFileSync(file, "utf8");
  const re = /(?:from\s+|import\s*\()\s*["']([^"']+)["']/g;
  for (let m; (m = re.exec(text));) {
    const spec = m[1];
    if (!spec.startsWith(".")) continue;
    const resolved = path.resolve(path.dirname(file), spec);
    if (resolved === path.join(ROOT, "engine", "src", "videos") || resolved.startsWith(VIDEOS) || /(^|\/)pisa(\/|$)/.test(spec)) {
      bad.push(`${path.relative(ROOT, file)} -> ${spec}`);
    }
  }
}

if (bad.length) {
  console.error("core/ must not import a video:\n" + bad.map((b) => "  " + b).join("\n"));
  process.exit(1);
}
console.log(`boundaries OK: ${files.length} core files import no videos`);
