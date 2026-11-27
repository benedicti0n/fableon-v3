// usage: node scripts/render.mjs <out.mp4> [from-to|all] [scale] [concurrency]   (COMP env picks the composition)
// macOS defaults to ANGLE (Metal); Linux keeps swangle. Set BROWSER to use a specific Chromium build, GL to override.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ENGINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const remotionTmp = process.env.REMOTION_TMP || path.join(ENGINE_DIR, ".remotion-tmp");
fs.mkdirSync(remotionTmp, { recursive: true });
process.env.REMOTION_TMP = process.env.TEMP = process.env.TMP = process.env.TMPDIR = remotionTmp;

import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
const [out, range, scale = "1", conc = "1"] = process.argv.slice(2);
const browserExecutable = process.env.BROWSER || null;
const chromiumOptions = { gl: process.env.GL || (process.platform === "darwin" ? "angle" : "swangle") };
const browserOpt = browserExecutable ? { browserExecutable } : {};
const id = process.env.COMP || "PisaShort";
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const serveUrl = process.env.SERVE_URL
  ? process.env.SERVE_URL
  : await bundle({ entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, chromiumOptions, inputProps, ...browserOpt });
const frameRange = range && range !== "all" ? range.split("-").map(Number) : null;
const t0 = Date.now(); let last = 0;
await renderMedia({ composition, serveUrl, codec: "h264", crf: 16, outputLocation: out, scale: Number(scale), concurrency: Number(conc),
  frameRange, chromiumOptions, inputProps, timeoutInMilliseconds: 600000, muted: true, ...browserOpt,
  onProgress: ({ renderedFrames }) => { const t = (Date.now() - t0) / 1000; if (t - last > 30) { last = t; console.log(`frames ${renderedFrames} t=${t.toFixed(0)}s ${(renderedFrames / t).toFixed(2)} fps`); } } });
console.log("done", ((Date.now() - t0) / 1000).toFixed(1) + "s");
