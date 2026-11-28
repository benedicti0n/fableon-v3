// Minimal document shim for the card modules' module-load canvas allocation (no drawing happens in stage()).
const g = globalThis as unknown as { document?: unknown };
if (!g.document) {
  g.document = { createElement: () => ({ width: 2, height: 2, getContext: () => null }) };
}
export {};
