// Event timeline export (S7): the same cast/fx/shots data, flattened to timed events that audio derives cues
// from. Hammer strikes use the shared hammerStrike formula so the SFX stem and the picture agree exactly.
import { loadShots } from "./shots";
import type { ShotsDoc } from "./shots";
import { loadTracks } from "./tracks";
import type { TracksDoc } from "./tracks";
import type { Beats, FrameRef } from "./refs";
import { resolveRef } from "./refs";
import { expandCrowd } from "../library/crowds";
import type { ActorDoc, CrowdDoc } from "../library/crowds";
import type { CastDoc } from "./staging";
import { hammerStrike } from "./staging";
import type { FXDoc } from "./fx";
import type { SceneDoc } from "./scene";

export type EventDoc = {
  kind: string;
  frame: number;
  shot?: number;
  actor?: number;
  crowd?: string;
  count?: number;
  distance?: number;
  onScreen?: boolean;
  gain?: number;
  name?: string;
  type?: string;
  from?: number;
  to?: number;
  at?: [number, number, number];
  value?: string;
};
export type EventsDoc = { version: 1; fps: number; total: number; events: EventDoc[] };

export type EventsInput = {
  fps: number;
  total: number;
  beats: Beats;
  shots: ShotsDoc;
  tracks: TracksDoc;
  scene: SceneDoc;
  cast: CastDoc;
  fx: FXDoc;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** reference hammer_times: struck where (t * rate + off) % 1 == 0.22 */
export const hammerTimes = (rate: number, off: number, a: number, b: number): number[] => {
  const out: number[] = [];
  let n = Math.floor(a * rate + off);
  for (;;) {
    const t = (n + 0.22 - off) / rate;
    if (t > b) break;
    if (t >= a) out.push(t);
    n += 1;
  }
  return out;
};

const levelHeights = (scene: SceneDoc): number[] => {
  const t = scene.pieces.find((p) => p.type === "leaningTower");
  return (t?.params?.levels as number[] | undefined) ?? [10.5, 6.4, 6.4, 6.4, 6.4, 6.4, 6.4, 7];
};

export function buildEvents(input: EventsInput): EventsDoc {
  const S = loadShots(input.shots, input.beats);
  const T = loadTracks(input.tracks, input.beats);
  const heights = levelHeights(input.scene);
  const baseY = heights.map((_, i) => heights.slice(0, i).reduce((a, b) => a + b, 0));
  const pt = (lvl: number, x: number, y: number, z: number): [number, number, number] => [x, (baseY[Math.max(0, Math.min(baseY.length - 1, lvl))] ?? 0) + y, z];
  const events: EventDoc[] = [];
  const add = (e: EventDoc) => events.push(e);

  for (const [name, b] of Object.entries(input.beats ?? {})) {
    if (name === "$schema" || name === "version" || typeof b !== "object" || typeof b.frame !== "number") continue;
    add({ kind: "beat", name, frame: b.frame });
  }

  for (const f of S.flashes) add({ kind: "flash", frame: f });
  for (const s of S.shots) {
    for (const [f, gain] of input.shots.kicks ?? []) {
      const fr = resolveRef(f, input.beats);
      if (fr >= s.a && fr < s.b) add({ kind: "kick", shot: s.id, frame: fr, gain });
    }
    for (const sh of input.shots.shakes ?? []) {
      const from = resolveRef(sh.from, input.beats), to = resolveRef(sh.to, input.beats);
      if (from >= s.a && from < s.b) add({ kind: "shake", name: sh.name, from, to, frame: from, gain: sh.gain });
    }
    for (const c of s.doc.cams ?? []) if (c.cut) add({ kind: "cut", shot: s.id, frame: resolveRef(c.f, input.beats) });
  }
  for (const [id, x] of Object.entries(input.shots.xfade ?? {})) {
    const shot = S.shots.find((s) => String(s.id) === id);
    if (shot) add({ kind: "xfade", shot: shot.id, frame: shot.a - x / 2, to: x });
  }

  for (const s of S.shots) {
    const state = T.stateAt(s.id, s.a);
    const entry = input.cast.shots[String(s.id)];
    if (!entry) continue;
    const cam = S.camAt(s.id, s.a);
    const forward = [cam.look[0] - cam.pos[0], cam.look[1] - cam.pos[1], cam.look[2] - cam.pos[2]];
    const fl = Math.hypot(...forward) || 1;
    const fx = forward[0] / fl, fy = forward[1] / fl, fz = forward[2] / fl;
    const rl = Math.hypot(-fz, fx) || 1, rx = -fz / rl, rz = fx / rl;
    const dist = (x: number, y: number, z: number) => Math.hypot(x - cam.pos[0], y - cam.pos[1], z - cam.pos[2]);
    const onScreen = (x: number, y: number, z: number) => {
      const d = [x - cam.pos[0], y - cam.pos[1], z - cam.pos[2]];
      const depth = d[0] * fx + d[1] * fy + d[2] * fz;
      const side = Math.abs(d[0] * rx + d[2] * rz);
      return depth > 0 && side < depth * 0.6;
    };
    const actors: ActorDoc[] = [];
    for (const c of entry.crowds ?? []) {
      actors.push(...expandCrowd(c, { f: s.a, state, fps: input.fps, beats: input.beats, pt, levelHeights: heights }));
    }
    actors.push(...(entry.actors ?? []));
    for (const a of actors) {
      const id = a.id ?? 1;
      const pos = a.at ?? [0, 0, 0];
      if (a.expr && Array.isArray(a.expr)) {
        for (const k of a.expr) add({ kind: "expr", shot: s.id, actor: id, frame: resolveRef(k.at, input.beats), value: k.value });
      }
      const h = a.pose?.hammer;
      const from = Math.max(s.a, a.pose?.propFrom === undefined ? s.a : resolveRef(a.pose.propFrom, input.beats));
      const to = Math.min(s.b, a.pose?.propUntil === undefined ? s.b : resolveRef(a.pose.propUntil, input.beats));
      if (a.pose?.prop === "hammer" && h?.rate !== undefined && !h.expr && from < to) {
        for (const t of hammerTimes(h.rate, h.offset ?? 0, from / input.fps, to / input.fps)) {
          add({ kind: "hammer", shot: s.id, actor: id, frame: t * input.fps, distance: dist(pos[0], pos[1], pos[2]), onScreen: onScreen(pos[0], pos[1], pos[2]) });
        }
      }
    }
    for (const c of entry.crowds ?? []) {
      if (c.type !== "column") continue;
      const start = Math.max(s.a, resolveRef(c.start, input.beats));
      const end = s.b;
      for (let f = start; f < end; f += input.fps / 2) {
        const st = T.stateAt(s.id, f);
        const as = expandCrowd(c, { f, state: st, fps: input.fps, beats: input.beats, pt, levelHeights: heights });
        const p = as[0]?.at ?? [0, 0, 0];
        add({ kind: "footfall", shot: s.id, crowd: "column", count: as.length, frame: f, distance: dist(p[0], p[1], p[2]), onScreen: onScreen(p[0], p[1], p[2]) });
      }
    }
  }

  for (const e of input.fx.events) {
    const from = e.from === undefined ? 0 : resolveRef(e.from, input.beats);
    const to = e.to === undefined ? input.total : resolveRef(e.to, input.beats);
    let at: [number, number, number] | undefined = e.at;
    if (e.anchor) {
      const o = e.anchor.offset ?? [0, 0, 0];
      if (e.anchor.name === "levelTop" || e.anchor.name === "levelCentre") {
        const lvl = Math.max(0, Math.min(heights.length - 1, e.anchor.args?.[0] ?? 0));
        at = [o[0], (baseY[lvl] ?? 0) + o[1], o[2]];
      }
    }
    add({ kind: "fx", type: e.type, from, to, frame: from, shot: Array.isArray(e.shot) ? e.shot[0] : e.shot, at });
  }

  events.sort((a, b) => a.frame - b.frame || a.kind.localeCompare(b.kind));
  return { version: 1, fps: input.fps, total: input.total, events };
}
