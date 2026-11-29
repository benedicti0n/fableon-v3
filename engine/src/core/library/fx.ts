// Effect-card library: ink-drawn 2D effects that the fx document can place in the world. Each type names a
// progress mode family so authoring tools can validate the event.
import { Pen, fxBanana, fxBurst, fxCracks, fxCreak, fxDrops, fxDust, fxMud, fxPuff, fxStars, fxFallingBrick, fxHalo } from "../toon";

export type FxProgressKind = "const" | "linear" | "loop" | "pop" | "rewind";
export type FxDef = {
  id: string;
  description: string;
  progress: FxProgressKind[];
  draw: (p: Pen, u: number) => void;
};

export const FX_TYPES: FxDef[] = [
  { id: "mud", description: "brown mud patch with bubbles", progress: ["const"], draw: (p) => fxMud(p) },
  { id: "mudPuff", description: "soft mud puff", progress: ["linear"], draw: (p, u) => fxPuff(p, u) },
  { id: "creak", description: "creak lines round a joint", progress: ["linear"], draw: (p, u) => fxCreak(p, u) },
  { id: "drops", description: "water drops squeezed out of the ground", progress: ["linear"], draw: (p, u) => fxDrops(p, u) },
  { id: "cracks", description: "drying cracks spreading over the ground", progress: ["linear"], draw: (p, u) => fxCracks(p, u) },
  { id: "burst", description: "impact burst rays", progress: ["linear"], draw: (p, u) => fxBurst(p, u) },
  { id: "stars", description: "dazed stars circling a head", progress: ["loop"], draw: (p, u) => fxStars(p, u) },
  { id: "dust", description: "soft dust cloud", progress: ["linear", "rewind"], draw: (p, u) => fxDust(p, u) },
  { id: "fallingBrick", description: "a brick falling and tumbling from an anchor", progress: ["linear", "pop"], draw: (p, u) => fxFallingBrick(p, u) },
  { id: "halo", description: "a small gold halo popping over a head", progress: ["pop", "linear"], draw: (p, u) => fxHalo(p, u) },
  { id: "banana", description: "the banana joke card", progress: ["const", "pop"], draw: (p) => fxBanana(p) },
];

export const fxRegistry: Record<string, FxDef> = Object.fromEntries(FX_TYPES.map((f) => [f.id, f]));
export const getFx = (id: string): FxDef => {
  const f = fxRegistry[id];
  if (!f) throw new Error(`unknown fx type "${id}"`);
  return f;
};
