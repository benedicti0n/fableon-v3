// Code metadata for the authoring catalog. Keep in sync with the core/cards, toon and data runtimes.
export const CATALOG = {
  version: 1,
  pieces: [
    {
      type: "pisaPiazza",
      params: {},
      anchors: ["levelTop(k)", "levelCentre(k)", "towerBase"],
      note: "Pisa piazza, cathedral, baptistery, wall, houses, tower and site; the bridge set piece for Phase 3",
    },
  ],
  pieceTypesPlanned: ["groundPlane", "pathStrip", "ringDecal", "houseRows", "treeRows", "hills", "crenellatedWall", "longBuilding", "siteBlocks", "weeds"],
  outfits: ["BUILDER", "OLDMAN", "MEDSOLDIER", "TOURIST", "RIFLEMAN", "OFFICER", "KID", "PARENT"],
  poses: ["stand", "march", "hold", "hammer", "wave"],
  expressions: ["neutral", "stern", "grin", "laugh", "smile", "smile_closed", "whistle", "nervous", "shock", "relief", "relief_open", "dazed"],
  props: ["hammer", "rifle", "sword", "icecream", "shako"],
  fx: ["burst", "stars", "creak", "puff", "banana", "mud", "drops", "cracks", "dust", "shadow", "contact"],
  easing: ["const", "linear", "smooth", "glide", "easeOut4", "easeOutOvershoot", "accelerate", "step"],
  cameraKinds: ["zoom", "dolly"],
  crowds: ["tourists", "tourist1", "site", "builders", "mud", "lean", "war", "none", "oldman", "whatif", "rebuild", "banana", "quake", "ending"],
  expressionsCount: 12,
  note: "Phase 3 catalog: camera/tracks are data; scene/cast components are selected by the film document and implemented in the library.",
};
