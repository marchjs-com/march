// The Glyphs panel: the characters of a Unicode block (Latin, Turkish letters, punctuation, currency, arrows, math,
// shapes, symbols, dingbats…) drawn in the active text layer's font, a search (a character, a code such as U+20BA, or
// a word like "arrow", "lira", "yıldız"), recently used glyphs, and insertion: at the caret while typing (joining
// the typing session's undo step), else at the end of the active text layer (one undo step).
import { signal, computed, untrack, effect } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { setStyle } from "../../../../core/util.ts";
import { Button } from "../../../actions/button/index.ts";
import { Select } from "../../../forms/select/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { editText, insertText, textLength, typeText } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import { kept, pop, gridKeys, columnsOf, activeText, typeSession } from "./creative-common.ts";

export interface GlyphBlock { id: string; name: string; chars: string[] }

const span = (a: number, b: number): string[] => { const out: string[] = []; for (let c = a; c <= b; c++) out.push(String.fromCodePoint(c)); return out; };
/** Unicode blocks offered (printable parts only). */
export const BLOCKS: GlyphBlock[] = [
  { id: "turkish", name: "Turkish letters", chars: [..."ÇçĞğİıÖöŞşÜüÂâÎîÛû₺"] },
  { id: "latin", name: "Basic Latin", chars: span(0x21, 0x7e) },
  { id: "latin1", name: "Latin-1 Supplement", chars: span(0xa1, 0xff).filter((c) => c !== "­") },
  { id: "latin-a", name: "Latin Extended-A", chars: span(0x100, 0x17f) },
  { id: "greek", name: "Greek", chars: span(0x391, 0x3a1).concat(span(0x3a3, 0x3a9), span(0x3b1, 0x3c9)) },
  { id: "cyrillic", name: "Cyrillic", chars: span(0x410, 0x44f) },
  { id: "punctuation", name: "Punctuation", chars: span(0x2010, 0x2027).concat(span(0x2030, 0x205e)) },
  { id: "currency", name: "Currency", chars: span(0x20a0, 0x20c0) },
  { id: "letterlike", name: "Letterlike symbols", chars: span(0x2100, 0x214f) },
  { id: "numbers", name: "Number forms", chars: span(0x2150, 0x2189) },
  { id: "arrows", name: "Arrows", chars: span(0x2190, 0x21ff) },
  { id: "math", name: "Math operators", chars: span(0x2200, 0x22ff) },
  { id: "box", name: "Box drawing", chars: span(0x2500, 0x257f) },
  { id: "shapes", name: "Geometric shapes", chars: span(0x25a0, 0x25ff) },
  { id: "symbols", name: "Miscellaneous symbols", chars: span(0x2600, 0x26ff) },
  { id: "dingbats", name: "Dingbats", chars: span(0x2700, 0x27bf) },
];

/** Words the search knows (English and Turkish). */
const WORDS: Record<string, string> = {
  arrow: "←↑→↓↔↕⇐⇒⇔➔➜➤", ok: "←↑→↓↔↕⇐⇒⇔➔➜➤", heart: "♥♡❤❥", kalp: "♥♡❤❥", star: "★☆✦✧✩✪✫✬✭✮✯", "yıldız": "★☆✦✧✩✪",
  check: "✓✔☑", "onay": "✓✔☑", cross: "✗✘×☒", "çarpı": "✗✘×", lira: "₺", tl: "₺", euro: "€", avro: "€", dollar: "$", dolar: "$",
  pound: "£", yen: "¥", copyright: "©", registered: "®", trademark: "™", degree: "°", derece: "°", bullet: "•◦‣⁃", madde: "•◦",
  dash: "‐‑‒–—―", tire: "‐–—", quote: "“”‘’«»‹›„", "tırnak": "“”‘’«»", ellipsis: "…", "üç nokta": "…", section: "§", paragraph: "¶",
  "plus minus": "±", infinity: "∞", "sonsuz": "∞", music: "♩♪♫♬", "müzik": "♪♫", sun: "☀☼", "güneş": "☀", smile: "☺☻", fraction: "½⅓⅔¼¾⅛",
  "kesir": "½⅓¼¾", turkish: "ÇçĞğİıÖöŞşÜü", "türkçe": "ÇçĞğİıÖöŞşÜü",
};

