// The UI designer's view of a .tsx file: every JSX element with where it is written (its opening tag, attributes,
// children, closing tag), found by a small scanner that knows TypeScript's strings, template literals, comments and
// regular expressions well enough to never mistake them for markup. Nothing is rebuilt from this tree: the designer
// changes the file by replacing exact ranges (edit.ts), so the rest of the file (comments, formatting, hand-written
// code) stays byte for byte. It never throws: a file it cannot read past a point gives the elements before it.

/** An attribute of an opening tag, with the range of all of it (`name="v"`) and of its value. */
export interface JsxAttr {
  /** "" for a spread (`{...rest}`). */
  name: string;
  start: number;
  end: number;
  value:
    | { kind: "string"; text: string; start: number; end: number }
    | { kind: "expr"; code: string; start: number; end: number }
    | { kind: "bool" }
    | { kind: "spread"; code: string; start: number; end: number };
}
/** A node of the tree: an element (`<Button>`), a fragment (`<>`), a text run or an expression child (`{…}`). */
export interface JsxNode {
  kind: "element" | "fragment" | "text" | "expr";
  /** The tag (`Button`, `div`, `Card.Header`); "" for a fragment, a text or an expression. */
  name: string;
  /** The whole node: from `<` to the end of the closing tag (or `/>`). */
  start: number;
  end: number;
  /** Just after the opening tag's `>` (= `end` when self-closing). */
  openEnd: number;
  /** The closing tag's `<` (= `end` when self-closing). */
  closeStart: number;
  selfClosing: boolean;
  attrs: JsxAttr[];
  /** Children as written: elements, fragments, texts (whitespace-only runs left out) and `{…}` expressions. */
  children: JsxNode[];
  /** The elements a designer shows under this one: element children, the JSX inside child expressions
   *  (`{items.map((x) => <Card />)}`) and inside attribute values (`actions={<Button />}`, `slot` set). */
  items: JsxNode[];
  /** Where it sits: an attribute's name when it is the value of one (`actions`), "expr" when inside a child
   *  expression, "" when it is a direct child or a root. */
  slot: string;
  parent: JsxNode | null;
  /** 1-based line and column of `start` (what the compiler's source marks say: `file:line:col`). */
  line: number;
  col: number;
  /** For a text: its text (trimmed); an expression: its code without the braces; a comment-only expression: "". */
  text: string;
  /** An expression child that holds only a comment (`{/* … *\/}`). */
  comment?: boolean;
}
/** The file read by the scanner: the top-level JSX trees (with the name of the function or constant they are in) and
 *  every element in source order. */
export interface JsxDoc {
  source: string;
  roots: JsxNode[];
  /** Every element and fragment, in source order. */
  all: JsxNode[];
  /** The declaration each root is written in (`App`, `MockApp`…), by root. */
  owners: Map<JsxNode, string>;
  /** The default export's name when there is one. */
  main: string | null;
  /** Where the scanner gave up, if it did. */
  error: { at: number; message: string } | null;
}

const ID_START = /[A-Za-z_$]/;
const ID = /[\w$]/;
// a `<` after one of these starts JSX (an expression is expected there); after an identifier, a number or `)` it is a
// comparison or a type's arguments
const EXPR_BEFORE = new Set(["(", "[", "{", ",", ";", "=", ":", "?", "!", "&", "|", "+", "-", "*", "%", "~", "^", ">", ""]);
const KEYWORDS_BEFORE = new Set(["return", "yield", "await", "default", "case", "else", "do", "typeof", "void", "in", "of", "new", "throw"]);
const REGEX_BEFORE = new Set(["(", "[", "{", ",", ";", "=", ":", "?", "!", "&", "|", "+", "-", "*", "%", "~", "^", "<", ">", ""]);

class Fail extends Error { at: number; constructor(at: number, message: string) { super(message); this.at = at; } }

