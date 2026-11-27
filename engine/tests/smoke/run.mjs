// Smoke test: render frame 5 of the "Smoke" composition through the ink + tone stack and assert it is not blank.
// usage: node tests/smoke/run.mjs
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ENGINE_DIR, REPO_DIR, serveBundle, createComposition, renderStillRetry, chromiumOptions, browserOpt } from "../../lib/runner.mjs";

process.chdir(ENGINE_DIR);
const out = path.join(ENGINE_DIR, "out", "tests", "smoke.jpg");
fs.mkdirSync(path.dirname(out), { recursive: true });

const t0 = Date.now();
const serveUrl = await serveBundle();
const composition = await createComposition({ serveUrl, id: "Smoke" });
await renderStillRetry({
  composition, serveUrl, frame: 5, output: out, imageFormat: "jpeg", jpegQuality: 90, scale: 1,
  chromiumOptions: chromiumOptions(), timeoutInMilliseconds: 300000, ...browserOpt(),
}, "smoke still");

const py = process.env.PY || path.join(REPO_DIR, ".venv", "bin", "python");
const script = "from PIL import Image\nimport sys\ng=Image.open(sys.argv[1]).convert('L')\nlo,hi=g.getextrema()\nprint(lo,hi)\n";
const r = spawnSync(py, ["-", out], { input: script, encoding: "utf8" });
const [lo, hi] = (r.stdout || "").trim().split(" ").map(Number);
const spread = Number.isFinite(hi - lo) ? hi - lo : 0;
const pass = spread >= 20;
console.log(`smoke: ${out} luma ${lo}..${hi} (spread ${spread}) ${(Date.now() - t0) / 1000}s`);
if (!pass) {
  console.error("smoke FAIL: frame is blank or near-uniform");
  process.exit(1);
}
console.log("smoke PASS");
