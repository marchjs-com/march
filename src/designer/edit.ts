// What the UI designer does to a .tsx file, as text edits on exact ranges (jsx.ts found them): set or remove an
// attribute, change an element's text, insert, remove, move, duplicate or wrap an element, add an import. Each returns
// the new source and where the element it touched now starts, so the designer can keep it selected. Everything
// outside the touched range stays as written; new code is indented like its neighbours and written the way a person
// would write it (`<Button variant="ghost">Kaydet</Button>`, one child per line inside a multi-line parent).
import { parseJsx, nodeAtOffset, type JsxDoc, type JsxNode, type JsxAttr } from "./jsx.ts";

/** An edit's result: the new source and the start of the element it is about (null when it is gone). */
export interface EditResult { source: string; at: number | null }
/** Where an inserted or moved element goes, relative to `target`. */
export type Place = "before" | "after" | "inside" | "first";

const lineStart = (s: string, i: number): number => s.lastIndexOf("\n", i - 1) + 1;
const indentAt = (s: string, i: number): string => /^[ \t]*/.exec(s.slice(lineStart(s, i)))![0];
/** The unit of indentation the file uses (two spaces when it cannot tell). */
export function indentUnit(s: string): string {
  const m = /\n(\t+|[ ]{2,8})\S/.exec(s);
  if (!m) return "  ";
  if (m[1]![0] === "\t") return "\t";
  let best = m[1]!.length;
  for (const x of s.matchAll(/\n( +)\S/g)) { const l = x[1]!.length; if (l && l < best) best = l; }
  return " ".repeat(Math.min(best, 4));
}
/** Whether only whitespace is before `i` on its line. */
const startsLine = (s: string, i: number): boolean => !s.slice(lineStart(s, i), i).trim();
/** Re-indents a block written at `from` to `to` (its first line is placed by the caller). */
export function reindent(code: string, from: string, to: string): string {
  return code.split("\n").map((l, i) => (i === 0 ? l : l.startsWith(from) ? to + l.slice(from.length) : l.trim() ? to + l.trimStart() : l)).join("\n");
}
const splice = (s: string, from: number, to: number, put: string): string => s.slice(0, from) + put + s.slice(to);

