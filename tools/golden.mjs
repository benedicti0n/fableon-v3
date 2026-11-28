// Golden-still regression for a video. Renders the baseline frames with the current code and compares
// each with engine/tests/golden/<name>/ using ffmpeg SSIM.
// usage: node tools/golden.mjs [--frames 30,340] [--name pisa] [--baseline pisa] [--comp PisaShort] [--film film.json] [--threshold 0.985] [--report dir]
// Writes reports/phase1/golden-latest.md and reports/phase1/golden-failures*.jpg; exits nonzero on failure.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ENGINE_DIR, REPO_DIR, serveBundle, createComposition, renderStillRetry, chromiumOptions, browserOpt } from "../engine/lib/runner.mjs";

process.chdir(ENGINE_DIR); // Remotion resolves its bundle/public relative to CWD

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const name = opt("--name", "pisa");
const baseline = opt("--baseline", name);
const subset = opt("--frames", null);
const goldenDir = path.join(ENGINE_DIR, "tests", "golden", baseline);
const manifest = JSON.parse(fs.readFileSync(path.join(goldenDir, "manifest.json"), "utf8"));
const thresholdFile = path.join(ENGINE_DIR, "tests", "golden", "thresholds.json");
const thresholds = fs.existsSync(thresholdFile) ? JSON.parse(fs.readFileSync(thresholdFile, "utf8")) : {};
const threshold = Number(opt("--threshold", (thresholds[baseline] && thresholds[baseline].threshold) || 0.985));
const comp = opt("--comp", manifest.composition || "PisaShort");
const filmArg = opt("--film", null);
const inputProps = filmArg ? { film: JSON.parse(fs.readFileSync(path.resolve(REPO_DIR, filmArg), "utf8")) } : {};
const frames = subset ? subset.split(",").map(Number) : manifest.frames.map((f) => f.frame);
const outDir = path.join(ENGINE_DIR, "out", "golden", name);
const reportDir = path.resolve(REPO_DIR, opt("--report", path.join(REPO_DIR, "reports", "phase1")));
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(reportDir, { recursive: true });

const t0 = Date.now();
const serveUrl = await serveBundle();
const composition = await createComposition({ serveUrl, id: comp, inputProps });
console.log(`golden ${name}: ${frames.length} frames, threshold ${threshold}`);
for (const f of frames) {
  await renderStillRetry({
    composition, serveUrl, frame: f, output: path.join(outDir, `f${f}.jpg`), imageFormat: "jpeg",
    jpegQuality: manifest.quality || 90, scale: manifest.scale || 0.5,
    chromiumOptions: chromiumOptions(), inputProps, timeoutInMilliseconds: 300000, ...browserOpt(),
  }, `golden still ${f}`);
}

const ssim = (golden, current) => {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", golden, "-i", current, "-lavfi", "ssim=stats_file=-", "-f", "null", "-"], { encoding: "utf8" });
  const m = (r.stdout || "").match(/All:([0-9.]+)/);
  return m ? Number(m[1]) : NaN;
};

const py = process.env.PY || path.join(REPO_DIR, ".venv", "bin", "python");
const paths = frames.map((f) => path.join(outDir, `f${f}.jpg`));
const lumaScript = "from PIL import Image\nimport sys\nfor p in sys.argv[1:]:\n    lo,hi=Image.open(p).convert('L').getextrema()\n    print(f'{lo} {hi}')\n";
const lumaRun = spawnSync(py, ["-", ...paths], { input: lumaScript, encoding: "utf8" });
const lumas = (lumaRun.stdout || "").trim().split("\n").map((l) => l.split(" ").map(Number));

const rows = [];
for (let i = 0; i < frames.length; i++) {
  const f = frames[i];
  const current = paths[i];
  const golden = path.join(goldenDir, `f${f}.jpg`);
  const s = ssim(golden, current);
  const [lo, hi] = lumas[i] || [0, 0];
  const blank = !(hi - lo >= 10);
  const pass = !blank && Number.isFinite(s) && s >= threshold;
  rows.push({ frame: f, ssim: s, lo, hi, blank, pass });
}
const failed = rows.filter((r) => !r.pass);
const wall = (Date.now() - t0) / 1000;

const md = [
  `# Golden stills — ${name}`,
  "",
  `- Threshold: **${threshold}** (from engine/tests/golden/thresholds.json)`,
  `- Frames: ${frames.length}; failures: ${failed.length}; blank: ${rows.filter((r) => r.blank).length}`,
  `- Time: ${wall.toFixed(1)} s`,
  "",
  "| frame | SSIM | luma min | luma max | blank | result |",
  "|---:|---:|---:|---:|:---:|:---:|",
  ...rows.map((r) => `| ${r.frame} | ${Number.isFinite(r.ssim) ? r.ssim.toFixed(5) : "n/a"} | ${r.lo} | ${r.hi} | ${r.blank ? "YES" : "no"} | ${r.pass ? "PASS" : "FAIL"} |`),
  "",
];
if (thresholds[baseline]) {
  md.push(`Run-to-run baseline: min SSIM ${thresholds[baseline].measured_run_to_run_min} (${thresholds[baseline].measured_at}).`, "");
}
fs.writeFileSync(path.join(reportDir, "golden-latest.md"), md.join("\n"));
console.log(md.join("\n"));

if (failed.length) {
  const args = [path.join(ENGINE_DIR, "scripts", "failure_sheet.py"), path.join(reportDir, "golden-failures.jpg")];
  for (const r of failed.slice(0, 16)) {
    args.push(String(r.frame), path.join(outDir, `f${r.frame}.jpg`), path.join(goldenDir, `f${r.frame}.jpg`));
  }
  const r = spawnSync(py, args, { encoding: "utf8" });
  console.log(r.stdout.trim());
  process.exit(1);
}
