// usage: node scripts/stills.mjs <outPrefix> <frame,frame,...> [scale]
// Bundles once, renders stills. On macOS the default GL backend is ANGLE (Metal); Linux keeps swangle.
// Set BROWSER to use a specific Chromium build, GL to override the backend.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ENGINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const remotionTmp = process.env.REMOTION_TMP || path.join(ENGINE_DIR, ".remotion-tmp");
fs.mkdirSync(remotionTmp, { recursive: true });
process.env.REMOTION_TMP = process.env.TEMP = process.env.TMP = process.env.TMPDIR = remotionTmp;

import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
const [prefix, frames, scale = "0.5"] = process.argv.slice(2);
const browserExecutable = process.env.BROWSER || null;
const chromiumOptions = { gl: process.env.GL || (process.platform === "darwin" ? "angle" : "swangle") };
const browserOpt = browserExecutable ? { browserExecutable } : {};
const id = process.env.COMP || "PisaShort";
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const t00 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
console.log("bundle", ((Date.now() - t00) / 1000).toFixed(1) + "s");
const composition = await selectComposition({ serveUrl, id, chromiumOptions, inputProps, ...browserOpt });
const onBrowserLog = (l) => { if (process.env.ALLLOG || l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
fs.mkdirSync(path.dirname(prefix), { recursive: true });
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale),
    chromiumOptions, inputProps, timeoutInMilliseconds: 300000, onBrowserLog, ...browserOpt });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
