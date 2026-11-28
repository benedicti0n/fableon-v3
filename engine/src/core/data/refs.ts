// Beat references: frames are integers or "@NAME", "@NAME+3", "@NAME-3".
export type Beat = { frame: number; anchor_word?: string; anchor_frame?: number; lead?: number };
export type Beats = Record<string, Beat>;
export type FrameRef = number | string;

const REF = /^@([A-Za-z_][A-Za-z0-9_]*)([+-]\d+)?$/;

export function beatFrame(name: string, beats: Beats): number {
  const beat = beats[name];
  if (!beat) throw new Error(`unknown beat "@${name}"`);
  return beat.frame;
}

export function resolveRef(ref: number | string, beats: Beats): number {
  if (typeof ref === "number") {
    if (!Number.isFinite(ref)) throw new Error(`invalid frame ${ref}`);
    return ref;
  }
  const m = REF.exec(ref.trim());
  if (!m) throw new Error(`invalid frame ref "${ref}" (use a number or "@NAME±n")`);
  return beatFrame(m[1], beats) + (m[2] ? Number(m[2]) : 0);
}

export function resolveFrame(ref: number | string | undefined, beats: Beats, fallback?: number): number | undefined {
  if (ref === undefined) return fallback;
  return resolveRef(ref, beats);
}
