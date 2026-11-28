// Code metadata for the authoring catalog. Derived from the registries themselves so ids cannot drift.
import { PIECES } from "../src/core/library/pieces/index.ts";
import { OUTFITS } from "../src/core/library/outfits.ts";
import { FX_TYPES } from "../src/core/library/fx.ts";
import { CROWD_TYPES } from "../src/core/library/crowds.ts";
import { EXPR_FUNCTIONS } from "../src/core/data/expr.ts";

export const POSES = ["stand", "march"];
export const VIEWS = ["front", "side", "auto"];
export const PROPS = ["hammer"];
export const EXPRESSIONS = ["neutral", "stern", "grin", "laugh", "whistle", "nervous", "shock", "relief", "relief_open", "dazed", "smile", "smile_closed"];
export const EASING = ["const", "linear", "smooth", "glide", "easeOut4", "easeOutOvershoot", "accelerate", "step"];
export const CAMERA_KINDS = ["zoom", "dolly"];
export const FX_PROGRESS = ["const", "linear", "loop", "pop", "rewind"];
export const ANCHORS = ["anchor", "levelTop", "levelCentre", "base", "screen"];
export const LIGHTING = ["day", "golden"];

export const CATALOG = {
  version: 1,
  pieces: PIECES.map((p) => ({ type: p.type, category: p.meta.category, description: p.meta.description, params: p.meta.params, anchors: p.meta.anchors })),
  crowds: CROWD_TYPES,
  outfits: OUTFITS.map((o) => ({ id: o.id, description: o.description, prefix: o.prefix, variants: o.variants })),
  poses: POSES,
  views: VIEWS,
  props: PROPS,
  expressions: EXPRESSIONS,
  fx: FX_TYPES.map((f) => ({ id: f.id, description: f.description, progress: f.progress })),
  fxProgress: FX_PROGRESS,
  easing: EASING,
  cameraKinds: CAMERA_KINDS,
  exprFunctions: EXPR_FUNCTIONS,
  anchors: ANCHORS,
  lighting: LIGHTING,
};
