import test from "node:test";
import assert from "node:assert/strict";
import { hopOffset } from "../../src/core/library/hop.ts";

test("hop.until stops a hop after the reaction", () => {
  const hop = { amp: 0.3, hz: 2.4, from: 0, until: 30 };
  assert.notEqual(hopOffset(hop, 10, 30, {}), 0);
  assert.equal(hopOffset(hop, 30, 30, {}), 0);
  assert.equal(hopOffset(hop, 45, 30, {}), 0);
});
