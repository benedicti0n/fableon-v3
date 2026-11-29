import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pieceBoxes, probeFilm, unionBox } from "../../src/core/probe.ts";

const film = JSON.parse(fs.readFileSync(new URL("./oracle-c6be064.film.json", import.meta.url), "utf8"));

test("campanile bounds come from the library, including belfry and spire", () => {
  const piece = film.scene.pieces.find((p: { id: string }) => p.id === "campanile");
  const b = unionBox(pieceBoxes(piece));
  assert.ok(b.max[1] > 95 && b.max[1] < 105, `top ${b.max[1]}`);
  assert.ok(b.min[0] < -6.9 && b.max[0] > 6.9);
});

test("probe catches cameras inside the arcade and basilica (c6be064)", () => {
  const { frames } = probeFilm(film);
  const inside = new Map<number, Set<string>>();
  for (const f of frames) {
    if (!f.insidePiece) continue;
    if (!inside.has(f.shot)) inside.set(f.shot, new Set());
    inside.get(f.shot)!.add(f.insidePiece);
  }
  for (const shot of [3, 7, 8, 11]) assert.ok(inside.get(shot)?.has("procuratieNuove"), `shot ${shot}`);
  assert.ok(inside.get(10)?.has("basilica"), "shot 10");
});