/** Reads a .tsx (or .jsx / .ts) source: never throws, see `error`. */
export function parseJsx(source: string): JsxDoc {
  const src = source;
  const n = src.length;
  const roots: JsxNode[] = [], all: JsxNode[] = [];
  const lines: number[] = [0];
  for (let i = src.indexOf("\n"); i >= 0; i = src.indexOf("\n", i + 1)) lines.push(i + 1);
  const lineCol = (at: number): [number, number] => {
    let lo = 0, hi = lines.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lines[m]! <= at) lo = m; else hi = m - 1; }
    return [lo + 1, at - lines[lo]! + 1];
  };

  // the last significant token before a position, for "does an expression start here?"
  let lastTok = "";

  const skipWs = (i: number): number => {
    for (;;) {
      while (i < n && /\s/.test(src[i]!)) i++;
      if (src[i] === "/" && src[i + 1] === "/") { const e = src.indexOf("\n", i); i = e < 0 ? n : e; continue; }
      if (src[i] === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); if (e < 0) throw new Fail(i, "unclosed comment"); i = e + 2; continue; }
      return i;
    }
  };
  const skipString = (i: number): number => {
    const q = src[i]!;
    for (i++; i < n; i++) {
      const c = src[i];
      if (c === "\\") { i++; continue; }
      if (c === q) return i + 1;
      if (c === "\n" && q !== "`") throw new Fail(i, "unclosed string");
    }
    throw new Fail(i, "unclosed string");
  };
  const skipRegex = (i: number): number => {
    let cls = false;
    for (i++; i < n; i++) {
      const c = src[i];
      if (c === "\\") { i++; continue; }
      if (c === "\n") throw new Fail(i, "unclosed regular expression");
      if (cls) { if (c === "]") cls = false; continue; }
      if (c === "[") cls = true;
      else if (c === "/") { i++; while (i < n && ID.test(src[i]!)) i++; return i; }
    }
    throw new Fail(i, "unclosed regular expression");
  };

  /**
   * Scans code (not JSX) from `i` until `stop` (a closing bracket at depth 0) or the end; JSX found on the way is parsed
   * and handed to `found`. Returns the position of `stop` (or n).
   */
  const scanCode = (i: number, stop: string | null, found: (node: JsxNode) => void): number => {
    let depth = 0;
    lastTok = "";
    while (i < n) {
      const c = src[i]!;
      if (/\s/.test(c)) { i++; continue; }
      if (c === "/" && src[i + 1] === "/") { const e = src.indexOf("\n", i); i = e < 0 ? n : e; continue; }
      if (c === "/" && src[i + 1] === "*") { const e = src.indexOf("*/", i + 2); if (e < 0) throw new Fail(i, "unclosed comment"); i = e + 2; continue; }
      if (c === "\"" || c === "'") { i = skipString(i); lastTok = "a"; continue; }
      if (c === "`") { i = skipTemplate(i, found); lastTok = "a"; continue; }
      if (c === "/") {
        if (REGEX_BEFORE.has(lastTok) || KEYWORDS_BEFORE.has(lastTok)) { i = skipRegex(i); lastTok = "a"; continue; }
        i++; lastTok = "/"; continue;
      }
      if (c === "<" && (EXPR_BEFORE.has(lastTok) || KEYWORDS_BEFORE.has(lastTok)) && (src[i + 1] === ">" || ID_START.test(src[i + 1] ?? ""))) {
        const node = tryElement(i);
        if (node) { found(node); i = node.end; lastTok = "a"; continue; }
      }
      if (c === "(" || c === "[" || c === "{") { depth++; i++; lastTok = c; continue; }
      if (c === ")" || c === "]" || c === "}") {
        if (depth === 0 && stop === c) return i;
        depth--; i++; lastTok = c === ")" ? "a" : c; continue;
      }
      if (ID.test(c)) {
        const s = i;
        while (i < n && ID.test(src[i]!)) i++;
        const w = src.slice(s, i);
        lastTok = KEYWORDS_BEFORE.has(w) ? w : "a";
        continue;
      }
      // `=>` ends with ">": an expression comes next
      lastTok = c; i++;
    }
    if (stop) throw new Fail(i, `missing "${stop}"`);
    return i;
  };
  const skipTemplate = (i: number, found: (node: JsxNode) => void): number => {
    for (i++; i < n; i++) {
      const c = src[i];
      if (c === "\\") { i++; continue; }
      if (c === "`") return i + 1;
      if (c === "$" && src[i + 1] === "{") { const save = lastTok; i = scanCode(i + 2, "}", found); lastTok = save; }
    }
    throw new Fail(i, "unclosed template literal");
  };

  /** A JSX element at `i`, or null when it is not one (a generic arrow function `<T,>(x) =>`…). */
  const tryElement = (i: number): JsxNode | null => {
    const save = lastTok;
    try { return element(i, null, ""); } catch (e) {
      if (e instanceof Fail && looksGeneric(i)) { lastTok = save; return null; }
      throw e;
    }
  };
  const looksGeneric = (i: number): boolean => /^<[A-Za-z_$][\w$]*\s*(,|extends\b)/.test(src.slice(i, i + 80));

  const readName = (i: number): [string, number] => {
    const m = /^[A-Za-z_$][\w$]*(?:[.:-][\w$-]+)*/.exec(src.slice(i, i + 200));
    if (!m) throw new Fail(i, "a tag name was expected");
    return [m[0], i + m[0].length];
  };

  const make = (kind: JsxNode["kind"], name: string, start: number, parent: JsxNode | null, slot: string): JsxNode => {
    const [line, col] = lineCol(start);
    return { kind, name, start, end: start, openEnd: start, closeStart: start, selfClosing: false, attrs: [], children: [], items: [], slot, parent, line, col, text: "" };
  };

  /** An element or fragment whose `<` is at `i`. */
  const element = (i: number, parent: JsxNode | null, slot: string): JsxNode => {
    if (src[i + 1] === ">") {
      const node = make("fragment", "", i, parent, slot);
      all.push(node);
      node.openEnd = i + 2;
      const close = children(node, i + 2);
      if (!src.startsWith("</>", close)) throw new Fail(close, "a fragment closes with </>");
      node.closeStart = close; node.end = close + 3;
      return node;
    }
    const [name, afterName] = readName(i + 1);
    const node = make("element", name, i, parent, slot);
    all.push(node);
    let j = afterName;
    // type arguments of a generic component (`<List<User> items={…}>`)
    if (src[j] === "<") { let d = 0; for (; j < n; j++) { if (src[j] === "<") d++; else if (src[j] === ">" && --d === 0) { j++; break; } } }
    for (;;) {
      j = skipWs(j);
      const c = src[j];
      if (c === "/" && src[j + 1] === ">") { node.selfClosing = true; node.openEnd = node.closeStart = node.end = j + 2; return node; }
      if (c === ">") { j++; break; }
      if (c === "{") {
        // a spread: {...rest}
        const s = j;
        const e = scanCode(j + 1, "}", (x) => attach(node, x, "..."));
        const code = src.slice(s + 1, e).trim();
        if (!code.startsWith("...")) throw new Fail(s, "an attribute was expected");
        node.attrs.push({ name: "", start: s, end: e + 1, value: { kind: "spread", code: code.slice(3).trim(), start: s + 1, end: e } });
        j = e + 1; continue;
      }
      if (c === undefined) throw new Fail(j, "unclosed tag");
      const [an, ae] = readName(j);
      let k = skipWs(ae);
      if (src[k] !== "=") { node.attrs.push({ name: an, start: j, end: ae, value: { kind: "bool" } }); j = ae; continue; }
      k = skipWs(k + 1);
      if (src[k] === "\"" || src[k] === "'") {
        const e = skipString(k);
        node.attrs.push({ name: an, start: j, end: e, value: { kind: "string", text: src.slice(k + 1, e - 1), start: k, end: e } });
        j = e; continue;
      }
      if (src[k] === "{") {
        const e = scanCode(k + 1, "}", (x) => attach(node, x, an));
        node.attrs.push({ name: an, start: j, end: e + 1, value: { kind: "expr", code: src.slice(k + 1, e).trim(), start: k, end: e + 1 } });
        j = e + 1; continue;
      }
      if (src[k] === "<") {
        const x = element(k, node, an);
        node.items.push(x);
        node.attrs.push({ name: an, start: j, end: x.end, value: { kind: "expr", code: src.slice(k, x.end), start: k, end: x.end } });
        j = x.end; continue;
      }
      throw new Fail(k, `a value was expected for ${an}`);
    }
    node.openEnd = j;
    const close = children(node, j);
    // the closing tag
    let k = skipWs(close + 2);
    if (src[k] !== ">") {
      const [cn, ce] = readName(k);
      if (cn !== name) throw new Fail(k, `<${name}> closes with </${cn}>`);
      k = skipWs(ce);
    }
    if (src[k] !== ">") throw new Fail(k, "a closing tag ends with >");
    node.closeStart = close; node.end = k + 1;
    return node;
  };
  /** JSX found inside an attribute's or a child expression's code. */
  const attach = (owner: JsxNode, x: JsxNode, slot: string): void => {
    x.parent = owner; x.slot = slot;
    owner.items.push(x);
  };

  /** The children from `i` up to the closing tag's `</`; returns where it is. */
  const children = (node: JsxNode, i: number): number => {
    let t = i;
    const flushText = (end: number): void => {
      const raw = src.slice(t, end);
      if (raw.trim()) {
        const s = t + raw.search(/\S/), e = t + raw.trimEnd().length;
        const x = make("text", "", s, node, "");
        x.end = x.openEnd = x.closeStart = e;
        x.text = raw.replace(/\s+/g, " ").trim();
        node.children.push(x);
      }
    };
    while (i < n) {
      const c = src[i];
      if (c === "<") {
        flushText(i);
        if (src[i + 1] === "/") return i;
        const x = element(i, node, "");
        node.children.push(x); node.items.push(x);
        i = t = x.end; continue;
      }
      if (c === "{") {
        flushText(i);
        const x = make("expr", "", i, node, "");
        const e = scanCode(i + 1, "}", (y) => attach(node, y, "expr"));
        x.end = x.openEnd = x.closeStart = e + 1;
        const code = src.slice(i + 1, e).trim();
        x.text = code;
        if (/^(\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*$/.test(code)) { x.comment = true; x.text = ""; }
        node.children.push(x);
        i = t = e + 1; continue;
      }
      i++;
    }
    throw new Fail(i, node.kind === "fragment" ? "unclosed <>" : `unclosed <${node.name}>`);
  };

  let error: JsxDoc["error"] = null;
  try {
    scanCode(0, null, (x) => roots.push(x));
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    error = { at: e.at, message: e.message };
  }
  // the declaration each root is in: the last top-level `function Name` / `const Name =` before it
  const owners = new Map<JsxNode, string>();
  const decl = /^(?:export\s+(?:default\s+)?)?(?:async\s+)?(?:function\*?\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*))/gm;
  const decls: { at: number; name: string }[] = [];
  for (let m = decl.exec(src); m; m = decl.exec(src)) decls.push({ at: m.index, name: (m[1] ?? m[2])! });
  for (const r of roots) {
    let name = "";
    for (const d of decls) { if (d.at < r.start) name = d.name; else break; }
    owners.set(r, name);
  }
  const main = /export\s+default\s+(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)/.exec(src)?.[1]
    ?? /export\s+default\s+([A-Za-z_$][\w$]*)\s*;?\s*$/m.exec(src)?.[1] ?? null;
  all.sort((a, b) => a.start - b.start);
  return { source: src, roots, all, owners, main, error };
}

