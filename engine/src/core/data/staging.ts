// Cast/fx documents select a stage generator. The generator is a library component (the Pisa stage for now);
// the document decides which one and carries its parameters.
import type { CamInfo, Stage } from "../cards";
import type { V3 } from "../camera";

export type CastDoc = { version: 1; generator: string; shots?: Record<string, Record<string, unknown>>; [k: string]: unknown };
export type FXDoc = { version: 1; generator: string; events?: unknown[]; [k: string]: unknown };
export type StageFn = (id: number, f: number, state: Record<string, number>, cam: CamInfo, pt: (lvl: number, x: number, y: number, z: number) => V3, fps?: number) => Stage;

export function loadStaging(cast: CastDoc, fx: FXDoc, registry: Record<string, StageFn>): StageFn {
  if (cast.generator !== fx.generator) throw new Error(`cast/fx generator mismatch: ${cast.generator} vs ${fx.generator}`);
  const fn = registry[cast.generator];
  if (!fn) throw new Error(`unknown stage generator "${cast.generator}"`);
  return fn;
}
