// Camera templates derived from the 30 hand-authored B + Pisa shots. Numbers are ranges, not per-shot
// coordinates: the solver picks a value from the scene and framing request.
export type TemplateName =
  | "hero_low_wide" | "wide_with_crowd_foreground" | "close_low_small_subject" | "establishing_aerial"
  | "low_group_with_backdrop" | "insert_wall_lowangle" | "two_shot" | "close_reaction"
  | "foreground_actor_crowd_crossing" | "forced_perspective" | "group_reaction_with_backdrop"
  | "crane_reveal" | "medium_on_ledge" | "push_in_reveal";

export type TemplateSpec = {
  /** primary subject's frame fraction (height / frame height) */
  frac: [number, number];
  /** camera height above ground, metres */
  height: [number, number];
  /** look height as a fraction of the primary subject height above its base */
  lookFrac: [number, number];
  fov: [number, number];
  /** elevation above the subject point, degrees (when height is not the driver) */
  el: [number, number];
  /** azimuth search step around the requested side, degrees */
  azStep: number;
  note: string;
};

export const TEMPLATES: Record<TemplateName, TemplateSpec> = {
  hero_low_wide: { frac: [0.55, 0.80], height: [1.2, 2.0], lookFrac: [0.35, 0.55], fov: [50, 60], el: [2, 8], azStep: 30, note: "full subject, low camera, backdrop visible" },
  wide_with_crowd_foreground: { frac: [0.12, 0.22], height: [1.4, 2.6], lookFrac: [0.35, 0.55], fov: [50, 60], el: [3, 10], azStep: 30, note: "crowd 5-25 m ahead, subject behind" },
  close_low_small_subject: { frac: [0.35, 0.60], height: [0.25, 0.7], lookFrac: [0.25, 0.50], fov: [30, 45], el: [-4, 6], azStep: 15, note: "small animal/prop, camera near the ground" },
  establishing_aerial: { frac: [0.35, 0.55], height: [70, 150], lookFrac: [0.30, 0.45], fov: [40, 50], el: [18, 30], azStep: 45, note: "town/landscape from above" },
  low_group_with_backdrop: { frac: [0.10, 0.20], height: [0.8, 1.5], lookFrac: [0.45, 0.60], fov: [50, 70], el: [2, 8], azStep: 30, note: "group 6-8 m ahead, landmark behind" },
  insert_wall_lowangle: { frac: [0.45, 0.70], height: [1.2, 3.5], lookFrac: [0.55, 0.75], fov: [35, 55], el: [8, 25], azStep: 15, note: "wall/mechanism insert, looking up" },
  two_shot: { frac: [0.22, 0.34], height: [1.2, 1.5], lookFrac: [0.55, 0.70], fov: [38, 48], el: [2, 8], azStep: 20, note: "two people, 5.5 m, backdrop 5-10 m behind" },
  close_reaction: { frac: [0.50, 0.70], height: [1.3, 1.7], lookFrac: [0.80, 0.95], fov: [36, 44], el: [0, 6], azStep: 15, note: "single face, 4-7 m, push" },
  foreground_actor_crowd_crossing: { frac: [0.18, 0.30], height: [1.3, 1.8], lookFrac: [0.55, 0.70], fov: [45, 55], el: [3, 8], azStep: 20, note: "officer foreground, crowd crossing behind" },
  forced_perspective: { frac: [0.45, 0.65], height: [0.1, 0.8], lookFrac: [0.20, 0.45], fov: [55, 70], el: [-4, 10], azStep: 15, note: "small subject at the lens, landmark towering" },
  group_reaction_with_backdrop: { frac: [0.20, 0.34], height: [1.0, 1.6], lookFrac: [0.50, 0.70], fov: [42, 52], el: [3, 10], azStep: 25, note: "group 6-9 m, oblique 30-45 degrees" },
  crane_reveal: { frac: [0.30, 0.55], height: [10, 50], lookFrac: [0.35, 0.55], fov: [45, 60], el: [10, 30], azStep: 30, note: "start low, crane up; second key higher" },
  medium_on_ledge: { frac: [0.35, 0.55], height: [60, 80], lookFrac: [0.60, 0.85], fov: [35, 45], el: [0, 8], azStep: 15, note: "subject on a ledge, then crane out" },
  push_in_reveal: { frac: [0.25, 0.45], height: [1.2, 2.0], lookFrac: [0.45, 0.65], fov: [40, 55], el: [2, 8], azStep: 20, note: "slow push that reveals the backdrop" },
};