/** The element written at a source mark's line and column (`data-m-src="App.tsx:12:5"`), or null. */
export function nodeAt(doc: JsxDoc, line: number, col: number): JsxNode | null {
  for (const x of doc.all) if (x.line === line && x.col === col) return x;
  return null;
}
/** The innermost element whose range holds `offset` (a caret in the code editor), or null. */
export function nodeAtOffset(doc: JsxDoc, offset: number): JsxNode | null {
  let best: JsxNode | null = null;
  for (const x of doc.all) {
    if (x.start > offset) break;
    if (offset < x.end && (!best || x.start >= best.start)) best = x;
  }
  return best;
}
/** Reads a source mark: `"src/main.tsx:12:5"` → { file, line, col } (col 0 when the mark has no column). */
export function readMark(mark: string): { file: string; line: number; col: number } | null {
  const m = /^(.*?):(\d+)(?::(\d+))?$/.exec(mark);
  return m ? { file: m[1]!, line: Number(m[2]), col: m[3] ? Number(m[3]) : 0 } : null;
}

/** A node's path from its root: the root's index, then the index in each parent's `items`. Stays the same while
 *  the file changes around it (a hand edit elsewhere), so a selection survives a re-read. */
export function pathOf(doc: JsxDoc, node: JsxNode): number[] {
  const path: number[] = [];
  for (let x: JsxNode | null = node; x; x = x.parent) {
    path.unshift(x.parent ? x.parent.items.indexOf(x) : doc.roots.indexOf(x));
  }
  return path;
}
/** The node at a path, or null. */
export function atPath(doc: JsxDoc, path: readonly number[]): JsxNode | null {
  let x: JsxNode | undefined = doc.roots[path[0] ?? -1];
  for (let i = 1; x && i < path.length; i++) x = x.items[path[i]!];
  return x ?? null;
}
/** An attribute by name. */
export const attrOf = (node: JsxNode, name: string): JsxAttr | undefined => node.attrs.find((a) => a.name === name);
/** The attribute's value as a plain value when it is a literal (`"x"`, `{12}`, `{true}`, bare), else undefined. */
export function literalOf(a: JsxAttr | undefined): string | number | boolean | undefined {
  if (!a) return undefined;
  const v = a.value;
  if (v.kind === "bool") return true;
  if (v.kind === "string") return v.text;
  if (v.kind === "expr") {
    const c = v.code;
    if (c === "true" || c === "false") return c === "true";
    if (/^-?\d+(\.\d+)?$/.test(c)) return Number(c);
    if (/^"(?:[^"\\]|\\.)*"$/.test(c)) { try { return JSON.parse(c) as string; } catch { return undefined; } }
  }
  return undefined;
}
/** Only text (and comments) inside: the element's text can be edited in place. */
export const isTextOnly = (node: JsxNode): boolean => node.kind === "element" && node.children.every((c) => c.kind === "text" || (c.kind === "expr" && (c.comment || /^"(?:[^"\\]|\\.)*"$/.test(c.text))));
/** The visible text of a text-only element. */
export const textOf = (node: JsxNode): string => node.children.map((c) => (c.kind === "text" ? c.text : c.comment ? "" : (() => { try { return JSON.parse(c.text) as string; } catch { return ""; } })())).join(" ").trim();
