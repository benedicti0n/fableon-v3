// Write docs/catalog.json from the code metadata (run with Node 22 --experimental-strip-types).
// usage: node engine/scripts/catalog.mjs [--check]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATALOG } from "./catalog-data.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "docs/catalog.json");
const json = JSON.stringify(CATALOG, null, 2) + "\n";
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(out) ? fs.readFileSync(out, "utf8") : "";
  if (cur !== json) { console.error(`docs/catalog.json is stale; run: node engine/scripts/catalog.mjs`); process.exit(1); }
  console.log("catalog up to date");
} else {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, json);
  const counts = {
    pieces: CATALOG.pieces.length, crowds: CATALOG.crowds.length, outfits: CATALOG.outfits.length,
    poses: CATALOG.poses.length, expressions: CATALOG.expressions.length, props: CATALOG.props.length,
    fx: CATALOG.fx.length, easing: CATALOG.easing.length, camera: CATALOG.cameraKinds.length,
    exprFunctions: CATALOG.exprFunctions.length,
  };
  console.log(`catalog ${out}`, counts);
}
