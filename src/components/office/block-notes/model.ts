// BlockNotes' document model: a flat list of blocks (nesting is `indent`), pure edits on it, and Markdown in / out
// through the safe content core (dom/markdown.ts parses, dom/to-markdown.ts writes a block's inline text). Nothing here
// touches the page: the component (index.ts) calls these and draws the result.
import { markdownNodes } from "../../../dom/markdown.ts";
import { toMarkdown } from "../../../dom/to-markdown.ts";
import { clamp } from "../../../core/util.ts";

/** The built-in block types (`types` adds your own names). */
export type BuiltinType = "paragraph" | "h1" | "h2" | "h3" | "bulleted" | "numbered" | "todo" | "quote" | "callout" | "toggle" | "code" | "divider" | "image";
/** A block's type: a built-in one or a name from `types`. */
export type BlockType = BuiltinType | (string & {});
/** Tone of a callout (the Alert tones). */
export type CalloutTone = "info" | "success" | "warn" | "danger" | "neutral";

/** One block of the document. `text` is inline Markdown (code blocks: the raw code). */
export interface Block {
  id: string;
  type: BlockType;
  /** Inline Markdown (`**bold**`, `[link](https://…)`); the raw code of a code block; the caption of an image. */
  text?: string | undefined;
  /** Nesting level (0 = top). A block's children are the blocks after it with a deeper indent. */
  indent?: number | undefined;
  /** to-do: done. */
  checked?: boolean | undefined;
  /** toggle: open (its children show). */
  open?: boolean | undefined;
  /** code: language name ("js", "ts", "css", "bash" …). */
  lang?: string | undefined;
  /** image: address. */
  src?: string | undefined;
  /** image: alternative text. */
  alt?: string | undefined;
  /** callout: tone (default "info"). */
  tone?: CalloutTone | undefined;
  /** callout: own icon (an emoji or short text) instead of the tone's. */
  icon?: string | undefined;
  /** Anything a custom type keeps. */
  data?: Record<string, unknown> | undefined;
}

/** Types whose text is written in place (inline Markdown). */
export const TEXT_TYPES: ReadonlySet<string> = new Set(["paragraph", "h1", "h2", "h3", "bulleted", "numbered", "todo", "quote", "callout", "toggle"]);
/** Types that continue on Enter (a new block of the same type). */
export const CONTINUES: ReadonlySet<string> = new Set(["bulleted", "numbered", "todo", "toggle"]);
/** Deepest nesting. */
export const MAX_INDENT = 6;

