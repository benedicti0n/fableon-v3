// The Pisa film built from the JSON documents. The scene/cast components are selected by the film doc
// and supplied by this video's library (the port keeps them as reusable primitives).
import { Film } from "../../core/ShortComposition";
import { loadShots } from "../../core/data/shots";
import type { ShotsDoc } from "../../core/data/shots";
import { loadTracks } from "../../core/data/tracks";
import type { TracksDoc } from "../../core/data/tracks";
import type { Beats } from "../../core/data/refs";
import type { TowerState } from "./story";
import { World, loadKit } from "./world";
import { stage } from "./staging";

export type FilmDoc = {
  width?: number;
  height?: number;
  clock: { fps: number; total: number };
  beats: Beats & { $schema?: string; version?: number };
  shots: ShotsDoc;
  tracks: TracksDoc;
  scene: { pieces: { type: string; params?: Record<string, unknown> }[] };
  cast: { generator: string };
  fx: { generator?: string };
};

export function buildPisaDataFilm(doc: FilmDoc): Film {
  const piece = doc.scene?.pieces?.find((p) => p.type === "pisaPiazza");
  if (!piece) throw new Error("DataShort: scene must contain a pisaPiazza piece");
  if (doc.cast?.generator !== "pisaStage") throw new Error("DataShort: cast generator must be pisaStage");
  const beats = doc.beats;
  const S = loadShots(doc.shots, beats);
  const T = loadTracks(doc.tracks, beats);
  const stateAt = (id: number, f: number): TowerState => {
    const s = T.stateAt(id, f);
    return {
      built: s.built, lean: s.lean, curve: s.curve, fall: s.fall, sway: s.sway,
      scaffold: s.scaffold, decay: s.decay, weeds: s.weeds,
      era: s.era === 1 ? "modern" : "medieval",
    };
  };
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
    createWorld: (kit) => new World(kit, { camAt: S.camAt, stateAt, stage }),
    loadKit,
  };
}
