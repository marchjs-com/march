// The data a page is drawn from, as the UI designer edits it: every array and object literal and every string in a
// .ts / .tsx file, with exact ranges (`const LINKS = [{ label: "Neler var", href: "#p-features" }, …]`, a data file's
// `export const PLANS = [...]`, an `items={[...]}` prop). A nav link, a footer link or a pricing row drawn by a
// component has no element of its own in the file, but its text is a string literal of such an array: the designer
// finds it by its text, edits it in place, and adds, duplicates, moves or removes the array element it belongs to.
// Edits replace exact ranges, so formatting and comments stay. JSX text is masked first (an apostrophe in
// `<p>HADİ'ye katıl</p>` is not a quote).
import { parseJsx } from "./jsx.ts";

/** A literal of the file: an array, an object, a string, or another expression (a number, a call, an identifier…). */
export interface DataNode {
  kind: "array" | "object" | "string" | "other";
  start: number;
  end: number;
  /** Array: its elements; object: its property values (keys in `keys`, same order). */
  items: DataNode[];
  /** Object: the key of each item ("" for a spread or a computed key). */
  keys: string[];
  /** String: its value (escapes decoded). */
  value?: string;
  /** String: the quote it is written with. */
  quote?: string;
  parent: DataNode | null;
}
/** The file's literals. */
export interface DataDoc { source: string; roots: DataNode[]; strings: DataNode[] }

const ID = /[\w$]/;
const BEFORE_LITERAL = new Set(["(", "[", "{", ",", "=", ":", "?", "!", "&", "|", "+", "-", "*", "%", ""]);
const KW = new Set(["return", "yield", "await", "default", "case", "in", "of", "new", "throw", "typeof", "void", "export"]);

