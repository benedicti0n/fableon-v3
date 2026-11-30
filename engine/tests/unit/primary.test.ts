import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { resolvePrimary } from "../../src/core/camera/primary.ts";

const film = JSON.parse(fs.readFileSync(new URL("../../../projects/engineering-failure@oracle-b/07_cast/film.json", import.meta.url), "utf8"));

test("tower primary uses library boxes", () => {
  const p = resolvePrimary(film, 1, "campanile", 0);
  assert.ok(p);
  assert.ok(p!.height > 95 && p!.height < 105, `height ${p!.height}`);
  assert.ok(Math.abs(p!.base[0]) < 0.01);
});

test("crack primary is the 8..58 m region", () => {
  const p = resolvePrimary(film, 6, "campanile.crack", 319);
  assert.ok(p);
  assert.equal(p!.base[1], 8);
  assert.ok(p!.height > 40 && p!.height < 60);
});

test("group primary unions the staged actors", () => {
  const p = resolvePrimary(film, 7, "group", 380);
  assert.ok(p);
  assert.ok(p!.height > 1.5 && p!.height < 2.2);
});
