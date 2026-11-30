// Outfit catalog: named code outfits with variants. The cast document selects `outfit` + `variant`; the
// catalog owns the drawing and the canvas-pool key prefix so two films can share an outfit.
import {
  BUILDER, CARETAKER, CAT, KID, MEDSOLDIER, OFFICER, OFFICIAL, OLDMAN, PARENT, PIGEON, RIFLEMAN, TOURIST, VENETIAN_MAN, VENETIAN_WOMAN, townsfolk, soldier, Outfit,
} from "../toon";

export type OutfitDef = {
  id: string;
  description: string;
  prefix: string;
  variants: number;
  make: (v: number) => Outfit;
};

export const OUTFITS: OutfitDef[] = [
  { id: "builder", description: "medieval builder in a brown tunic with a cap", prefix: "b", variants: 5, make: (v) => BUILDER(v) },
  { id: "oldman", description: "old builder with a white beard and cap", prefix: "old", variants: 1, make: () => OLDMAN },
  { id: "medsoldier", description: "medieval soldier with helmet, spear and red/gold jacket", prefix: "m", variants: 4, make: (v) => MEDSOLDIER(v) },
  { id: "tourist", description: "modern tourist with a hat and bright shirt", prefix: "t", variants: 8, make: (v) => TOURIST(v) },
  { id: "rifleman", description: "Napoleonic rifleman", prefix: "r", variants: 4, make: (v) => soldier(v) },
  { id: "officer", description: "Napoleonic officer", prefix: "o", variants: 1, make: () => OFFICER },
  { id: "kid", description: "child in a cap", prefix: "k", variants: 1, make: () => KID },
  { id: "parent", description: "parent with long hair", prefix: "p", variants: 1, make: () => PARENT },
  { id: "townsfolk", description: "townsperson in a coat", prefix: "c", variants: 8, make: (v) => townsfolk(v) },
  { id: "crowd", description: "anonymous town crowd (alias of townsfolk)", prefix: "cr", variants: 8, make: (v) => townsfolk(v) },
  { id: "cat", description: "small campanile cat: sit / walk / look up / flee", prefix: "cat", variants: 1, make: () => CAT },
  { id: "pigeon", description: "small grey pigeon with a flap cycle", prefix: "pig", variants: 1, make: () => PIGEON },
  { id: "venetianMan", description: "Venetian 1902 man in a suit and boater hat", prefix: "vm", variants: 4, make: () => VENETIAN_MAN },
  { id: "venetianWoman", description: "Venetian 1902 woman in a long dress and hat", prefix: "vw", variants: 4, make: () => VENETIAN_WOMAN },
  { id: "official", description: "1902 official in a frock coat and top hat", prefix: "off", variants: 1, make: () => OFFICIAL },
  { id: "caretaker", description: "campanile caretaker in an apron and cap", prefix: "ct", variants: 1, make: () => CARETAKER },
];

export const outfitRegistry: Record<string, OutfitDef> = Object.fromEntries(OUTFITS.map((o) => [o.id, o]));

export const getOutfit = (id: string): OutfitDef => {
  const o = outfitRegistry[id];
  if (!o) throw new Error(`unknown outfit "${id}"`);
  return o;
};
