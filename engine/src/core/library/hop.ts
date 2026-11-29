// Bounded reaction hop: active from `from` until `until`, then the actor is planted again.
import { resolveRef } from "../data/refs.ts";
import type { Beats } from "../data/refs.ts";

export type HopDoc = { amp: number; hz: number; phase?: number; from?: number | string; until?: number | string; env?: string; rectify?: boolean };

const osc = (o: HopDoc, f: number, fps: number, shakeAt?: (name: string, f: number) => number) => {
  const env = o.env && shakeAt ? shakeAt(o.env.replace(/^shake:/, ""), f) : 1;
  return o.amp * env * Math.sin((2 * Math.PI * o.hz * f) / fps + (o.phase ?? 0));
};

export const hopOffset = (o: HopDoc, f: number, fps: number, beats: Beats, shakeAt?: (name: string, f: number) => number) => {
  const from = o.from === undefined ? -Infinity : resolveRef(o.from, beats);
  const until = o.until === undefined ? Infinity : resolveRef(o.until, beats);
  if (f < from || f >= until) return 0;
  const h = osc(o, f, fps, shakeAt);
  return o.rectify ? Math.max(0, h) : h;
};
