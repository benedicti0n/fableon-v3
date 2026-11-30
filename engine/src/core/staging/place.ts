// Actor placement helpers for the camera solver. Positions are relative to a primary subject and a side.
export type V3 = [number, number, number];
export type Side = "front" | "left" | "right" | "behind";

export const sideVector = (side: Side): [number, number] => {
  switch (side) {
    case "front": return [0, 1];
    case "behind": return [0, -1];
    case "left": return [-1, 0];
    default: return [1, 0];
  }
};

/** Two-shot: two figures `spacing` either side of the primary, on the camera's perpendicular. */
export const twoShot = (primary: V3, side: Side = "front", spacing = 0.6): [V3, V3] => {
  const [dx, dz] = sideVector(side);
  return [[primary[0] - dx * spacing, primary[1], primary[2] - dz * spacing],
          [primary[0] + dx * spacing, primary[1], primary[2] + dz * spacing]];
};

/** Foreground group: `n` actors in an arc `distance` in front of the primary, lateral +-`lateral`. */
export const foregroundGroup = (primary: V3, n: number, distance = 6, lateral = 1.5): V3[] => {
  const out: V3[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    out.push([primary[0] + t * lateral, primary[1], primary[2] + distance]);
  }
  return out;
};
