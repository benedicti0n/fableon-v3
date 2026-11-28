// Write docs/catalog.json from the code metadata (run with Node 22 --experimental-strip-types).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATALOG } from "./catalog-data.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const out = path.join(root, "docs/catalog.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(CATALOG, null, 2) + "\n");
const counts = {
  pieces: CATALOG.pieces.length,
  outfits: CATALOG.outfits.length,
  poses: CATALOG.poses.length,
  expressions: CATALOG.expressions.length,
  props: CATALOG.props.length,
  fx: CATALOG.fx.length,
  easing: CATALOG.easing.length,
  camera: CATALOG.cameraKinds.length,
  crowds: CATALOG.crowds.length,
};
console.log(`catalog ${out}`, counts);
