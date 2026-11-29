// Set-piece registry: every scene piece is looked up by its catalog type.
import type { PieceDef } from "./types";
import { groundPlane, pathStrip, ringDecal, siteBlocks, weeds } from "./ground";
import { crenellatedWall, hills, houseRows, longBuilding, scatterHouses, scatterTrees, treeRows } from "./town";
import { baptistery, cathedral } from "./landmarks";
import { leaningTower } from "./tower";
import { campanile } from "../../../library-ext/campanile";
import { pavedSquare } from "../../../library-ext/pavedSquare";
import { arcadeRow } from "../../../library-ext/arcadeRow";
import { basilica } from "../../../library-ext/basilica";
import { waterPlane } from "../../../library-ext/waterPlane";
import { piazzaProps } from "../../../library-ext/piazzaProps";

export const PIECES: PieceDef[] = [
  groundPlane, pathStrip, ringDecal, siteBlocks, houseRows, scatterHouses, treeRows, scatterTrees, hills,
  crenellatedWall, longBuilding, weeds, cathedral, baptistery, leaningTower, campanile, pavedSquare, arcadeRow, basilica, waterPlane, piazzaProps,
];

export const pieceRegistry: Record<string, PieceDef> = Object.fromEntries(PIECES.map((p) => [p.type, p]));

export const getPiece = (type: string): PieceDef => {
  const p = pieceRegistry[type];
  if (!p) throw new Error(`unknown scene piece "${type}"`);
  return p;
};

export type { PieceDef, ParamMeta, AnchorInfo, PieceMeta, BuildCtx, BuiltPiece } from "./types";
