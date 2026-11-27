// Shared plumbing for every engine CLI: tmp dir, platform GL defaults, bundle-once, and retries.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ENGINE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const REPO_DIR = path.resolve(ENGINE_DIR, "..");

// Set Remotion's temp dirs before any render call. Remotion reads them lazily, so this is safe at module load.
const tmpDir = process.env.REMOTION_TMP || path.join(ENGINE_DIR, ".remotion-tmp");
fs.mkdirSync(tmpDir, { recursive: true });
process.env.REMOTION_TMP = process.env.TEMP = process.env.TMP = process.env.TMPDIR = tmpDir;

const createdBundles = new Set();

function cleanStaleBundles() {
  try {
    for (const name of fs.readdirSync(tmpDir)) {
      if (!name.startsWith("remotion-webpack-bundle-")) continue;
      const p = path.join(tmpDir, name);
      const age = Date.now() - fs.statSync(p).mtimeMs;
      if (age > 24 * 3600 * 1000) fs.rmSync(p, { recursive: true, force: true });
    }
  } catch { /* best effort */ }
}

export function cleanupBundles() {
  for (const dir of createdBundles) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ }
  }
  createdBundles.clear();
}

process.on("exit", cleanupBundles);
process.on("SIGINT", () => { cleanupBundles(); process.exit(130); });
process.on("SIGTERM", () => { cleanupBundles(); process.exit(143); });

cleanStaleBundles();

export const browserExecutable = () => process.env.BROWSER || null;
export const glBackend = () => process.env.GL || (process.platform === "darwin" ? "angle" : "swangle");
export const chromiumOptions = () => ({ gl: glBackend() });
export const browserOpt = () => {
  const b = browserExecutable();
  return b ? { browserExecutable: b } : {};
};

/** Bundle once per process; SERVE_URL lets child processes reuse the parent's bundle. */
export async function serveBundle({ entryPoint, publicDir } = {}) {
  if (process.env.SERVE_URL) return process.env.SERVE_URL;
  const { bundle } = await import("@remotion/bundler");
  const dir = await bundle({
    entryPoint: entryPoint || (process.env.BRIDGE_ENTRY ? path.resolve(process.env.BRIDGE_ENTRY) : path.join(ENGINE_DIR, "src/index.ts")),
    publicDir: publicDir || path.join(ENGINE_DIR, "public"),
  });
  createdBundles.add(dir);
  return dir;
}

export const RETRY_RE = /Target closed|Failed to launch|Protocol error|Target crashed|Browser closed|Session closed|Connection closed|socket hang up|ECONNRESET/i;

/** Retry launch/protocol failures: 4 attempts total, 3/6/12 s backoff, one log line per retry. */
export async function retry(fn, label, attempts = 4) {
  const delays = [3000, 6000, 12000];
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (i >= attempts || !RETRY_RE.test(msg)) throw e;
      const wait = delays[i - 1] ?? 12000;
      console.error(`[runner] ${label}: ${msg.split("\n")[0]} — retry ${i}/${attempts - 1} in ${wait / 1000}s`);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

export async function createComposition({ serveUrl, id, inputProps = {} }) {
  const { selectComposition } = await import("@remotion/renderer");
  return retry(
    () => selectComposition({ serveUrl, id, chromiumOptions: chromiumOptions(), inputProps, ...browserOpt() }),
    `selectComposition ${id}`,
  );
}

export async function renderStillRetry(opts, label = "renderStill") {
  const { renderStill } = await import("@remotion/renderer");
  return retry(() => renderStill(opts), label);
}

export async function renderMediaRetry(opts, label = "renderMedia") {
  const { renderMedia } = await import("@remotion/renderer");
  return retry(() => renderMedia(opts), label);
}
