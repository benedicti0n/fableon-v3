// Generic JSON film assembly for the DataShort composition: load shots/tracks, build the piece scene, bind the
// data cast/fx stage and expose the Film. Nothing here knows about Pisa or the reference video.
import { Film } from "../ShortComposition";
import { loadShots } from "./shots";
import type { ShotsDoc } from "./shots";
import { loadTracks } from "./tracks";
import type { TracksDoc } from "./tracks";
import type { Beats } from "./refs";
import { DataWorld, SceneDoc } from "./scene";
import { loadStaging } from "./staging";
import type { CastDoc } from "./staging";
import type { FXDoc } from "./fx";
import { loadKit } from "../library/kit";

export type FilmDoc = {
  width?: number;
  height?: number;
  clock: { fps: number; total: number };
  beats: Beats & { $schema?: string; version?: number };
  shots: ShotsDoc;
  tracks: TracksDoc;
  scene: SceneDoc;
  cast: CastDoc;
  fx: FXDoc;
};

export function buildDataFilm(doc: FilmDoc): Film {
  const beats = doc.beats;
  const S = loadShots(doc.shots, beats);
  const T = loadTracks(doc.tracks, beats);
  const tower = doc.scene.pieces.find((p) => p.type === "leaningTower");
  const heights = (tower?.params?.levels as number[] | undefined) ?? [10.5, 6.4, 6.4, 6.4, 6.4, 6.4, 6.4, 7];
  const stage = loadStaging(doc.cast, doc.fx, { beats, levelHeights: heights, fps: doc.clock.fps, shakeAt: (name, f) => S.shakeNamedAt(name, f) });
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
    createWorld: (kit) => new DataWorld(kit, { shots: S, tracks: T, scene: doc.scene, fps: doc.clock.fps, beats, stage }),
    loadKit,
  };
}
