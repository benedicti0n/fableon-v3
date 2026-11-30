// Deterministic camera solver: template + primary subject height + framing -> camera position/look/fov.
// No DOM, no scene library: the caller passes the subject point/height and solid boxes.
import { TEMPLATES, type TemplateName, type TemplateSpec } from "./templates.ts";

export type V3 = [number, number, number];
export type Box = { min: V3; max: V3 };
export type Template = TemplateName;

const inside = (p: V3, b: Box) => p[0] >= b.min[0] && p[0] <= b.max[0] && p[1] >= b.min[1] && p[1] <= b.max[1] && p[2] >= b.min[2] && p[2] <= b.max[2];
const clearance = (p: V3, b: Box) => {
  const dx = Math.max(b.min[0] - p[0], 0, p[0] - b.max[0]);
  const dy = Math.max(b.min[1] - p[1], 0, p[1] - b.max[1]);
  const dz = Math.max(b.min[2] - p[2], 0, p[2] - b.max[2]);
  return Math.hypot(dx, dy, dz);
};
const mid = (r: [number, number]) => (r[0] + r[1]) / 2;

export type Framing = {
  /** primary subject height as a fraction of frame height; defaults to the template midpoint */
  frac?: number;
  /** camera height above the subject base; defaults to the template midpoint */
  height?: number;
  fov?: number;
  /** look height as a fraction of subject height above its base */
  lookFrac?: number;
  /** camera azimuth in degrees (0 = +x, 90 = +z) */
  az?: number;
  /** camera elevation above the subject base in degrees */
  el?: number;
};

export type SolveInput = {
  template: Template;
  /** primary subject base point (feet / block base) */
  target: V3;
  /** primary subject height in metres */
  height: number;
  framing?: Framing;
  boxes?: Box[];
  insert?: boolean;
};

export type SolveResult = {
  feasible: boolean;
  reason?: string;
  suggestion?: string;
  pos: V3;
  look: V3;
  distance: number;
  az: number;
  el: number;
  fov: number;
  height: number;
};

export function solveCamera(input: SolveInput): SolveResult {
  const s = TEMPLATES[input.template];
  const f = input.framing ?? {};
  const fov = f.fov ?? mid(s.fov);
  const frac = f.frac ?? mid(s.frac);
  const azBase = f.az ?? 25;
  const el = f.el ?? mid(s.el);
  const lookFrac = f.lookFrac ?? mid(s.lookFrac);
  const camH = f.height ?? mid(s.height);
  const dist = input.height / (2 * Math.tan((fov * Math.PI) / 360) * Math.max(0.01, frac));
  const boxes = input.boxes ?? [];
  let best: SolveResult | null = null;
  for (let k = -3; k <= 3; k++) {
    const az = azBase + k * s.azStep;
    const a = (az * Math.PI) / 180;
    const pos: V3 = [input.target[0] + Math.cos(a) * dist, camH, input.target[2] + Math.sin(a) * dist];
    if (boxes.some((b) => inside(pos, b))) continue;
    if (!input.insert && boxes.some((b) => clearance(pos, b) < 1.5)) continue;
    const look: V3 = [input.target[0], input.target[1] + input.height * lookFrac, input.target[2]];
    const score = Math.abs(az - azBase) + Math.abs(camH - mid(s.height)) * 0.1;
    if (!best || score < Math.abs(best.az - azBase) + Math.abs(best.height - mid(s.height)) * 0.1) {
      best = { feasible: true, pos, look, distance: dist, az, el, fov, height: camH };
    }
  }
  if (best) return best;
  return {
    feasible: false, reason: "no clear line for the template",
    suggestion: "move the subject 2–4 m away from the wall or open a side lane",
    pos: [input.target[0] + dist, camH, input.target[2]], look: [input.target[0], input.target[1] + input.height * lookFrac, input.target[2]],
    distance: dist, az: azBase, el, fov, height: camH,
  };
}