/** An attribute's code from a value: a string `"…"`, a number / boolean / expression `{…}`, true alone → bare name. */
export function attrCode(name: string, value: string | number | boolean | { code: string }): string {
  if (value === true) return name;
  if (typeof value === "string") return /["\n\\{}]/.test(value) ? `${name}={${JSON.stringify(value)}}` : `${name}="${value}"`;
  if (typeof value === "object") return `${name}={${value.code}}`;
  return `${name}={${String(value)}}`;
}

/**
 * Sets an attribute (`value`: what `attrCode` takes), or removes it (`value` null). An existing one is replaced in
 * place; a new one goes after the last attribute (on its own line when the tag already puts each on one).
 */
export function setAttr(source: string, node: JsxNode, name: string, value: string | number | boolean | { code: string } | null): EditResult {
  if (node.kind !== "element") return { source, at: node.start };
  const old: JsxAttr | undefined = node.attrs.find((a) => a.name === name);
  if (value === null) {
    if (!old) return { source, at: node.start };
    // the attribute and the space before it
    let from = old.start;
    while (from > 0 && /[ \t]/.test(source[from - 1]!)) from--;
    if (source[from - 1] === "\n" && !source.slice(old.end, source.indexOf("\n", old.end) >>> 0).trim()) from--;
    return { source: splice(source, from, old.end, ""), at: node.start };
  }
  const code = attrCode(name, value);
  if (old) return { source: splice(source, old.start, old.end, code), at: node.start };
  const last = node.attrs[node.attrs.length - 1];
  const after = last ? last.end : node.start + 1 + node.name.length;
  // one attribute per line already: the new one too
  const multi = last && node.attrs.length > 1 && node.attrs.every((a) => startsLine(source, a.start));
  const put = multi ? `\n${indentAt(source, last!.start)}${code}` : ` ${code}`;
  return { source: splice(source, after, after, put), at: node.start };
}

/** Escapes text for JSX: plain when it can be, else an expression `{"…"}`. */
export const jsxText = (text: string): string => (/[{}<>]/.test(text) || /^\s|\s$/.test(text) ? `{${JSON.stringify(text)}}` : text);

/** Replaces an element's children with a text (a self-closing element gets a closing tag). */
export function setText(source: string, node: JsxNode, text: string): EditResult {
  if (node.kind !== "element") return { source, at: node.start };
  const body = jsxText(text);
  if (node.selfClosing) {
    // `<X a="1" />` → `<X a="1">text</X>`
    let k = node.end - 2;
    while (k > node.start && /\s/.test(source[k - 1]!)) k--;
    return { source: splice(source, k, node.end, `>${body}</${node.name}>`), at: node.start };
  }
  const inner = source.slice(node.openEnd, node.closeStart);
  // keep the layout of a multi-line body: the text on its own line
  if (inner.includes("\n")) {
    const ind = indentAt(source, node.start), unit = indentUnit(source);
    return { source: splice(source, node.openEnd, node.closeStart, `\n${ind}${unit}${body}\n${ind}`), at: node.start };
  }
  return { source: splice(source, node.openEnd, node.closeStart, body), at: node.start };
}

/** Inserts JSX code (`<Button>Kaydet</Button>`, maybe several lines) before, after or inside (last / first) `target`. */
export function insert(source: string, target: JsxNode, place: Place, code: string): EditResult {
  const unit = indentUnit(source);
  const flat = code.trim();
  if (place === "before" || place === "after") {
    const own = indentAt(source, target.start), alone = startsLine(source, target.start);
    const block = reindent(flat, "", own);
    if (place === "before") {
      const put = alone ? `${block}\n${own}` : `${block} `;
      return { source: splice(source, target.start, target.start, put), at: target.start };
    }
    // after: on the next line when the target ends its line
    const restOfLine = source.slice(target.end, (source.indexOf("\n", target.end) + 1 || source.length + 1) - 1);
    if (alone && !restOfLine.trim()) {
      const put = `\n${own}${block}`;
      return { source: splice(source, target.end, target.end, put), at: target.end + 1 + own.length };
    }
    return { source: splice(source, target.end, target.end, ` ${block}`), at: target.end + 1 };
  }
  if (target.kind !== "element" && target.kind !== "fragment") return insert(source, target, "after", code);
  const ind = indentAt(source, target.start), inner = ind + unit;
  const block = reindent(flat, "", inner);
  if (target.kind === "element" && target.selfClosing) {
    // `<Stack />` → `<Stack>\n  code\n</Stack>`
    let k = target.end - 2;
    while (k > target.start && /\s/.test(source[k - 1]!)) k--;
    const put = `>\n${inner}${block}\n${ind}</${target.name}>`;
    return { source: splice(source, k, target.end, put), at: k + 2 + inner.length };
  }
  const body = source.slice(target.openEnd, target.closeStart);
  const multi = body.includes("\n") || !body.trim();
  if (place === "first") {
    if (multi) {
      const put = `\n${inner}${block}`;
      return { source: splice(source, target.openEnd, target.openEnd, put), at: target.openEnd + 1 + inner.length };
    }
    return { source: splice(source, target.openEnd, target.openEnd, block), at: target.openEnd };
  }
  if (multi) {
    // after the last child, on its own line; the closing tag keeps its line
    let end = target.closeStart;
    while (end > target.openEnd && /[ \t]/.test(source[end - 1]!)) end--;
    if (!source.slice(target.openEnd, end).trim()) {
      return { source: splice(source, target.openEnd, target.closeStart, `\n${inner}${block}\n${ind}`), at: target.openEnd + 1 + inner.length };
    }
    const nl = source[end - 1] === "\n" ? "" : "\n";
    return { source: splice(source, end, target.closeStart, `${nl}${inner}${block}\n${ind}`), at: end + nl.length + inner.length };
  }
  return { source: splice(source, target.closeStart, target.closeStart, block), at: target.closeStart };
}

/** The range an element takes when removed: its whole lines when it has them alone. */
function removalRange(source: string, node: JsxNode): [number, number] {
  const ls = lineStart(source, node.start);
  const nl = source.indexOf("\n", node.end);
  const le = nl < 0 ? source.length : nl;
  if (!source.slice(ls, node.start).trim() && !source.slice(node.end, le).trim()) return [ls, nl < 0 ? le : le + 1];
  // inline: the element and one space next to it
  let s = node.start, e = node.end;
  if (source[e] === " ") e++; else if (source[s - 1] === " ") s--;
  return [s, e];
}

/** Removes an element (in a slot such as `actions={<Button />}`, the whole attribute goes). */
export function remove(source: string, node: JsxNode): EditResult {
  if (node.slot && node.slot !== "expr" && node.slot !== "..." && node.parent) {
    const a = node.parent.attrs.find((x) => x.name === node.slot);
    if (a && a.value.kind === "expr" && a.value.code.trim() === source.slice(node.start, node.end).trim()) return setAttr(source, node.parent, node.slot, null);
  }
  const [s, e] = removalRange(source, node);
  return { source: splice(source, s, e, ""), at: null };
}

/** The element's code, re-indented to start at column 0 of its own indentation (for copy, duplicate and move). */
export function codeOf(source: string, node: JsxNode): string {
  const own = startsLine(source, node.start) ? indentAt(source, node.start) : "";
  return reindent(source.slice(node.start, node.end), own, "");
}

/** Duplicates an element right after itself. */
export function duplicate(source: string, node: JsxNode): EditResult {
  return insert(source, node, "after", codeOf(source, node));
}

/** Whether `inner` is `outer` or inside it. */
export const within = (inner: JsxNode, outer: JsxNode): boolean => inner.start >= outer.start && inner.end <= outer.end;

/** Moves an element next to or into `target` (nothing happens when the target is inside it). */
export function move(source: string, node: JsxNode, target: JsxNode, place: Place): EditResult {
  if (within(target, node)) return { source, at: node.start };
  const code = codeOf(source, node);
  const [s, e] = removalRange(source, node);
  const cut = splice(source, s, e, "");
  // the target's place in the source without the element
  const shift = (i: number): number => (i >= e ? i - (e - s) : i);
  const doc = parseJsx(cut);
  const t = doc.all.find((x) => x.start === shift(target.start) && x.name === target.name) ?? nodeAtOffset(doc, shift(target.start));
  if (!t) return { source, at: node.start };
  return insert(cut, t, place, code);
}

/** Wraps an element in a new one (`<Stack gap="md">…</Stack>`): `open` is the opening tag's code, without `<` `>`. */
export function wrap(source: string, node: JsxNode, open: string): EditResult {
  const name = /^[\w$.:-]+/.exec(open)?.[0] ?? "div";
  const alone = startsLine(source, node.start);
  const own = alone ? indentAt(source, node.start) : "", unit = indentUnit(source);
  const body = reindent(codeOf(source, node), "", own + unit);
  const put = alone ? `<${open}>\n${own}${unit}${body}\n${own}</${name}>` : `<${open}>${source.slice(node.start, node.end)}</${name}>`;
  return { source: splice(source, node.start, node.end, put), at: node.start };
}
/** Takes an element's children up one level and drops the element itself (its attributes go with it). */
export function unwrap(source: string, node: JsxNode): EditResult {
  if (node.kind !== "element" && node.kind !== "fragment") return { source, at: node.start };
  if (node.kind === "element" && node.selfClosing) return remove(source, node);
  const own = startsLine(source, node.start) ? indentAt(source, node.start) : "", unit = indentUnit(source);
  const inner = source.slice(node.openEnd, node.closeStart).replace(/^\s*\n/, "").replace(/\n\s*$/, "");
  const body = reindent(inner.trimStart(), own + unit, own);
  return { source: splice(source, node.start, node.end, body), at: node.start };
}

/** Names the file already has (imports and top-level declarations), so a new import does not shadow one. */
export function knownNames(source: string): Set<string> {
  const out = new Set<string>();
  for (const m of source.matchAll(/import\s+(?:type\s+)?(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?(?:\*\s+as\s+([\w$]+))?\s*from/g)) {
    if (m[1]) out.add(m[1]);
    if (m[3]) out.add(m[3]);
    for (const part of (m[2] ?? "").split(",")) { const nm = /(?:[\w$]+\s+as\s+)?([\w$]+)\s*$/.exec(part.replace(/^\s*type\s+/, "").trim())?.[1]; if (nm) out.add(nm); }
  }
  for (const m of source.matchAll(/^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)/gm)) out.add(m[1]!);
  return out;
}

/** Adds `names` to the file's imports from `from` (into an existing `import { … } from "from"` or a new line after
 *  the last import). Names the file already has are skipped. Returns the new source and how many characters were
 *  added before `at` (so an offset after the imports can be moved by it). */
export function ensureImport(source: string, names: readonly string[], from: string): { source: string; added: number } {
  const known = knownNames(source);
  const missing = [...new Set(names)].filter((x) => !known.has(x));
  if (!missing.length) return { source, added: 0 };
  const re = new RegExp(`import\\s+\\{([^}]*)\\}\\s+from\\s+(["'])${from.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}\\2`);
  const m = re.exec(source);
  if (m) {
    const inner = m[1]!, open = m.index + m[0].indexOf("{") + 1;
    const trimmed = inner.replace(/\s+$/, ""), trail = inner.slice(trimmed.length);
    const sep = trimmed.trim() ? (trimmed.trimEnd().endsWith(",") ? " " : ", ") : " ";
    const put = `${trimmed}${sep}${missing.join(", ")}${trail || " "}`;
    const next = splice(source, open, open + inner.length, put);
    return { source: next, added: next.length - source.length };
  }
  // after the last import statement (or after the file's opening comments)
  let at = 0;
  for (const x of source.matchAll(/^import\b[^;]*?(?:from\s+)?["'][^"']+["'];?[ \t]*$/gm)) at = x.index! + x[0].length + 1;
  if (!at) { const c = /^(?:\s*\/\/[^\n]*\n|\s*\/\*[\s\S]*?\*\/\s*\n)*/.exec(source); at = c ? c[0].length : 0; }
  const semi = /^import[^\n]*;\s*$/m.test(source) || !/^import/m.test(source) ? ";" : "";
  const line = `import { ${missing.join(", ")} } from "${from}"${semi}\n`;
  const next = at > source.length ? source + "\n" + line : splice(source, at, at, line);
  return { source: next, added: next.length - source.length };
}

/** A fresh read of the edited source, with the element an edit returned (`at`), for chaining edits. */
export function reread(r: EditResult): { doc: JsxDoc; node: JsxNode | null } {
  const doc = parseJsx(r.source);
  return { doc, node: r.at == null ? null : doc.all.find((x) => x.start === r.at) ?? null };
}
