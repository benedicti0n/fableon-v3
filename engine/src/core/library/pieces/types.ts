// Set-piece interface: a piece is a named factory with metadata (params, anchors). DataWorld builds it from
// scene.json, draws it into a batch and poses it from the state tracks every frame.
import * as THREE from "three";
import { Batch, Kit, Ray } from "../../build";

export type ParamType = "number" | "int" | "string" | "bool" | "array" | "object";
export type ParamMeta = {
  type: ParamType;
  range?: [number, number];
  default?: unknown;
  description: string;
  /** array item / object value type, for the catalog */
  items?: ParamType;
};
export type AnchorInfo = { name: string; args?: string[]; description: string };
export type PieceMeta = {
  category: "generic" | "library";
  description: string;
  params: Record<string, ParamMeta>;
  anchors: AnchorInfo[];
  /** anchor frames are already world-space (default: local to the piece root) */
  anchorsAreWorld?: boolean;
};

export type Rng = () => number;
export type BuildCtx = {
  batch: Batch;
  rng: Rng;
  kit: Kit;
  sight: Ray[];
  fps: number;
};
export type AnchorFrame = { pos: [number, number, number]; x: [number, number, number]; y: [number, number, number]; z: [number, number, number] };
export type AnchorFn = (args: number[], state: Record<string, number>) => AnchorFrame;
export type BuiltPiece = { root: THREE.Group; anchors: Record<string, AnchorFn>; params: Record<string, unknown> };

export type PieceDef = {
  type: string;
  meta: PieceMeta;
  build(params: Record<string, unknown>, ctx: BuildCtx): BuiltPiece;
  /** pose a built piece from the state tracks (tower floors, weeds scale, ...) */
  pose?(piece: BuiltPiece, state: Record<string, number>, f: number): void;
  /** piece-level visibility from state (era switches) */
  visibility?(state: Record<string, number>, f: number): boolean;
};

/** numeric helper for params: accepts number or a [number, number] range etc. */
export const num = (v: unknown, def: number): number => (typeof v === "number" && Number.isFinite(v) ? v : def);
export const vec = (v: unknown, def: [number, number, number]): [number, number, number] => {
  if (Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === "number")) return v as [number, number, number];
  return def;
};
export const identity = (): AnchorFrame => ({ pos: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] });
export const frameAt = (pos: [number, number, number], outward: [number, number, number] = [0, 0, 1]): AnchorFrame => ({
  pos, x: [-outward[2], 0, outward[0]], y: [0, 1, 0], z: outward,
});
