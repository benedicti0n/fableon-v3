// Measured framing presets: the primary's base/top NDC positions, camera height, fov and relative azimuth.
export type Preset = {
  family: string;
  name: string;
  source: number;
  primary: string;
  height: number;
  camH: number;
  fov: number;
  yBase: number;
  yTop: number;
  xC: number;
  azRel: number;
  distHint?: number;
  minClearance?: number;
  note: string;
};

export const B_PRESETS: Preset[] = [
  { family: "hero_low_wide", name: "full", source: 1, primary: "tower", height: 97, camH: 1.5, fov: 60, yBase: -0.18, yTop: 0.88, xC: 0.04, azRel: 0, note: "tower full, base low" },
  { family: "wide_with_crowd_foreground", name: "collapse", source: 2, primary: "tower", height: 97, camH: 1.6, fov: 60, yBase: -0.56, yTop: 0.95, xC: 0.0, azRel: 0, note: "crowd foreground, tower behind" },
  { family: "close_low_small_subject", name: "cat", source: 3, primary: "cat", height: 0.5, camH: 0.32, fov: 30, yBase: -0.31, yTop: 0.09, xC: -0.34, azRel: 0, note: "cat close, low camera" },
  { family: "establishing_aerial", name: "tower", source: 4, primary: "tower", height: 97, camH: 150, fov: 40, yBase: -0.06, yTop: 0.67, xC: 0.31, azRel: 0, note: "aerial, tower right of centre" },
  { family: "low_group_with_backdrop", name: "point", source: 5, primary: "group", height: 1.75, camH: 0.80, fov: 60, yBase: -0.63, yTop: -0.23, xC: 0.14, azRel: 0, note: "group low, tower backdrop" },
  { family: "insert_wall_lowangle", name: "crack", source: 6, primary: "crack", height: 50, camH: -6.6, fov: 50, yBase: -1.48, yTop: 0.67, xC: 0.02, azRel: 0, distHint: 16.6, note: "crack insert, camera below base" },
  { family: "two_shot", name: "official", source: 7, primary: "pair", height: 1.9, camH: 1.30, fov: 42, yBase: -0.61, yTop: 0.28, xC: 0.0, azRel: 0, note: "official + caretaker" },
  { family: "close_reaction", name: "official", source: 8, primary: "official", height: 1.9, camH: 1.50, fov: 40, yBase: -1.01, yTop: 0.07, xC: 0.0, azRel: 0, note: "official close, head top" },
  { family: "foreground_actor_crowd_crossing", name: "officer", source: 9, primary: "officer", height: 1.9, camH: 1.50, fov: 50, yBase: -1.00, yTop: 0.04, xC: -0.84, azRel: 0, note: "officer left edge, crowd" },
  { family: "close_low_small_subject", name: "cat_after_cut", source: 9, primary: "cat", height: 0.5, camH: 0.40, fov: 36, yBase: -0.18, yTop: 0.04, xC: 0.0, azRel: 0, note: "cat after the cut" },
  { family: "hero_low_wide", name: "towering", source: 10, primary: "tower", height: 97, camH: 1.40, fov: 60, yBase: -0.94, yTop: 0.77, xC: 0.03, azRel: 0, note: "tower towering, base near bottom" },
  { family: "forced_perspective", name: "cat", source: 11, primary: "cat", height: 0.5, camH: 0.12, fov: 66, yBase: -0.91, yTop: -0.60, xC: 0.02, azRel: 0, note: "cat at the lens, wall soaring" },
  { family: "group_reaction_with_backdrop", name: "crowd", source: 12, primary: "group", height: 1.9, camH: 1.25, fov: 45, yBase: -0.48, yTop: 0.15, xC: -0.07, azRel: 0, note: "nervous crowd, oblique" },
  { family: "hero_low_wide", name: "towering_cut", source: 13, primary: "tower", height: 97, camH: 1.20, fov: 60, yBase: -0.60, yTop: 1.10, xC: 0.0, azRel: 0, note: "collapse, spire cut on purpose" },
  { family: "crane_reveal", name: "group_low", source: 14, primary: "group", height: 1.9, camH: 0.90, fov: 60, yBase: -1.09, yTop: -0.60, xC: -0.67, azRel: 0, note: "crane start, group low left" },
  { family: "crane_reveal", name: "tower_high", source: 14, primary: "tower", height: 97, camH: 42, fov: 55, yBase: -1.01, yTop: 0.80, xC: 0.0, azRel: 0, note: "crane end, tower full" },
  { family: "medium_on_ledge", name: "cat", source: 15, primary: "cat", height: 0.5, camH: 0.55, fov: 36, yBase: -0.34, yTop: 0.0, xC: 0.0, azRel: 0, minClearance: 0.3, note: "cat on the ledge" },
  { family: "medium_on_ledge", name: "tower_out", source: 15, primary: "tower", height: 100.7, camH: 110, fov: 45, yBase: -0.34, yTop: 0.53, xC: 0.0, azRel: 0, note: "crane out over Venice" },
];
