import test from "node:test";
import assert from "node:assert/strict";
import { checkPicture } from "../../src/core/picture.ts";
import type { StoryDoc } from "../../src/core/story.ts";
import type { FrameProbe } from "../../src/core/probe.ts";

const card = (size: StoryDoc["cards"][number]["size"]): StoryDoc => ({ version: 1, cards: [{ id: 1, a: 0, b: 80, line: "L0", beat: "hook", setting: "s", action: "cat sits", characters: ["cat"], props: [], pieces: ["pavedSquare"], camera: "w", size, subject: "cat", distance_m: 5, light: "day", joke: "j", sound_hit: "s" }] });
const frame = (height: number, inside: number, clearance = 10): FrameProbe => ({ frame: 0, shot: 1, cam: { pos: [0, 0, 5], look: [0, 0, 0], fov: 45 }, horizon: 0.5, insidePiece: null, clearance, near: [], subjects: [{ subject: "cat", actor: true, inside, headInside: inside, height, distance: 5, visible: true }] });
const shot = [{ id: 1, a: 0, b: 80, cams: [{}, {}] }];

test("a well-framed shot passes", () => assert.deepEqual(checkPicture(card("medium"), [frame(0.3, 1)], shot), []));
test("scale, head cut and clearance fail", () => {
  const e = checkPicture(card("close"), [frame(0.2, 0.5, 0.5)], shot);
  assert.ok(e.some((x) => x.check === "subject-scale"));
  assert.ok(e.some((x) => x.check === "head-cut"));
  assert.ok(e.some((x) => x.check === "clearance"));
});