let seq = 0;
/** A fresh block id. */
export const newId = (): string => `b${(++seq).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** A new block of `type` (text empty unless given). */
export const makeBlock = (type: BlockType = "paragraph", extra: Partial<Block> = {}): Block => ({ text: "", ...extra, id: extra.id ?? newId(), type });

/** Ids for blocks that miss one, duplicates renamed; at least one paragraph. */
export function normalize(list: readonly Block[] | null | undefined): Block[] {
  const seen = new Set<string>();
  const out = (list ?? []).filter((b) => b && typeof b === "object").map((b) => {
    const id = b.id && !seen.has(b.id) ? b.id : newId();
    seen.add(id);
    return id === b.id ? b : { ...b, id };
  });
  return out.length ? out : [makeBlock()];
}

/** A block's nesting level, clamped to 0…MAX_INDENT. */
export const indentOf = (b: Block | undefined): number => clamp(b?.indent ?? 0, 0, MAX_INDENT);

/** [start, end) of a block and its children (the blocks after it with a deeper indent). */
export function unitOf(list: readonly Block[], i: number): [number, number] {
  const d = indentOf(list[i]);
  let j = i + 1;
  while (j < list.length && indentOf(list[j]) > d) j++;
  return [i, j];
}

/** Ids hidden by a closed toggle above them (`isOpen` reads a toggle's state). */
export function hiddenIds(list: readonly Block[], isOpen: (b: Block) => boolean = (b) => !!b.open): Set<string> {
  const out = new Set<string>();
  const stack: { d: number; closed: boolean }[] = [];
  for (const b of list) {
    const d = indentOf(b);
    while (stack.length && stack[stack.length - 1]!.d >= d) stack.pop();
    if (stack.some((s) => s.closed)) out.add(b.id);
    stack.push({ d, closed: b.type === "toggle" && !isOpen(b) });
  }
  return out;
}

/** The number of each numbered item (runs restart after another block at the same level). */
export function numbers(list: readonly Block[]): Map<string, number> {
  const out = new Map<string, number>();
  const count: number[] = [];
  for (const b of list) {
    const d = indentOf(b);
    count.length = d + 1;
    if (b.type === "numbered") { count[d] = (count[d] ?? 0) + 1; out.set(b.id, count[d]!); } else count[d] = 0;
  }
  return out;
}

// ------------------------------------------------------------------ pure edits (each returns a new list)

/** Replace fields of one block. */
export const patch = (list: readonly Block[], id: string, p: Partial<Block>): Block[] => list.map((b) => (b.id === id ? { ...b, ...p } : b));

/** Insert blocks after the block `after` (null: at the start; unknown id: at the end). */
export function insertAfter(list: readonly Block[], after: string | null, blocks: readonly Block[]): Block[] {
  const i = after == null ? -1 : list.findIndex((b) => b.id === after);
  const at = after == null ? 0 : i < 0 ? list.length : unitOf(list, i)[0] + 1;
  return [...list.slice(0, at), ...blocks, ...list.slice(at)];
}

/** Remove blocks (their children move up a level); never leaves the list empty. */
export function remove(list: readonly Block[], ids: ReadonlySet<string>): Block[] {
  const out: Block[] = [];
  let cut: number | null = null;
  for (const b of list) {
    const d = indentOf(b);
    if (cut != null && d <= cut) cut = null;
    if (ids.has(b.id)) { if (cut == null) cut = d; continue; }
    out.push(cut != null && d > cut ? { ...b, indent: Math.max(cut, d - 1) } : b);
  }
  return out.length ? out : [makeBlock()];
}

/** Copies of blocks (with their children) right after the last of them. Returns the list and the copies' ids. */
export function duplicate(list: readonly Block[], ids: ReadonlySet<string>): [Block[], string[]] {
  const idx = list.map((b, i) => (ids.has(b.id) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return [list.slice(), []];
  const [from] = unitOf(list, idx[0]!), [, to] = unitOf(list, idx[idx.length - 1]!);
  const copies = list.slice(from, to).map((b) => ({ ...b, id: newId() }));
  return [[...list.slice(0, to), ...copies, ...list.slice(to)], copies.map((b) => b.id)];
}

/** Change the indent of blocks (and their children) by `by`, within what the block above allows. */
export function indent(list: readonly Block[], ids: ReadonlySet<string>, by: 1 | -1): Block[] {
  const out = list.slice();
  let until = -1;
  for (let i = 0; i < out.length; i++) {
    // a selected child moves with its selected parent, once
    if (i < until || !ids.has(out[i]!.id)) continue;
    const [s, e] = unitOf(out, i);
    until = e;
    const d = indentOf(out[s]);
    const max = s > 0 ? indentOf(out[s - 1]) + 1 : 0;
    const next = clamp(Math.min(max, d + by), 0, MAX_INDENT);
    const delta = next - d;
    if (delta) for (let k = s; k < e; k++) out[k] = { ...out[k]!, indent: clamp(indentOf(out[k]) + delta, 0, MAX_INDENT) };
  }
  return out;
}

/** The span [start, end) the selected blocks cover (with the children of the last one). */
function spanOf(list: readonly Block[], ids: ReadonlySet<string>): [number, number] | null {
  const idx = list.map((b, i) => (ids.has(b.id) ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return null;
  return [idx[0]!, unitOf(list, idx[idx.length - 1]!)[1]];
}

/** Move the selected blocks (with children) one step up (-1) or down (1), over a whole neighbour with its children. */
export function move(list: readonly Block[], ids: ReadonlySet<string>, dir: -1 | 1): Block[] {
  const span = spanOf(list, ids);
  if (!span) return list.slice();
  const [s, e] = span;
  const d = indentOf(list[s]);
  if (dir < 0) {
    if (s === 0) return list.slice();
    // the previous block at the same level or above (skip the children of the neighbour)
    let k = s - 1;
    while (k > 0 && indentOf(list[k]) > d) k--;
    return reindent([...list.slice(0, k), ...list.slice(s, e), ...list.slice(k, s), ...list.slice(e)], k, e - s);
  }
  if (e >= list.length) return list.slice();
  const [, e2] = unitOf(list, e);
  return reindent([...list.slice(0, s), ...list.slice(e, e2), ...list.slice(s, e), ...list.slice(e2)], s + (e2 - e), e - s);
}

/** Move the selected blocks (with children) to before index `to` of the list (a drop). */
export function moveTo(list: readonly Block[], ids: ReadonlySet<string>, to: number): Block[] {
  const span = spanOf(list, ids);
  if (!span) return list.slice();
  const [s, e] = span;
  if (to >= s && to <= e) return list.slice();
  const part = list.slice(s, e), rest = [...list.slice(0, s), ...list.slice(e)];
  const at = to > e ? to - (e - s) : to;
  return reindent([...rest.slice(0, at), ...part, ...rest.slice(at)], at, part.length);
}

// a moved run of `n` blocks at `at` keeps its shape and is never deeper than the block above allows
function reindent(list: Block[], at: number, n: number): Block[] {
  const top = indentOf(list[at]);
  const max = at > 0 ? indentOf(list[at - 1]) + 1 : 0;
  const delta = Math.min(max, top) - top;
  if (delta) for (let k = at; k < at + n; k++) list[k] = { ...list[k]!, indent: Math.max(0, indentOf(list[k]) + delta) };
  return list;
}

/** Turn blocks into `type`, keeping their text (code ⇄ text converts between raw code and inline Markdown). */
export function turnInto(list: readonly Block[], ids: ReadonlySet<string>, type: BlockType, textTypes: ReadonlySet<string> = TEXT_TYPES): Block[] {
  return list.map((b) => {
    if (!ids.has(b.id) || b.type === type) return b;
    const fromCode = b.type === "code", toCode = type === "code";
    const text = fromCode && textTypes.has(type) ? plainToMd(b.text ?? "") : toCode && textTypes.has(b.type) ? mdToPlain(b.text ?? "") : b.text;
    const next: Block = { ...b, type, text };
    if (type === "todo" && next.checked == null) next.checked = false;
    if (type === "toggle" && next.open == null) next.open = true;
    return next;
  });
}

/** Merge the text of block `from` into block `into` (Backspace at a start, Delete at an end); `from` goes away. */
export function merge(list: readonly Block[], into: string, from: string): Block[] {
  const a = list.find((b) => b.id === into), b = list.find((x) => x.id === from);
  if (!a || !b || a === b) return list.slice();
  return remove(patch(list, into, { text: joinMd(a.text ?? "", b.text ?? "") }), new Set([from]));
}

/** Two inline Markdown texts as one (an escaped start of the second stays escaped only where needed). */
export const joinMd = (a: string, b: string): string => (!b ? a : !a ? b.replace(/^\\(?=[#>+\-*]|\d)/, "") : `${a}${b.replace(/^\\(?=[#>+\-*]|\d)/, "")}`);

// ------------------------------------------------------------------ inline text ⇄ Markdown

const docOf = (): Document => globalThis.document;
/** Plain text → inline Markdown (special characters escaped). */
export function plainToMd(s: string): string {
  const d = docOf(), holder = d.createElement("div"), p = d.createElement("p");
  s.split("\n").forEach((line, i) => { if (i) p.appendChild(d.createElement("br")); p.appendChild(d.createTextNode(line)); });
  holder.appendChild(p);
  return toMarkdown(holder);
}
/** Inline Markdown → plain text. */
export function mdToPlain(md: string): string {
  return markdownNodes(md, { images: false }).map((n) => n.textContent ?? "").join("\n");
}
/** The inline Markdown of an element's children (a heading, a list item, a paragraph). */
export function inlineOf(el: Element, skip?: (n: Node) => boolean): string {
  const d = docOf(), holder = d.createElement("div"), p = d.createElement("p");
  for (const c of Array.from(el.childNodes)) if (!skip?.(c)) p.appendChild(c.cloneNode(true));
  holder.appendChild(p);
  return toMarkdown(holder);
}

// ------------------------------------------------------------------ whole documents

/** Callout tones as Markdown alert names (`> [!NOTE]`). */
const ALERT: Record<CalloutTone, string> = { info: "NOTE", success: "TIP", neutral: "IMPORTANT", warn: "WARNING", danger: "CAUTION" };
const TONE_OF: Record<string, CalloutTone> = { NOTE: "info", TIP: "success", IMPORTANT: "neutral", WARNING: "warn", CAUTION: "danger" };
const LIST = new Set(["bulleted", "numbered", "todo"]);

/** Markdown of one block (`custom` writes the custom types). Numbered items need their number. */
export function blockMarkdown(b: Block, n = 1, custom?: (b: Block) => string | null | undefined): string {
  const text = b.text ?? "", pad = "  ".repeat(indentOf(b));
  const own = custom?.(b);
  if (own != null) return own;
  switch (b.type) {
    case "h1": return `# ${text}`;
    case "h2": return `## ${text}`;
    case "h3": return `### ${text}`;
    case "bulleted": return `${pad}- ${text}`;
    case "numbered": return `${pad}${n}. ${text}`;
    case "todo": return `${pad}- [${b.checked ? "x" : " "}] ${text}`;
    case "quote": return text.split("\n").map((l) => `> ${l}`).join("\n");
    case "callout": return `> [!${ALERT[b.tone ?? "info"] ?? "NOTE"}]\n${text.split("\n").map((l) => `> ${l}`).join("\n")}`;
    case "toggle": return `▸ ${text}`;
    case "code": return `\`\`\`${b.lang ?? ""}\n${text}\n\`\`\``;
    case "divider": return "---";
    case "image": return b.src ? `![${(b.alt ?? mdToPlain(text)).replace(/[[\]]/g, "")}](${b.src.replace(/[()\s]/g, encodeURIComponent)})` : "";
    default: return text;
  }
}

/** The whole document as Markdown (list items stay together, other blocks are separated by a blank line). */
export function toMarkdownDoc(list: readonly Block[], custom?: (b: Block) => string | null | undefined): string {
  const nums = numbers(list);
  let out = "";
  let prev: Block | null = null;
  for (const b of list) {
    const md = blockMarkdown(b, nums.get(b.id) ?? 1, custom);
    if (!md && b.type === "image") continue;
    if (prev) out += LIST.has(prev.type) && LIST.has(b.type) ? "\n" : "\n\n";
    out += md;
    prev = b;
  }
  return out;
}

/** Markdown → blocks. Nesting of list items comes from their indentation (two spaces a level). */
export function fromMarkdown(md: string): Block[] {
  const src = String(md ?? "").replace(/\r\n?/g, "\n");
  // the indent of every list item line, in order (the parser keeps the items but not their depth)
  const depths: number[] = [];
  let fence = false;
  for (const line of src.split("\n")) {
    if (/^```/.test(line)) fence = !fence;
    const m = !fence && /^(\s*)([-*+]|\d+[.)])\s+/.exec(line);
    if (m) depths.push(Math.min(MAX_INDENT, Math.floor(m[1]!.replace(/\t/g, "  ").length / 2)));
  }
  let li = 0;
  const out: Block[] = [];
  const add = (type: BlockType, extra: Partial<Block> = {}): void => { out.push(makeBlock(type, extra)); };
  for (const el of markdownNodes(src, { images: true, newTab: false })) {
    const tag = el.tagName.toLowerCase();
    const hx = /^h([1-6])$/.exec(tag);
    if (hx) { add(`h${Math.min(3, +hx[1]!)}`, { text: inlineOf(el) }); continue; }
    if (tag === "hr") { add("divider"); continue; }
    if (tag === "pre") {
      const lang = /language-([\w-]+)/.exec(el.querySelector("code")?.getAttribute("class") ?? "")?.[1];
      add("code", { text: el.textContent ?? "", ...(lang ? { lang } : {}) });
      continue;
    }
    if (tag === "blockquote") {
      const first = el.firstElementChild;
      const m = /^\[!(\w+)\]\s*/.exec(first?.textContent ?? "");
      const text = Array.from(el.children).map((c) => inlineOf(c)).join("\\\n");
      if (m && TONE_OF[m[1]!.toUpperCase()]) add("callout", { tone: TONE_OF[m[1]!.toUpperCase()], text: text.replace(/^\\?\[!\w+\\?\]\s*/, "") });
      else add("quote", { text });
      continue;
    }
    if (tag === "ul" || tag === "ol") {
      for (const item of Array.from(el.children)) {
        const indent = depths[li++] ?? 0;
        const box = item.querySelector("input");
        if (box) {
          const label = item.querySelector("label") ?? item;
          add("todo", { indent, checked: (box as HTMLInputElement).checked || box.hasAttribute("checked"), text: inlineOf(label, (n) => n === box).replace(/^\s+/, "") });
        } else add(tag === "ol" ? "numbered" : "bulleted", { indent, text: inlineOf(item) });
      }
      continue;
    }
    // a paragraph: an image alone, a toggle (▸), or text
    const kids = Array.from(el.childNodes).filter((n) => n.nodeType !== 3 || (n.textContent ?? "").trim());
    const img = kids.length === 1 && kids[0]!.nodeType === 1 && (kids[0] as Element).tagName.toLowerCase() === "img" ? (kids[0] as Element) : null;
    if (img) { add("image", { src: img.getAttribute("src") ?? "", alt: img.getAttribute("alt") ?? "" }); continue; }
    const text = inlineOf(el);
    if (/^▸\s/.test(text)) add("toggle", { text: text.replace(/^▸\s+/, ""), open: false });
    else add("paragraph", { text });
  }
  return normalize(out);
}
