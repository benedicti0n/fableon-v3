import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { campanile } from "../../src/library-ext/campanile.ts";
import { Batch } from "../../src/core/build.ts";

const build = () => campanile.build({}, { batch: new Batch(), rng: () => 0.5, kit: {} as never, sight: [], fps: 30 });

test("campanile builds within the triangle budget", () => {
  const p = build();
  let tris = 0;
  p.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const g = m.geometry as THREE.BufferGeometry;
    tris += g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
  });
  assert.ok(tris > 100, `too few triangles: ${tris}`);
  assert.ok(tris <= 60000, `triangle budget exceeded: ${tris}`);
});

test("campanile poses without NaN and collapses downward", () => {
  const p = build();
  for (const collapse of [0, 0.5, 1]) {
    campanile.pose!(p, { crack: 0.6, collapse }, 0);
    p.root.updateMatrixWorld(true);
    p.root.traverse((o) => {
      for (const v of [...o.position.toArray(), ...o.scale.toArray()]) assert.ok(Number.isFinite(v), `${o.name} has NaN`);
    });
  }
  const u = (p as unknown as { userData: { shaft: THREE.Group; spire: THREE.Group } }).userData;
  campanile.pose!(p, { collapse: 0.5 }, 0);
  assert.ok(u.shaft.position.y < 0);
  campanile.pose!(p, { collapse: 1 }, 0);
  assert.ok(u.spire.position.y < 0);
});

test("no crack line is visible on an intact tower", () => {
  const p = build();
  const u = (p as unknown as { userData: { crack: THREE.Group } }).userData;
  campanile.pose!(p, { crack: 0 }, 0);
  assert.equal(u.crack.children.filter((m) => m.visible).length, 0);
  campanile.pose!(p, { crack: 1 }, 0);
  assert.equal(u.crack.children.filter((m) => m.visible).length, u.crack.children.length);
});

test("campanile anchors are finite", () => {
  const p = build();
  for (const name of ["top", "belfry", "base", "northCrack"]) {
    const a = p.anchors[name]([], { collapse: 0.5 });
    assert.equal(a.pos.length, 3);
    for (const v of a.pos) assert.ok(Number.isFinite(v));
  }
});
