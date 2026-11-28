import fs from "node:fs";
// usage: node scripts/render.mjs <out.mp4> [from-to|all] [scale=1] [concurrency=1]   (COMP picks the composition)
// scale accepts "1080p", "2k", "a/b" or a decimal. macOS defaults to ANGLE (Metal); Linux keeps swangle.
// BROWSER/GL/SERVE_URL/SCALE/CONCURRENCY override. See lib/runner.mjs.
import { serveBundle, createComposition, renderMediaRetry, chromiumOptions, browserOpt, resolveScale, machineDefaults } from "../lib/runner.mjs";

const rawArgs = process.argv.slice(2);
const filmIdx = rawArgs.indexOf("--film");
const filmPath = filmIdx >= 0 ? rawArgs.splice(filmIdx, 2)[1] : process.env.FILM;
const [out, range, scaleArg = process.env.SCALE || "1", concArg = process.env.CONCURRENCY] = rawArgs;
const id = process.env.COMP || "PisaShort";
const inputProps = filmPath ? { film: JSON.parse(fs.readFileSync(filmPath, "utf8")) } : process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const serveUrl = await serveBundle();
const composition = await createComposition({ serveUrl, id, inputProps });
const res = resolveScale(scaleArg, composition.width, composition.height);
const conc = Number(concArg || machineDefaults().concurrency || 1);
const frameRange = range && range !== "all" ? range.split("-").map(Number) : null;
const t0 = Date.now(); let last = 0;
await renderMediaRetry({
  composition, serveUrl, codec: "h264", crf: 16, outputLocation: out, scale: res.scale, concurrency: conc,
  frameRange, chromiumOptions: chromiumOptions(), inputProps, timeoutInMilliseconds: 600000, muted: true, ...browserOpt(),
  onProgress: ({ renderedFrames }) => {
    const t = (Date.now() - t0) / 1000;
    if (t - last > 30) { last = t; console.log(`frames ${renderedFrames} t=${t.toFixed(0)}s ${(renderedFrames / t).toFixed(2)} fps`); }
  },
});
console.log("done", ((Date.now() - t0) / 1000).toFixed(1) + "s");
