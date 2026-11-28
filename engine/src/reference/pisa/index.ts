import { Film } from "../../core/ShortComposition";
import { loadKit } from "../../core/library/kit";
import { World } from "./world";
import { FLASHES, FPS, SHOTS, TOTAL, dofAt, layersAt } from "./story";

export const PISA_FRAMES = TOTAL;

export const pisaFilm: Film = {
  id: "PisaShort",
  fps: FPS,
  total: TOTAL,
  width: 1080,
  height: 1920,
  shots: SHOTS,
  layersAt,
  dofAt,
  flashes: FLASHES,
  createWorld: (kit) => new World(kit),
  loadKit,
};
