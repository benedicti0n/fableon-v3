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

export const AUDIO = {
  instruments: [
    { id: "glock", range: "G4-C8", character: "bright struck bell" },
    { id: "pluck", range: "C2-C7", character: "pizzicato / mandolin tremolo" },
    { id: "brass", range: "C1-C6", character: "tuba, horn, stab, soft (kind)" },
    { id: "cymbal", range: "n/a", character: "clash and choke" },
    { id: "pad", range: "C2-C6", character: "warm sustained chord" },
    { id: "musicbox", range: "C4-C8", character: "tiny comb tines" },
    { id: "timpani", range: "D2-A3", character: "tuned kettledrum" },
    { id: "triangle", range: "n/a", character: "clean high ting" },
    { id: "brush", range: "n/a", character: "snare brush swish" },
    { id: "snare", range: "n/a", character: "military field snare" },
    { id: "vibes", range: "C3-C7", character: "motor tremolo bars" },
    { id: "fife", range: "D4-D7", character: "small marching flute" },
    { id: "whistle", range: "D4-D7", character: "human whistle" },
  ],
  scoreEvents: [
    { type: "note", params: ["at", "instr", "midi|freq", "dur", "vel", "pan", "seed"] },
    { type: "melody", params: ["at", "motif", "bars", "instr", "transpose", "vel", "gate"] },
    { type: "tremolo", params: ["at", "notes", "dur", "rate", "vel", "pan"] },
    { type: "oompah", params: ["bar_at", "chords", "vel", "every", "pah_vel", "bounce"] },
    { type: "pizz_bar", params: ["bar_at", "chords", "vel"] },
    { type: "snare_bar", params: ["bar_at", "pattern", "vel", "steps", "cres"] },
    { type: "roll", params: ["from", "to", "v0", "v1", "accent"] },
    { type: "gliss", params: ["at", "notes", "step_s", "instr", "vel"] },
    { type: "run", params: ["from", "to", "scale", "step_s", "instr", "vel"] },
    { type: "pad", params: ["at", "notes", "dur", "vel", "att", "rel"] },
    { type: "stab", params: ["at", "notes", "vel"] },
    { type: "timpani", params: ["at", "midi", "vel"] },
    { type: "cymbal", params: ["at", "vel", "dur"] },
    { type: "triangle", params: ["at", "vel"] },
    { type: "brush", params: ["at", "vel"] },
    { type: "cut", params: ["at", "until", "width", "except"] },
  ],
  chords: ["Bb", "F", "F7", "Cm", "Eb", "Gm", "F#o7", "G#o7"],
  sfxGenerators: ["amb", "chisel", "scaffold_hammer", "flash", "shutter", "whoosh_cam", "squelch", "whoa", "stone_creak", "settle", "gasp", "boots", "tool_drop", "drip", "dry_crack", "tok", "boing", "stack", "topple_creak", "topple_air", "crash", "pop", "quake", "tourist_gasp"],
  deriveSources: ["hammer", "footfall", "fx:burst", "fx:banana", "kick", "flash", "shake:quake"],
  mixEffects: ["rewind"],
  levels: { music_rel_voice_lu: -10.5, sfx_event_rel_voice_db: -6, master_lufs: -15, true_peak_db: -1.2 },
};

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
  audio: AUDIO,
};