/** Reads every array / object / string literal of a .ts / .tsx source (never throws). */
export function parseData(source: string): DataDoc {
  // JSX text is not code: blank it (same length) so its apostrophes and braces do not mislead the scanner
  let src = source;
  const jd = parseJsx(source);
  if (jd.all.length) {
    const chars = source.split("");
    for (const el of jd.all) for (const c of el.children) if (c.kind === "text") for (let i = c.start; i < c.end; i++) if (chars[i] !== "\n") chars[i] = " ";
    src = chars.join("");
  }
  const n = src.length, roots: DataNode[] = [], strings: DataNode[] = [];
  let i = 0, last = "";
  const node = (kind: DataNode["kind"], start: number, parent: DataNode | null): DataNode => ({ kind, start, end: start, items: [], keys: [], parent });
  const skipWs = (): void => {
    for (;;) {
      while (i < n && /\s/.test(src[i]!)) i++;
      if (src[i] === "/" && src[i + 1] === "/") { const e = src.indexOf("\n", i); i = e < 0 ? n : e; continue; }
      if (src[i] === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? n : e + 2; continue; }
      return;
    }
  };
  const readString = (parent: DataNode | null): DataNode => {
    const q = src[i]!, s = node("string", i, parent);
    let out = "", plain = true;
    for (i++; i < n && src[i] !== q; i++) {
      const c = src[i]!;
      if (c === "\\") {
        const e = src[++i]!;
        out += e === "n" ? "\n" : e === "t" ? "\t" : e === "u" ? (() => { const h = src.slice(i + 1, i + 5); i += 4; return String.fromCharCode(parseInt(h, 16)); })() : e;
        continue;
      }
      if (q === "`" && c === "$" && src[i + 1] === "{") { plain = false; i += 2; scan("}", null); continue; }
      if (q !== "`" && c === "\n") break;
      out += c;
    }
    i++;
    s.end = Math.min(i, n);
    if (plain) { s.value = out; s.quote = q; strings.push(s); } else s.kind = "other";
    return s;
  };
  const skipRegex = (): void => {
    let cls = false;
    for (i++; i < n; i++) {
      const c = src[i];
      if (c === "\\") { i++; continue; }
      if (c === "\n") return;
      if (cls) { if (c === "]") cls = false; continue; }
      if (c === "[") cls = true; else if (c === "/") { i++; while (i < n && ID.test(src[i]!)) i++; return; }
    }
  };
  /** One element / property value: a literal, or code up to the next top-level `,` or the closing bracket. */
  const value = (parent: DataNode, close: string): DataNode => {
    skipWs();
    const c = src[i];
    if (c === "\"" || c === "'" || c === "`") {
      const s = readString(parent);
      skipWs();
      if (src[i] === "," || src[i] === close) return s;
      // a string that is the start of a longer expression ("a" + b): other code
      return other(parent, close, s.start);
    }
    if (c === "[" || c === "{") {
      const lit = c === "[" ? array(parent) : object(parent);
      skipWs();
      if (lit && (src[i] === "," || src[i] === close)) return lit;
      return other(parent, close, lit?.start ?? i);
    }
    return other(parent, close, i);
  };
  const other = (parent: DataNode, close: string, start: number): DataNode => {
    const o = node("other", start, parent);
    scan(close, ",");
    let e = i; while (e > start && /\s/.test(src[e - 1]!)) e--;
    o.end = e;
    return o;
  };
  const array = (parent: DataNode | null): DataNode => {
    const a = node("array", i, parent);
    i++;
    for (;;) {
      skipWs();
      if (i >= n) break;
      if (src[i] === "]") { i++; break; }
      if (src[i] === ",") { i++; continue; }
      a.items.push(value(a, "]"));
    }
    a.end = i;
    return a;
  };
  /** An object literal, or null when the braces hold something else (a block, an expression container). */
  const object = (parent: DataNode | null): DataNode | null => {
    // a failed try (a block, an expression container) leaves nothing behind: what it read is read again as code
    const o = node("object", i, parent), save = i, nStr = strings.length, nRoots = roots.length;
    const fail = (): null => { i = save; strings.length = nStr; roots.length = nRoots; return null; };
    i++;
    for (;;) {
      skipWs();
      if (i >= n) break;
      if (src[i] === "}") { i++; o.end = i; return o; }
      if (src[i] === ",") { i++; continue; }
      let key = "";
      if (src.startsWith("...", i)) { i += 3; o.keys.push(""); o.items.push(value(o, "}")); continue; }
      if (src[i] === "\"" || src[i] === "'") { const k = readString(null); strings.pop(); key = k.value ?? ""; }
      else if (src[i] === "[") { i++; scan("]", null); i++; skipWs(); if (src[i] !== ":" && src[i] !== "(") return fail(); }
      else { const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 200)); if (!m) return fail(); key = m[0]; i += key.length; }
      skipWs();
      if (src[i] === ":") { i++; o.keys.push(key); o.items.push(value(o, "}")); continue; }
      if ((src[i] === "," || src[i] === "}") && key) { o.keys.push(key); const sh = node("other", i, o); o.items.push(sh); continue; }   // shorthand
      if (src[i] === "(") { o.keys.push(key); o.items.push(other(o, "}", i)); continue; }                                     // method
      return fail();
    }
    return fail();
  };
  /** Code until `close` (depth 0) or `stopAt` (a `,` at depth 0); literals on the way become roots. */
  function scan(close: string | null, stopAt: string | null): void {
    let depth = 0;
    last = "";
    while (i < n) {
      const c = src[i]!;
      if (/\s/.test(c)) { i++; continue; }
      if (c === "/" && (src[i + 1] === "/" || src[i + 1] === "*")) { skipWs(); continue; }
      if (c === "\"" || c === "'" || c === "`") { readString(null); last = "a"; continue; }
      if (c === "/") { if (BEFORE_LITERAL.has(last) || KW.has(last)) { skipRegex(); last = "a"; } else { i++; last = "/"; } continue; }
      if (depth === 0 && stopAt && c === stopAt) return;
      // `links={…}`: a JSX attribute's braces hold an expression, not an object (what is inside is still read)
      const jsxAttr = c === "{" && src[i - 1] === "=" && ID.test(src[i - 2] ?? "");
      if ((c === "[" && (BEFORE_LITERAL.has(last) || KW.has(last))) || (c === "{" && !jsxAttr && (BEFORE_LITERAL.has(last) || KW.has(last)) && last !== "")) {
        const save = i;
        const lit = c === "[" ? array(null) : object(null);
        if (lit) { roots.push(lit); last = "a"; continue; }
        i = save;
      }
      if (c === "(" || c === "[" || c === "{") { depth++; i++; last = c; continue; }
      if (c === ")" || c === "]" || c === "}") {
        if (depth === 0) { if (c === close) return; i++; last = "a"; continue; }
        depth--; i++; last = c === ")" ? "a" : c; continue;
      }
      if (ID.test(c)) { const s = i; while (i < n && ID.test(src[i]!)) i++; const w = src.slice(s, i); last = KW.has(w) ? w : "a"; continue; }
      if (c === ">" && src[i - 1] === "=") { last = "=>"; i++; continue; }
      last = c; i++;
    }
  }
  try { scan(null, null); } catch { /* what was read so far */ }
  return { source, roots, strings };
}

