// Resumable render farm. Works for any composition.
// usage: node scripts/render_farm.mjs [scale] [workers] [chunkFrames] [outDir]
// env: COMP, OUT_DIR, SCALE, WORKERS, CONCURRENCY, CHUNK, BROWSER, GL
// scale accepts "1080p", "2k", "a/b" or a decimal. Reads engine/config/machine.json for defaults.
// Bundles once, reads durationInFrames, renders resumable chunks as child processes, retries a failed
// chunk once, then joins with the ffmpeg concat demuxer (-c copy). Writes <outDir>/render_farm.json.
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { ENGINE_DIR, serveBundle, createComposition, resolveScale, machineDefaults } from "../lib/runner.mjs";

const id = process.env.COMP || "PisaShort";
const machine = machineDefaults();
const rawArgs = process.argv.slice(2);
const filmIdx = rawArgs.indexOf("--film");
const filmPath = filmIdx >= 0 ? rawArgs.splice(filmIdx, 2)[1] : process.env.FILM;
const scaleArg = rawArgs[0] || process.env.SCALE || "1080p";
const workers = Math.max(1, Number(rawArgs[1] || process.env.WORKERS || machine.workers || 1));
const chunkFrames = Math.max(1, Number(rawArgs[2] || process.env.CHUNK || 256));
const outArg = rawArgs[3] || process.env.OUT_DIR || path.join(ENGINE_DIR, "out", id);
const inputProps = filmPath ? { film: JSON.parse(fs.readFileSync(filmPath, "utf8")) } : {};
const outDir = path.resolve(outArg);
const chunkDir = path.join(outDir, "chunks");
fs.mkdirSync(chunkDir, { recursive: true });
const remotionTmp = process.env.REMOTION_TMP;

const frames = (file) => {
  if (!fs.existsSync(file)) return 0;
  const r = spawnSync("ffprobe", ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames", "-of", "csv=p=0", file], { encoding: "utf8" });
  return Number((r.stdout || "").trim()) || 0;
};

let scale;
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
    const child = spawn(process.execPath, ["scripts/render.mjs", tmp, `${a}-${b}`, String(scale), String(machine.concurrency || 1)], {
      cwd: ENGINE_DIR,
      env: { ...process.env, SERVE_URL: serveUrl, COMP: id, REMOTION_TMP: remotionTmp, ...(filmPath ? { FILM: filmPath } : {}) },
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
console.log(`render farm: ${id} scale=${scaleArg} workers=${workers} chunk=${chunkFrames} out=${outDir}`);
const serveUrl = await serveBundle();
const composition = await createComposition({ serveUrl, id, inputProps });
const resolved = resolveScale(scaleArg, composition.width, composition.height);
scale = resolved.scale;
const duration = composition.durationInFrames;
console.log(`composition ${id}: ${duration} frames, ${composition.width}x${composition.height}; scale ${scaleArg} -> ${resolved.width}x${resolved.height}`);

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
  scale,
  width: resolved.width,
  height: resolved.height,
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
