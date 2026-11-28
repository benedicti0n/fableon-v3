// Numeric parity: JSON tracks must equal Pisa's towerAt() for every field, shot and frame.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as P from "../../src/reference/pisa/story";
import { loadTracks } from "../../src/core/data/tracks";
import type { TracksDoc } from "../../src/core/data/tracks";
import type { Beats } from "../../src/core/data/refs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const beats = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/05_shots/beats.json"), "utf8")) as Beats;
const doc = JSON.parse(fs.readFileSync(path.join(root, "projects/pisa/06_scene/tracks.json"), "utf8")) as TracksDoc;
const R = loadTracks(doc, beats);
const fields = ["built", "lean", "curve", "fall", "sway", "scaffold", "decay", "weeds", "era"] as const;

test("tower track parity (9 fields x 1023 frames x 15 shots)", () => {
  const max: Record<string, number> = {};
  const bad: string[] = [];
  for (let id = 1; id <= 15; id++) {
    const shot = P.SHOTS[id - 1];
    for (let f = shot.a; f < shot.b; f++) {
      const p = P.towerAt(id, f) as unknown as Record<string, number | string>;
      const r = R.stateAt(id, f);
      for (const k of fields) {
        const expected = k === "era" ? (p.era === "modern" ? 1 : 0) : Number(p[k]);
        const err = Math.abs(expected - r[k]);
        max[k] = Math.max(max[k] ?? 0, err);
        if (err > 1e-9 && bad.length < 12) bad.push(`${k} id=${id} f=${f} expected=${expected} got=${r[k]}`);
      }
    }
  }
  console.log("track max abs error:", JSON.stringify(max));
  if (bad.length) console.log(bad.join("\n"));
  assert.ok(Math.max(...Object.values(max)) < 1e-6, "track parity failed");
});
