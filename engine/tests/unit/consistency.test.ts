import test from "node:test";
import assert from "node:assert/strict";
import { checkConsistency } from "../../src/core/consistency.ts";
import type { StoryDoc } from "../../src/core/story.ts";

const card = (over: Partial<StoryDoc["cards"][number]> = {}): StoryDoc["cards"][number] => ({
  id: 1, a: 0, b: 60, line: "L0", beat: "hook", setting: "square", action: "cat sits on the step",
  characters: ["cat"], props: [], pieces: ["pavedSquare", "campanile"], camera: "low wide", size: "establishing",
  subject: "cat", distance_m: 8, light: "day", joke: "cat ignores rumble", sound_hit: "rumble", ...over,
});
const doc: StoryDoc = { version: 1, cards: [card(), card({ id: 2, a: 60, b: 120, characters: ["caretaker"], subject: "caretaker", size: "medium" })] };
const film = {
  shots: { shots: [
    { id: 1, a: 0, b: 60, subjects: ["cat"], stage: "s" },
    { id: 2, a: 60, b: 120, subjects: ["caretaker"], stage: "s" },
  ] },
  cast: { shots: { "1": { actors: [{ outfit: "cat" }] }, "2": { actors: [{ outfit: "caretaker" }] } } },
  scene: { pieces: [{ id: "piazza", type: "pavedSquare" }, { id: "campanile", type: "campanile" }] },
};

test("cards that map to the film pass", () => assert.deepEqual(checkConsistency(doc, film), []));

test("missing subject, character and piece are caught", () => {
  const bad = { ...film, shots: { shots: [{ id: 1, a: 0, b: 120, subjects: ["tower"], stage: "s" }] }, cast: { shots: { "1": { actors: [] } } }, scene: { pieces: [] } };
  const e = checkConsistency(doc, bad);
  assert.ok(e.some((x) => x.includes("subject")));
  assert.ok(e.some((x) => x.includes("character")));
  assert.ok(e.some((x) => x.includes("piece")));
});
