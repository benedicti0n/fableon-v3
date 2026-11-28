// usage: node scripts/stills.mjs <outPrefix> <frame,frame,...> [scale=0.5] [jpegQuality=88]
// scale accepts "1080p", "2k", "a/b" or a decimal. COMP/BRIDGE_ENTRY pick the composition/entry.
// macOS defaults to ANGLE (Metal); Linux keeps swangle. BROWSER/GL/SCALE override. See lib/runner.mjs.
import fs from "node:fs";
import path from "node:path";
import { serveBundle, createComposition, renderStillRetry, chromiumOptions, browserOpt, resolveScale } from "../lib/runner.mjs";

const rawArgs = process.argv.slice(2);
const filmIdx = rawArgs.indexOf("--film");
const filmPath = filmIdx >= 0 ? rawArgs.splice(filmIdx, 2)[1] : process.env.FILM;
const [prefix, frames, scaleArg = process.env.SCALE || "0.5", quality = process.env.JPEG_QUALITY || "88"] = rawArgs;
const id = process.env.COMP || "PisaShort";
const inputProps = filmPath ? { film: JSON.parse(fs.readFileSync(filmPath, "utf8")) } : process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const t00 = Date.now();
const serveUrl = await serveBundle();
console.log("bundle", ((Date.now() - t00) / 1000).toFixed(1) + "s");
const composition = await createComposition({ serveUrl, id, inputProps });
const res = resolveScale(scaleArg, composition.width, composition.height);
console.log(`scale ${scaleArg} -> ${res.width}x${res.height}`);
const onBrowserLog = (l) => { if (process.env.ALLLOG || l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
fs.mkdirSync(path.dirname(prefix), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStillRetry({
    composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: Number(quality), scale: res.scale,
    chromiumOptions: chromiumOptions(), inputProps, timeoutInMilliseconds: 300000, onBrowserLog, ...browserOpt(),
  }, `still ${f}`);
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
