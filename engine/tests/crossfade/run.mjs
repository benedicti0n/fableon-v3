// Crossfade integration test: render the two Pisa dissolve windows and assert the exact frame count.
// These ranges mount a second ThreeCanvas and unmount it (the old dispose={null} crash).
// usage: node tests/crossfade/run.mjs
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ENGINE_DIR, serveBundle, createComposition, renderMediaRetry, chromiumOptions, browserOpt, machineDefaults } from "../../lib/runner.mjs";

process.chdir(ENGINE_DIR);
const outDir = path.join(ENGINE_DIR, "out", "tests");
fs.mkdirSync(outDir, { recursive: true });
const ranges = [[498, 512], [958, 972]];
const t0 = Date.now();
const serveUrl = await serveBundle();
const composition = await createComposition({ serveUrl, id: "PisaShort" });
const concurrency = Number(machineDefaults().concurrency || 1);

for (const [a, b] of ranges) {
  const out = path.join(outDir, `crossfade_${a}-${b}.mp4`);
  fs.rmSync(out, { force: true });
  await renderMediaRetry({
    composition, serveUrl, codec: "h264", crf: 16, outputLocation: out, scale: 0.5, concurrency,
    frameRange: [a, b], chromiumOptions: chromiumOptions(), timeoutInMilliseconds: 600000, muted: true, ...browserOpt(),
  }, `crossfade ${a}-${b}`);
  const r = spawnSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", out], { encoding: "utf8" });
  const n = Number((r.stdout || "").trim());
  const expected = b - a + 1;
  if (n !== expected) {
    console.error(`crossfade ${a}-${b} FAIL: ${n}/${expected} frames`);
    process.exit(1);
  }
  console.log(`crossfade ${a}-${b} PASS: ${n} frames`);
}
console.log(`crossfade PASS in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
