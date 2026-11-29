import test from "node:test";
import assert from "node:assert/strict";
import { validateStory, type StoryCard, type StoryDoc } from "../../src/core/story.ts";

const card = (id: number, size: StoryCard["size"], subject: string, distance: number, line = `L${Math.min(6, id - 1)}`): StoryCard => ({
  id, a: (id - 1) * 100, b: id * 100, line, beat: "beat", setting: "St Mark's Square, 1902",
  action: "a caretaker chases the cat past the arcade", characters: ["caretaker", "cat"], props: ["broom"],
  pieces: ["pavedSquare", "campanile"], camera: "low wide", size, subject, distance_m: distance,
  light: "day", joke: id > 1 ? "the cat refuses to move" : "", sound_hit: "footsteps",
});
const good: StoryDoc = { version: 1, cards: [
  card(1, "establishing", "campanile", 90, "L0"),
  card(2, "wide", "cat", 8),
  card(3, "medium", "caretaker", 6),
  card(4, "close", "crack", 3),
  card(5, "insert", "paw", 2),
  card(6, "wide", "crowd", 25),
  { ...card(7, "wide", "rubble", 30, "L6"), light: "golden", action: "years later the square is quiet" },
] };

test("a good Venice story plan passes", () => {
  assert.deepEqual(validateStory(good), []);
});

test("missing cat, setting and variety are caught", () => {
  const bad: StoryDoc = { version: 1, cards: good.cards.map((c) => ({ ...c, characters: [], pieces: ["groundPlane"], joke: "", size: "wide" as const, action: c.line === "L0" ? "a tower stands" : c.action })) };
  const e = validateStory(bad);
  assert.ok(e.some((x) => x.includes("hook card")));
  assert.ok(e.some((x) => x.includes("characters appear")));
  assert.ok(e.some((x) => x.includes("setting is not identifiable")));
  assert.ok(e.some((x) => x.includes("close/insert")));
});
