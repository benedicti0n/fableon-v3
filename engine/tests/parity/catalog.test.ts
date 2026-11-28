// Catalog completeness: every registry entry has metadata and a catalog id, every catalog id resolves, and the
// Pisa documents use only catalog ids and valid expressions.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PIECES, pieceRegistry } from "../../src/core/library/pieces/index.ts";
import { OUTFITS, outfitRegistry } from "../../src/core/library/outfits.ts";
import { FX_TYPES, fxRegistry } from "../../src/core/library/fx.ts";
import { CROWD_TYPES } from "../../src/core/library/crowds.ts";
import { parseExpr } from "../../src/core/data/expr.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const catalog = read("docs/catalog.json");
const ids = (list: { id?: string; type?: string }[]) => new Set(list.map((x) => x.id ?? x.type ?? ""));
const pieceIds = ids(catalog.pieces), outfitIds = ids(catalog.outfits), fxIds = ids(catalog.fx);
const crowdIds = ids(catalog.crowds);

test("every piece has metadata and resolves", () => {
  assert.equal(catalog.pieces.length, PIECES.length);
  for (const p of PIECES) {
    assert.ok(p.meta.description.length > 5, `${p.type}: description`);
    assert.ok(p.meta.category === "generic" || p.meta.category === "library", `${p.type}: category`);
    assert.ok(pieceIds.has(p.type), `${p.type}: missing from catalog`);
    for (const [name, m] of Object.entries(p.meta.params)) {
      assert.ok(m.type, `${p.type}.${name}: type`);
      assert.ok(m.description && m.description.length > 2, `${p.type}.${name}: description`);
    }
    for (const a of p.meta.anchors) assert.ok(a.name && a.description, `${p.type}: anchor metadata`);
  }
  for (const p of catalog.pieces) assert.ok(pieceRegistry[p.type], `catalog piece ${p.type} does not resolve`);
});

test("every outfit, fx type and crowd generator has metadata and resolves", () => {
  for (const o of OUTFITS) {
    assert.ok(o.description.length > 5 && o.variants >= 1, `${o.id}: metadata`);
    assert.ok(outfitIds.has(o.id), `${o.id}: missing from catalog`);
    for (let v = 0; v < o.variants; v++) assert.ok(o.make(v), `${o.id} variant ${v}`);
  }
  for (const o of catalog.outfits) assert.ok(outfitRegistry[o.id], `catalog outfit ${o.id} does not resolve`);
  for (const f of FX_TYPES) {
    assert.ok(f.description.length > 3 && f.progress.length > 0, `${f.id}: metadata`);
    assert.ok(fxIds.has(f.id), `${f.id}: missing from catalog`);
    for (const m of f.progress) assert.ok(catalog.fxProgress.includes(m), `${f.id}: progress ${m}`);
  }
  for (const f of catalog.fx) assert.ok(fxRegistry[f.id], `catalog fx ${f.id} does not resolve`);
  for (const c of CROWD_TYPES) {
    assert.ok(c.description.length > 3 && c.params.length > 0, `${c.type}: metadata`);
    assert.ok(crowdIds.has(c.type), `${c.type}: missing from catalog`);
  }
  for (const id of crowdIds) assert.ok(CROWD_TYPES.some((c) => c.type === id), `catalog crowd ${id} does not resolve`);
});

test("code lists (poses, expressions, fx progress, expr functions) are complete", () => {
  for (const key of ["poses", "views", "props", "expressions", "easing", "cameraKinds", "exprFunctions", "anchors", "lighting", "fxProgress"]) {
    assert.ok(Array.isArray(catalog[key]) && catalog[key].length > 0, `catalog.${key}`);
  }
  assert.ok(catalog.poses.includes("stand") && catalog.poses.includes("march"));
  assert.ok(catalog.expressions.includes("shock") && catalog.expressions.includes("dazed"));
  assert.ok(catalog.exprFunctions.includes("clamp") && catalog.exprFunctions.includes("round"));
});

test("Pisa documents use only catalog ids and valid expressions", () => {
  const scene = read("projects/pisa/06_scene/scene.json");
  for (const p of scene.pieces) {
    assert.ok(pieceRegistry[p.type], `scene piece ${p.type} does not resolve`);
    if (p.visibleWhen) assert.doesNotThrow(() => parseExpr(p.visibleWhen), `visibleWhen ${p.visibleWhen}`);
  }
  const cast = read("projects/pisa/07_cast/cast.json");
  for (const [shot, entry] of Object.entries<{ actors?: any[]; crowds?: any[] }>(cast.shots)) {
    for (const a of entry.actors ?? []) {
      assert.ok(outfitRegistry[a.outfit], `shot ${shot}: outfit ${a.outfit}`);
      if (typeof a.expr === "string") assert.ok(catalog.expressions.includes(a.expr), `shot ${shot}: expr ${a.expr}`);
      for (const e of Array.isArray(a.expr) ? a.expr : []) assert.ok(catalog.expressions.includes(e.value), `shot ${shot}: expr ${e.value}`);
      if (a.when) assert.doesNotThrow(() => parseExpr(a.when));
      if (a.pose?.hammer?.expr) assert.doesNotThrow(() => parseExpr(a.pose.hammer.expr));
    }
    for (const c of entry.crowds ?? []) assert.ok(crowdIds.has(c.type), `shot ${shot}: crowd ${c.type}`);
  }
  const fx = read("projects/pisa/07_cast/fx.json");
  for (const e of fx.events) {
    assert.ok(fxRegistry[e.type], `fx ${e.type} does not resolve`);
    if (e.when) assert.doesNotThrow(() => parseExpr(e.when));
    if (e.progress && typeof e.progress === "object") assert.ok(catalog.fxProgress.includes(e.progress.kind), `fx ${e.type}: progress ${e.progress.kind}`);
  }
});

test("audio catalog covers score, cues and mix documents", () => {
  const audio = catalog.audio;
  assert.ok(audio && audio.instruments.length >= 10 && audio.scoreEvents.length >= 10, "audio catalog");
  const score = read("projects/pisa/10_score/score.json");
  const instruments = new Set(audio.instruments.map((i: { id: string }) => i.id));
  const scoreOps = new Set(audio.scoreEvents.map((e: { type: string }) => e.type));
  for (const e of score.events) {
    assert.ok(scoreOps.has(e.op), `score op ${e.op}`);
    if (e.op === "note") assert.ok(instruments.has(e.fn), `score instrument ${e.fn}`);
  }
  const cues = read("projects/pisa/11_sfx/cues.json");
  const gens = new Set(audio.sfxGenerators);
  for (const c of [...cues.beds, ...cues.events]) assert.ok(gens.has(c.gen), `sfx generator ${c.gen}`);
  const sources = new Set(audio.deriveSources);
  for (const d of cues.derive) {
    const base = d.from.startsWith("fx:") ? "fx:" + d.from.split(":")[1] : d.from.startsWith("shake:") ? "shake:" + d.from.split(":")[1] : d.from;
    assert.ok(sources.has(base), `derive source ${d.from}`);
  }
  const mix = read("projects/pisa/12_mix/mix.json");
  for (const e of mix.effects) assert.ok(audio.mixEffects.includes(e.type), `mix effect ${e.type}`);
  assert.ok(typeof audio.levels.master_lufs === "number" && typeof audio.levels.sfx_event_rel_voice_db === "number");
});
