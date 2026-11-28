import { Film } from "../../core/ShortComposition";
import { loadShots } from "../../core/data/shots";
import type { ShotsDoc } from "../../core/data/shots";
import { loadTracks } from "../../core/data/tracks";
import type { TracksDoc } from "../../core/data/tracks";
import type { Beats } from "../../core/data/refs";
import { DataWorld, SceneDoc } from "../../core/data/scene";
import type { StageFn } from "../../core/data/staging";
import type { TowerState } from "./story";
import { loadKit } from "./world";
import { stage } from "./staging";

export type FilmDoc = {
  width?: number;
  height?: number;
  clock: { fps: number; total: number };
  beats: Beats & { $schema?: string; version?: number };
  shots: ShotsDoc;
  tracks: TracksDoc;
  scene: SceneDoc;
  cast: { generator: string };
  fx: { generator?: string };
};

export function buildPisaDataFilm(doc: FilmDoc): Film {
  if (doc.cast?.generator !== "pisaStage") throw new Error("DataShort: cast generator must be pisaStage");
  const beats = doc.beats;
  const S = loadShots(doc.shots, beats);
  const T = loadTracks(doc.tracks, beats);
  const stageFn: StageFn = (id, f, state, cam, pt, fps) => stage(id, f, state as unknown as TowerState, cam, pt, fps);
  return {
    id: "DataShort",
    fps: doc.clock.fps,
    total: doc.clock.total,
    width: doc.width ?? 1080,
    height: doc.height ?? 1920,
    shots: S.shots,
    layersAt: S.layersAt,
    dofAt: S.dofAt,
    flashes: S.flashes,
    createWorld: (kit) => new DataWorld(kit, { shots: S, tracks: T, scene: doc.scene, fps: doc.clock.fps, beats, stage: stageFn }),
    loadKit,
  };
}
