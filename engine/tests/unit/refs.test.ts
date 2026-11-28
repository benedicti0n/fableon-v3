import test from "node:test";
import assert from "node:assert/strict";
import { resolveRef } from "../../src/core/data/refs.ts";

const beats = { IMPACT: { frame: 680 }, LEAN0: { frame: 370 }, BANANA: { frame: 827 } };

test("numeric refs pass through", () => assert.equal(resolveRef(680, beats), 680));
test("@NAME resolves", () => assert.equal(resolveRef("@IMPACT", beats), 680));
test("@NAME±n resolves", () => {
  assert.equal(resolveRef("@IMPACT-3", beats), 677);
  assert.equal(resolveRef("@LEAN0+2", beats), 372);
});
test("unknown beat throws", () => assert.throws(() => resolveRef("@NOPE", beats), /unknown beat/));
test("bad ref throws", () => assert.throws(() => resolveRef("IMPACT", beats), /invalid frame ref/));