/** Glyphs for a search: a character, a code point (U+20BA, 20ba), a known word or a block name. */
export function searchGlyphs(q: string): string[] {
  const s = q.trim();
  if (!s) return [];
  const code = /^(?:u\+|0x)?([0-9a-f]{2,6})$/i.exec(s);
  const out: string[] = [];
  if (code) { const n = parseInt(code[1]!, 16); if (n <= 0x10ffff) out.push(String.fromCodePoint(n)); }
  if ([...s].length === 1) out.push(s);
  const low = s.toLocaleLowerCase("tr");
  for (const [w, cs] of Object.entries(WORDS)) if (w.startsWith(low) || (low.length > 2 && w.includes(low))) out.push(...cs);
  for (const b of BLOCKS) if (b.name.toLowerCase().includes(low) || t(b.name).toLocaleLowerCase("tr").includes(low)) out.push(...b.chars);
  return [...new Set(out)].slice(0, 400);
}

/** U+XXXX of a glyph. */
export const codeOf = (ch: string): string => `U+${ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;

/** Insert a glyph: at the caret of the typing session, else at the end of the active text layer. */
export function insertGlyph(ed: Editor, ch: string): boolean {
  const ctx = ed.toolContext(), s = typeSession(ed), l = activeText(ed), d = ed.doc;
  if (ctx && s) { typeText(ctx, ch); return true; }
  if (!d || !l) return false;
  editText(d, l.id, (tx) => { insertText(tx, textLength(tx), ch); }, "Insert Glyph");
  return true;
}

export default function GlyphsPanel(ed: Editor): Element {
  const block = kept<string>(ed, "glyphs.block", () => "turkish");
  const recent = kept<string[]>(ed, "glyphs.recent", () => []);
  const query = signal("");
  const font = computed(() => {
    const e = ed.active();
    e?.rev(); ed.tool(); ed.toolOptions();
    const l = activeText(ed);
    return l ? l.text.paragraphs[0]?.runs[0]?.style.font ?? l.text.char.font : String(ed.options("type").font ?? "system-ui");
  });
  const chars = computed(() => (query().trim() ? searchGlyphs(query()) : BLOCKS.find((b) => b.id === block())?.chars ?? []));

  const insert = (ch: string, el?: Element | null): void => {
    if (!insertGlyph(ed, ch)) { ed.announce(t`Select a text layer or start typing to insert ${ch}`); return; }
    recent.set([ch, ...untrack(recent).filter((x) => x !== ch)].slice(0, 24));
    pop(ed, el);
    ed.announce(t`Inserted ${ch} ${codeOf(ch)}`);
  };

  const grid = (list: () => string[], cls: string, label: string): Element => {
    let box: HTMLElement | undefined;
    const el = h("div", {
      class: `m-pe-gl-grid ${cls}`, role: "group", "aria-label": label, ref: (x: HTMLElement) => { box = x; },
      onKeyDown: (e: KeyboardEvent) => gridKeys(e, box, ".m-pe-gl-cell", columnsOf(box)),
    }, () => list().map((ch, i) => untrack(() => h(Button, {
      class: "m-pe-gl-cell", size: "sm", variant: "ghost", tabindex: i ? "-1" : "0",
      "aria-label": t`Insert ${ch} ${codeOf(ch)}`, "m:tip": `${ch} · ${codeOf(ch)}`, "data-glyph": ch,
      onClick: (e: MouseEvent) => insert(ch, e.currentTarget as Element),
    }, ch)))) as HTMLElement;
    effect(() => setStyle(el, { "font-family": font() }));
    return el;
  };

  return h("div", { class: "m-pe-creative m-pe-glyphs", role: "region", "aria-label": t`Glyphs` },
    h("div", { class: "m-pe-c-toolbar" },
      h(SearchBox, { size: "sm", class: "m-pe-c-search", label: t`Search glyphs`, placeholder: t`Character, U+code or word`, value: query, setValue: (v: string) => query.set(v) }),
      h(Select<string>, {
        size: "sm", class: "m-pe-gl-block", "aria-label": t`Unicode block`,
        options: BLOCKS.map((b) => ({ value: b.id, label: t(b.name) })),
        get value() { return block(); },
        setValue: (v: string | null) => { if (v) { block.set(v); query.set(""); ed.announce(t(BLOCKS.find((b) => b.id === v)!.name)); } },
      })),
    h("p", { class: "m-pe-c-note" }, () => t`Font: ${font()}`),
    () => (recent().length ? untrack(() => [
      h(SectionLabel, { as: "span", size: "sm", class: "m-pe-c-label" }, t`Recently used`),
      grid(() => recent(), "is-recent", t`Recently used glyphs`),
    ]) : null),
    () => (chars().length ? untrack(() => grid(() => chars(), "is-main", query().trim() ? t`Search results` : t(BLOCKS.find((b) => b.id === block())?.name ?? ""))) : h(Empty, { size: "sm", title: t`No match` })));
}
