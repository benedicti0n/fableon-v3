// Deterministic camera solver: template -> distance/az/el from subject height, fov and target framing.
export type V3 = [number, number, number];
export type Box = { min: V3; max: V3 };

export type Template =
  | "establishing_aerial" | "wide_hero_lowangle" | "wide_with_crowd_foreground"
  | "medium_character_with_backdrop" | "two_shot" | "close_reaction" | "insert_anchor"
  | "tracking_side" | "forced_perspective" | "crane_reveal";

type Spec = { frac: [number, number]; headroom: number; el: [number, number]; azStep: number };
const SPEC: Record<Template, Spec> = {
  establishing_aerial: { frac: [0.04, 0.10], headroom: 0.10, el: [18, 32], azStep: 45 },
  wide_hero_lowangle: { frac: [0.12, 0.22], headroom: 0.08, el: [2, 8], azStep: 30 },
  wide_with_crowd_foreground: { frac: [0.10, 0.20], headroom: 0.08, el: [4, 10], azStep: 30 },
  medium_character_with_backdrop: { frac: [0.28, 0.42], headroom: 0.08, el: [4, 10], azStep: 20 },
  two_shot: { frac: [0.22, 0.34], headroom: 0.08, el: [3, 8], azStep: 20 },
  close_reaction: { frac: [0.55, 0.72], headroom: 0.06, el: [0, 6], azStep: 15 },
  insert_anchor: { frac: [0.40, 0.65], headroom: 0.06, el: [-6, 6], azStep: 15 },
  tracking_side: { frac: [0.18, 0.30], headroom: 0.08, el: [3, 8], azStep: 20 },
  forced_perspective: { frac: [0.35, 0.60], headroom: 0.06, el: [-2, 6], azStep: 15 },
  crane_reveal: { frac: [0.06, 0.16], headroom: 0.10, el: [12, 28], azStep: 30 },
};

const dist = (h: number, frac: number, fov: number) => h / (2 * Math.tan((fov * Math.PI) / 360) * frac);
const inside = (p: V3, b: Box) => p[0] >= b.min[0] && p[0] <= b.max[0] && p[1] >= b.min[1] && p[1] <= b.max[1] && p[2] >= b.min[2] && p[2] <= b.max[2];
const clearance = (p: V3, b: Box) => {
  const dx = Math.max(b.min[0] - p[0], 0, p[0] - b.max[0]);
  const dy = Math.max(b.min[1] - p[1], 0, p[1] - b.max[1]);
  const dz = Math.max(b.min[2] - p[2], 0, p[2] - b.max[2]);
  return Math.hypot(dx, dy, dz);
};

export type SolveInput = {
  template: Template;
  target: V3;
  height: number;
  fov?: number;
  azBase?: number;
  boxes?: Box[];
  insert?: boolean;
};
export type SolveResult = {
  feasible: boolean;
  reason?: string;
  suggestion?: string;
  distance: number;
  az: number;
  el: number;
  fov: number;
};

export function solveCamera(input: SolveInput): SolveResult {
  const s = SPEC[input.template], fov = input.fov ?? 45;
  const frac = (s.frac[0] + s.frac[1]) / 2;
  const d = dist(input.height, frac, fov);
  const base = input.azBase ?? 25;
  const boxes = input.boxes ?? [];
  let best: SolveResult | null = null;
  for (let k = -3; k <= 3; k++) {
    const az = base + k * s.azStep;
    for (const el of s.el) {
      const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
      const pos: V3 = [input.target[0] + Math.cos(e) * Math.cos(a) * d,
                       input.target[1] + Math.sin(e) * d,
                       input.target[2] + Math.cos(e) * Math.sin(a) * d];
      if (boxes.some((b) => inside(pos, b))) continue;
      if (!input.insert && boxes.some((b) => clearance(pos, b) < 1.5)) continue;
      const score = Math.abs(az - base) + Math.abs(el - 6) * 0.5;
      const r = { feasible: true, distance: d, az, el, fov };
      if (!best || score < Math.abs(best.az - base) + Math.abs(best.el - 6) * 0.5) best = r;
    }
  }
  if (best) return best;
  return { feasible: false, reason: "no clear line for the template", suggestion: "move the subject 2–4 m away from the wall or towards the open square", distance: d, az: base, el: s.el[0], fov };
}
