// The emoji dataset of EmojiPicker as objects: parsed once from the generated lines (data.ts, loaded lazily), skin
// tones applied where Unicode defines them. Pure: no DOM.

/** The categories, in Unicode's order. */
export type EmojiGroup = "smileys" | "people" | "animals" | "food" | "travel" | "activities" | "objects" | "symbols" | "flags";
/** The categories of the picker, in Unicode's order (the category nav and the sections follow it). */
export const EMOJI_GROUPS: readonly EmojiGroup[] = ["smileys", "people", "animals", "food", "travel", "activities", "objects", "symbols", "flags"];

/** One emoji of the dataset. */
export interface Emoji {
  /** The emoji (fully qualified, no skin tone). */ char: string;
  /** English name (CLDR). */ name: string;
  /** English keywords, comma separated. */ keywords: string;
  /** Turkish name (CLDR). */ trName: string;
  /** Turkish keywords, comma separated. */ trKeywords: string;
  group: EmojiGroup;
  /** The emoji version it came with (older systems lack newer ones). */ version: number;
  /** Code point positions a skin tone modifier follows; null: no skin tones. */ tones: readonly number[] | null;
}
/** The parsed dataset. */
export interface EmojiData { groups: readonly { id: EmojiGroup; emoji: readonly Emoji[] }[]; byChar: ReadonlyMap<string, Emoji> }
/** What a dataset module gives (data.ts, or your own loader's result). */
export interface EmojiSource { EMOJI_LINES: string }

/** The five skin tone modifiers (light … dark); tone 0 is the default yellow. */
export const SKIN_TONES: readonly string[] = ["\u{1F3FB}", "\u{1F3FC}", "\u{1F3FD}", "\u{1F3FE}", "\u{1F3FF}"];

/** Lines of the generated dataset → groups of emoji and a lookup by emoji. */
export function parseEmoji(lines: string): EmojiData {
  const groups: { id: EmojiGroup; emoji: Emoji[] }[] = [], byChar = new Map<string, Emoji>();
  let cur: { id: EmojiGroup; emoji: Emoji[] } | null = null;
  for (const line of lines.split("\n")) {
    if (!line) continue;
    // a category line has no tab ("#️⃣" itself starts with "#")
    if (!line.includes("\t")) { cur = { id: line.slice(1) as EmojiGroup, emoji: [] }; groups.push(cur); continue; }
    if (!cur) continue;
    const [char = "", name = "", keywords = "", trName = "", trKeywords = "", ver = "0", tone = ""] = line.split("\t");
    const e: Emoji = { char, name, keywords, trName, trKeywords, group: cur.id, version: Number(ver) || 0, tones: tone ? tone.split(",").map(Number) : null };
    cur.emoji.push(e);
    byChar.set(char, e);
  }
  return { groups, byChar };
}

/** The emoji with a skin tone (1–5; 0 or an emoji without tones: as it is). */
export function withTone(e: Pick<Emoji, "char" | "tones">, tone: number): string {
  const mod = SKIN_TONES[tone - 1];
  if (!mod || !e.tones) return e.char;
  const cps = Array.from(e.char), out: string[] = [];
  for (let i = 0; i < cps.length; i++) {
    // the modifier takes the place of a presentation selector that followed the base
    if (cps[i] === "️" && e.tones.includes(i - 1)) continue;
    out.push(cps[i] as string);
    if (e.tones.includes(i)) out.push(mod);
  }
  return out.join("");
}
