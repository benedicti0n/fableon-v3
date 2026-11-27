// usage: node scripts/render.mjs <out.mp4> [from-to] [scale] [concurrency]   (COMP env picks the composition)
import fs from "node:fs";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [out, range, scale = "1", conc = "1"] = process.argv.slice(2);
const browserExecutable = process.env.BROWSER || "/opt/pw-browsers/chromium_headless_shell";
const chromiumOptions = { gl: process.env.GL || "swangle" };
const id = process.env.COMP || "PisaShort";
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.BRIDGE_ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions, inputProps });
const frameRange = range && range !== "all" ? range.split("-").map(Number) : null;
const t0 = Date.now(); let last = 0;
await renderMedia({ composition, serveUrl, codec: "h264", crf: 16, outputLocation: out, scale: Number(scale), concurrency: Number(conc),
  frameRange, browserExecutable, chromiumOptions, inputProps, timeoutInMilliseconds: 600000, muted: true,
  onProgress: ({ renderedFrames }) => { const t = (Date.now() - t0) / 1000; if (t - last > 30) { last = t; console.log(`frames ${renderedFrames} t=${t.toFixed(0)}s ${(renderedFrames / t).toFixed(2)} fps`); } } });
console.log("done", ((Date.now() - t0) / 1000).toFixed(1) + "s");
