import { Film } from "../../core/ShortComposition";
import { loadShots } from "../../core/data/shots";
import type { ShotsDoc } from "../../core/data/shots";
import { loadTracks } from "../../core/data/tracks";
import type { TracksDoc } from "../../core/data/tracks";
import type { Beats } from "../../core/data/refs";
import { DataWorld, SceneDoc } from "../../core/data/scene";
import { loadStaging } from "../../core/data/staging";
import type { CastDoc } from "../../core/data/staging";
import type { FXDoc } from "../../core/data/fx";
import { loadKit } from "./world";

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

export function buildPisaDataFilm(doc: FilmDoc): Film {
  const beats = doc.beats;
  const S = loadShots(doc.shots, beats);
  const T = loadTracks(doc.tracks, beats);
  const tower = doc.scene.pieces.find((p) => p.type === "leaningTower");
  const heights = (tower?.params?.levels as number[] | undefined) ?? [10.5, 6.4, 6.4, 6.4, 6.4, 6.4, 6.4, 7];
  const stage = loadStaging(doc.cast, doc.fx, { beats, levelHeights: heights, fps: doc.clock.fps, shakeAt: (_name, f) => S.shakeAt(f) });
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
