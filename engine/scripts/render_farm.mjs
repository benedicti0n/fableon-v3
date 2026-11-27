// Resumable render farm for the Pisa composition.
// usage: node scripts/render_farm.mjs [scale=1] [workers=1] [chunkFrames=256]
// env: COMP (default PisaShort), BROWSER, GL, REMOTION_TMP, WORKERS, CHUNK
// Bundles once, reads durationInFrames, renders resumable chunks as child processes,
// retries a failed chunk once, then joins with the ffmpeg concat demuxer (-c copy).
// Result: out/pisa/video_silent.mp4 and out/pisa/render_farm.json
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ENGINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const remotionTmp = process.env.REMOTION_TMP || path.join(ENGINE_DIR, ".remotion-tmp");
fs.mkdirSync(remotionTmp, { recursive: true });
process.env.REMOTION_TMP = process.env.TEMP = process.env.TMP = process.env.TMPDIR = remotionTmp;

import { bundle } from "@remotion/bundler";
import { selectComposition } from "@remotion/renderer";

const scale = process.argv[2] || "1";
const workers = Math.max(1, Number(process.argv[3] || process.env.WORKERS || 1));
const chunkFrames = Math.max(1, Number(process.argv[4] || process.env.CHUNK || 256));
const id = process.env.COMP || "PisaShort";
const browserExecutable = process.env.BROWSER || null;
const chromiumOptions = { gl: process.env.GL || (process.platform === "darwin" ? "angle" : "swangle") };
const browserOpt = browserExecutable ? { browserExecutable } : {};
const outDir = path.join(ENGINE_DIR, "out", "pisa");
const chunkDir = path.join(outDir, "chunks");
fs.mkdirSync(chunkDir, { recursive: true });

const frames = (file) => {
  if (!fs.existsSync(file)) return 0;
  const r = spawnSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", file], { encoding: "utf8" });
  return Number((r.stdout || "").trim()) || 0;
};

async function runChunk(a, b, attempt) {
  const name = `c_${String(a).padStart(4, "0")}-${String(b).padStart(4, "0")}`;
  const final = path.join(chunkDir, `${name}.mp4`);
  const expected = b - a + 1;
  if (frames(final) === expected) return { name, a, b, expected, skipped: true, seconds: 0, retried: false };
  const tmp = path.join(chunkDir, `${name}.tmp.mp4`);
  fs.rmSync(tmp, { force: true });
  const log = fs.openSync(path.join(chunkDir, `log_${name}.txt`), "w");
  const t0 = Date.now();
  await new Promise((resolve) => {
    const child = spawn(process.execPath, ["scripts/render.mjs", tmp, `${a}-${b}`, scale, "1"], {
      cwd: ENGINE_DIR,
      env: { ...process.env, SERVE_URL: serveUrl, COMP: id, REMOTION_TMP: remotionTmp },
      stdio: ["ignore", log, log],
    });
    child.on("close", resolve);
  });
  fs.closeSync(log);
  const n = frames(tmp);
  if (n !== expected) {
    fs.rmSync(tmp, { force: true });
    if (attempt === 1) {
      console.log(`chunk ${name}: got ${n}/${expected}, retrying once`);
      return runChunk(a, b, 2);
    }
    throw new Error(`chunk ${name} failed after retry (${n}/${expected} frames)`);
  }
  fs.renameSync(tmp, final);
  const seconds = (Date.now() - t0) / 1000;
  console.log(`chunk ${name}: ${expected} frames in ${seconds.toFixed(1)}s`);
  return { name, a, b, expected, skipped: false, seconds, retried: attempt > 1 };
}

async function join(ranges) {
  const files = ranges.map(([a, b]) => `c_${String(a).padStart(4, "0")}-${String(b).padStart(4, "0")}.mp4`);
  const list = path.join(chunkDir, "list.txt");
  fs.writeFileSync(list, files.map((f) => `file '${path.join(chunkDir, f)}'`).join("\n") + "\n");
  const out = path.join(outDir, "video_silent.mp4");
  fs.rmSync(out, { force: true });
  await new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", out], { stdio: "inherit" });
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg concat exited ${code}`))));
  });
  return out;
}

const tStart = Date.now();
console.log(`render farm: ${id} scale=${scale} workers=${workers} chunk=${chunkFrames}`);
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.BRIDGE_ENTRY || path.join(ENGINE_DIR, "src/index.ts")), publicDir: path.join(ENGINE_DIR, "public") });
let composition;
for (let attempt = 1; ; attempt++) {
  try {
    composition = await selectComposition({ serveUrl, id, chromiumOptions, ...browserOpt });
    break;
  } catch (e) {
    if (attempt >= 3) throw e;
    console.log(`selectComposition failed (${e.message.slice(0, 120)}), retrying`);
    await new Promise((r) => setTimeout(r, 5000));
  }
}
const duration = composition.durationInFrames;
console.log(`composition ${id}: ${duration} frames, ${composition.width}x${composition.height}`);

const ranges = [];
for (let a = 0; a < duration; a += chunkFrames) ranges.push([a, Math.min(a + chunkFrames - 1, duration - 1)]);

const results = [];
let next = 0;
async function worker() {
  while (next < ranges.length) {
    const [a, b] = ranges[next++];
    results.push(await runChunk(a, b, 1));
  }
}
await Promise.all(Array.from({ length: Math.min(workers, ranges.length) }, worker));

const out = await join(ranges);
const total = frames(out);
const wall = (Date.now() - tStart) / 1000;
const summary = {
  composition: id,
  durationInFrames: duration,
  scale: Number(scale),
  workers,
  chunkFrames,
  wallSeconds: Number(wall.toFixed(1)),
  fps: Number((duration / wall).toFixed(2)),
  output: out,
  outputFrames: total,
  chunks: results.sort((x, y) => x.a - y.a),
};
fs.writeFileSync(path.join(outDir, "render_farm.json"), JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary, null, 2));
if (total !== duration) {
  console.error(`ERROR: joined video has ${total} frames, expected ${duration}`);
  process.exit(1);
}
