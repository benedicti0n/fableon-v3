// usage: node scripts/stills.mjs <outPrefix> <frame,frame,...> [scale=0.5] [jpegQuality=88]
// BUNDLE_ENTRY / BRIDGE_ENTRY can point at another Remotion entry; COMP picks the composition (default PisaShort).
// macOS defaults to ANGLE (Metal); Linux keeps swangle. BROWSER/GL override. See lib/runner.mjs.
import fs from "node:fs";
import path from "node:path";
import { serveBundle, createComposition, renderStillRetry, chromiumOptions, browserOpt } from "../lib/runner.mjs";

const [prefix, frames, scale = "0.5", quality = "88"] = process.argv.slice(2);
const id = process.env.COMP || "PisaShort";
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const t00 = Date.now();
const serveUrl = await serveBundle();
console.log("bundle", ((Date.now() - t00) / 1000).toFixed(1) + "s");
const composition = await createComposition({ serveUrl, id, inputProps });
const onBrowserLog = (l) => { if (process.env.ALLLOG || l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
fs.mkdirSync(path.dirname(prefix), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStillRetry({
    composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: Number(quality), scale: Number(scale),
    chromiumOptions: chromiumOptions(), inputProps, timeoutInMilliseconds: 300000, onBrowserLog, ...browserOpt(),
  }, `still ${f}`);
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
