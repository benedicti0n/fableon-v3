// Story-card rubric: the director plans cards before any shot JSON. Pure and testable.
export type StoryCard = {
  id: number;
  a: number;
  b: number;
  line: string;
  beat: string;
  setting: string;
  action: string;
  characters: string[];
  props: string[];
  pieces: string[];
  camera: string;
  size: "aerial" | "establishing" | "wide" | "medium" | "close" | "insert";
  subject: string;
  distance_m: number;
  light: "day" | "golden";
  joke: string;
  sound_hit: string;
};
export type StoryDoc = { version: 1; cards: StoryCard[] };

const SETTING = new Set(["pavedSquare", "arcadeRow", "basilica", "cathedral", "waterPlane", "pathStrip", "houseRows"]);
const has = (s: string, ...words: string[]) => words.some((w) => s.toLowerCase().includes(w.toLowerCase()));

export function validateStory(doc: StoryDoc): string[] {
  const e: string[] = [];
  const cards = doc.cards ?? [];
  if (!cards.length) return ["no cards"];
  cards.forEach((c, i) => {
    if (c.id !== i + 1) e.push(`card ${i + 1}: id must be ${i + 1}`);
    if (!(c.b > c.a)) e.push(`card ${c.id}: b must be after a`);
    if (i > 0 && c.a !== cards[i - 1].b) e.push(`card ${c.id}: frames must be contiguous (starts ${c.a}, previous ends ${cards[i - 1].b})`);
    if (!c.action.trim() || c.action.split(/\s+/).length < 3) e.push(`card ${c.id}: needs a concrete visible action`);
    if (!c.camera.trim()) e.push(`card ${c.id}: camera missing`);
    if (!c.subject.trim()) e.push(`card ${c.id}: subject missing`);
    if (!(c.distance_m > 0)) e.push(`card ${c.id}: distance_m must be positive`);
    if (c.light === "golden" && c.line !== "L6" && !has(`${c.line} ${c.action} ${c.beat}`, "time", "years", "later", "golden", "century", "सदी", "साल")) {
      e.push(`card ${c.id}: golden light is only for time passing or a mood change`);
    }
  });

  const chars = cards.filter((c) => c.characters.length > 0).length;
  if (chars < Math.ceil(cards.length * 0.6)) e.push(`characters appear in ${chars}/${cards.length}; need 60%`);

  const sizes = new Set(cards.map((c) => c.size));
  if (!cards.some((c) => c.size === "aerial" || c.size === "establishing")) e.push("need at least one aerial/establishing card");
  if (cards.filter((c) => c.size === "close" || c.size === "insert").length < 2) e.push("need at least two close/insert cards");
  if (sizes.size < 3) e.push(`need at least three shot sizes; got ${[...sizes].join(", ")}`);

  for (let i = 2; i < cards.length; i++) {
    const [a, b, c] = [cards[i - 2], cards[i - 1], cards[i]];
    if (a.subject === b.subject && b.subject === c.subject && a.distance_m > 0 && b.distance_m > 0 && c.distance_m > 0) {
      const ratio = (x: number, y: number) => Math.max(x, y) / Math.min(x, y);
      if (ratio(a.distance_m, b.distance_m) <= 1.3 && ratio(b.distance_m, c.distance_m) <= 1.3) {
        e.push(`cards ${a.id}-${c.id}: three consecutive ${a.subject} shots at a similar distance`);
      }
    }
  }

  if (!cards.some((c) => c.pieces.some((p) => SETTING.has(p)))) {
    e.push("setting is not identifiable: include a pavedSquare/arcadeRow/basilica/waterPlane/pathStrip piece");
  }
  const lines = new Set(cards.map((c) => c.line));
  const jokes = cards.filter((c) => c.joke.trim()).length;
  if (jokes < Math.ceil(lines.size / 2)) e.push(`need one visual joke/reaction per two lines; got ${jokes} for ${lines.size} lines`);
  const hook = cards.find((c) => c.line === "L0");
  if (hook && !has(`${hook.action} ${hook.characters.join(" ")} ${hook.props.join(" ")}`, "cat", "बिल्ली")) {
    e.push("the hook card must show the hook fact (the cat)");
  }
  return e;
}
