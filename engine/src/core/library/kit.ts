// Kenney CC0 kit loading (cart, lantern). Vegetation is procedural in build.ts, so the kit is small and optional:
// a missing GLB just leaves the prop out instead of failing the film.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import type { Kit } from "../build";

const KENNEY = ["cart", "lantern"];
let kitP: Promise<Kit> | null = null;

export const loadKit = (): Promise<Kit> => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