/** The strings whose value is `text` (spaces folded, both trimmed), in source order. */
export function findStrings(doc: DataDoc, text: string): DataNode[] {
  const fold = (s: string): string => s.replace(/\s+/g, " ").trim();
  const want = fold(text);
  return want ? doc.strings.filter((s) => fold(s.value ?? "") === want) : [];
}
/** The array element a node belongs to (itself, or the nearest ancestor that is an element of an array). */
export function itemOf(x: DataNode): { array: DataNode; index: number; node: DataNode } | null {
  for (let c: DataNode | null = x; c?.parent; c = c.parent) if (c.parent.kind === "array") return { array: c.parent, index: c.parent.items.indexOf(c), node: c };
  return null;
}
/** The key of a node in its object ("label", "href"…), or "". */
export const keyOf = (x: DataNode): string => (x.parent?.kind === "object" ? x.parent.keys[x.parent.items.indexOf(x)] ?? "" : "");

const splice = (s: string, a: number, b: number, put: string): string => s.slice(0, a) + put + s.slice(b);
/** A string literal written with a quote (escaped as needed). */
export function quoteString(text: string, quote = "\""): string {
  const q = quote === "`" ? "\"" : quote;
  return q + text.replace(/\\/g, "\\\\").replace(new RegExp(q, "g"), `\\${q}`).replace(/\n/g, "\\n") + q;
}
/** Replaces a string literal's text (its quote kept). */
export function setString(source: string, s: DataNode, text: string): string {
  return splice(source, s.start, s.end, quoteString(text, s.quote));
}
/** Whether the elements of an array are written one per line. */
const multiline = (source: string, a: DataNode): boolean => a.items.length > 0 && a.items.every((x) => /\n[ \t]*$/.test(source.slice(source.lastIndexOf("\n", x.start - 1), x.start)) && !source.slice(source.lastIndexOf("\n", x.start - 1) + 1, x.start).trim());
const indentOf = (source: string, at: number): string => /^[ \t]*/.exec(source.slice(source.lastIndexOf("\n", at - 1) + 1))![0];

/** Inserts element code into an array at `index` (0…length), in the array's own style (one per line, or inline). */
export function insertItem(source: string, a: DataNode, index: number, code: string): { source: string; at: number } {
  const items = a.items;
  if (!items.length) { const at = a.start + 1; return { source: splice(source, at, a.end - 1, code), at }; }
  if (multiline(source, a)) {
    const ind = indentOf(source, items[0]!.start);
    if (index >= items.length) {
      const lastIt = items[items.length - 1]!;
      let e = lastIt.end; const trailing = source[e] === ",";
      const put = `${trailing ? "" : ","}\n${ind}${code}${trailing ? "," : ""}`;
      e = trailing ? e + 1 : e;
      return { source: splice(source, e, e, put), at: e + (trailing ? 0 : 1) + 1 + ind.length };
    }
    const at = items[index]!.start;
    return { source: splice(source, at, at, `${code},\n${ind}`), at };
  }
  // inline: right after the element before it (so a new item sits next to the one it follows, on its line)
  if (index > 0) { const e = items[Math.min(index, items.length) - 1]!.end; return { source: splice(source, e, e, `, ${code}`), at: e + 2 }; }
  const at = items[0]!.start;
  return { source: splice(source, at, at, `${code}, `), at };
}
/** Removes an array element with its comma. */
export function removeItem(source: string, a: DataNode, index: number): string {
  const x = a.items[index];
  if (!x) return source;
  const next = a.items[index + 1], prev = a.items[index - 1];
  if (next) return splice(source, x.start, next.start, "");
  if (prev) { let e = x.end; if (source[e] === ",") e++; return splice(source, prev.end, e, source[x.end] === "," ? "," : ""); }
  return splice(source, a.start + 1, a.end - 1, "");
}
/** Duplicates an element right after itself. */
export function duplicateItem(source: string, a: DataNode, index: number): { source: string; at: number } {
  const x = a.items[index]!;
  return insertItem(source, a, index + 1, source.slice(x.start, x.end));
}
/** Moves an element one place up (-1) or down (+1): the two texts swap, the separators stay. */
export function moveItem(source: string, a: DataNode, index: number, by: -1 | 1): { source: string; at: number } | null {
  const x = a.items[index], y = a.items[index + by];
  if (!x || !y) return null;
  const [f, s] = by < 0 ? [y, x] : [x, y];
  const tf = source.slice(f.start, f.end), ts = source.slice(s.start, s.end);
  const out = source.slice(0, f.start) + ts + source.slice(f.end, s.start) + tf + source.slice(s.end);
  return { source: out, at: by < 0 ? f.start : f.start + ts.length + (s.start - f.end) };
}
