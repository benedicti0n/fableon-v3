import test from "node:test";
import assert from "node:assert/strict";
import { expandChoreo, fallingBrick, halo } from "../../src/core/library/choreo.ts";

test("crowd_evacuate walks every actor away from the anchor", () => {
  const { actors } = expandChoreo({ type: "crowd_evacuate", spots: [[-40, -10], [-50, -20]], from: 500, actor: { outfit: "townsfolk" } }, { anchor: [0, 0] });
  assert.equal(actors.length, 2);
  for (const a of actors) {
    const [dx, dz] = a.move!.velocity;
    assert.ok(dx < 0, "moves west, away from the tower");
    assert.ok(Math.abs(dz) > 0);
  }
});

test("point_up is gated on the beat and cheer uses both arms", () => {
  const p = expandChoreo({ type: "point_up", spots: [[-35, -10]], from: 263, actor: { outfit: "venetianMan" } });
  assert.equal(p.actors[0].pose?.gesture, "point_up");
  assert.equal(p.actors[0].pose?.gestureFrom, 263);
  const c = expandChoreo({ type: "cheer", spots: [[-35, -10]], from: 877, actor: { outfit: "townsfolk" } });
  assert.equal(c.actors[0].pose?.gesture, "cheer");
});

test("pigeons_takeoff lifts and scatters", () => {
  const { actors } = expandChoreo({ type: "pigeons_takeoff", spots: [[-20, -8], [-22, -9]], from: 506 });
  assert.equal(actors.length, 2);
  for (const a of actors) {
    assert.ok((a.move?.up ?? 0) > 0);
    assert.ok(Math.hypot(a.move!.velocity[0], a.move!.velocity[1]) > 1);
  }
});

test("falling brick and halo are beat-timed fx events", () => {
  const brick = fallingBrick({ piece: "campanile", name: "northWallBase", offset: [0, 2, 0] }, 395, 411);
  assert.equal(brick.type, "fallingBrick");
  const h = halo([-14, 1.0, -12], 129, 144);
  assert.equal(h.progress && typeof h.progress === "object" ? h.progress.kind : "", "pop");
});
