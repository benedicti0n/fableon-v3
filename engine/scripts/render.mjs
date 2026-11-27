// usage: node scripts/render.mjs <out.mp4> [from-to|all] [scale=1] [concurrency=1]   (COMP picks the composition)
// macOS defaults to ANGLE (Metal); Linux keeps swangle. BROWSER/GL/SERVE_URL override. See lib/runner.mjs.
import { serveBundle, createComposition, renderMediaRetry, chromiumOptions, browserOpt } from "../lib/runner.mjs";

const [out, range, scale = "1", conc = "1"] = process.argv.slice(2);
const id = process.env.COMP || "PisaShort";
const inputProps = process.env.PROPS ? JSON.parse(process.env.PROPS) : {};
const serveUrl = await serveBundle();
const composition = await createComposition({ serveUrl, id, inputProps });
const frameRange = range && range !== "all" ? range.split("-").map(Number) : null;
const t0 = Date.now(); let last = 0;
await renderMediaRetry({
  composition, serveUrl, codec: "h264", crf: 16, outputLocation: out, scale: Number(scale), concurrency: Number(conc),
  frameRange, chromiumOptions: chromiumOptions(), inputProps, timeoutInMilliseconds: 600000, muted: true, ...browserOpt(),
  onProgress: ({ renderedFrames }) => {
    const t = (Date.now() - t0) / 1000;
    if (t - last > 30) { last = t; console.log(`frames ${renderedFrames} t=${t.toFixed(0)}s ${(renderedFrames / t).toFixed(2)} fps`); }
  },
});
console.log("done", ((Date.now() - t0) / 1000).toFixed(1) + "s");
