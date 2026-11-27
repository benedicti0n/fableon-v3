import { Film } from "../../core/ShortComposition";
import { loadKit, World } from "./world";
import { FLASHES, FPS, SHOTS, TOTAL, dofAt, layersAt } from "./story";

export const PISA_FRAMES = TOTAL;

export const pisaFilm: Film = {
  id: "PisaShort",
  fps: FPS,
  total: TOTAL,
  shots: SHOTS,
  layersAt,
  dofAt,
  flashes: FLASHES,
  createWorld: (kit) => new World(kit),
  loadKit,
};
