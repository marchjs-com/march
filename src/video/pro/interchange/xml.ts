// A small, safe XML reader and writer (march/video/pro/interchange/xml) for interchange files. No DTDs, no entities
// beyond the five basic ones and character references, a size limit, a depth limit and a node limit; no recursion on
// input, never throws. No DOM (runs in workers).
//
// Pseudocode:
//   VALIDATE size (reject over the limit)
//   PARSE xml (one pass, explicit stack; reject <!ENTITY, internal DTD subsets, unknown entities, too deep, too many nodes)
//   DERIVE element tree { name, attrs (null-prototype), children }
//   FORMAT xml (escaped attributes and text, indented)

export interface XmlElement {
  name: string;
  /** Attributes (a null-prototype object: keys from the file never reach Object.prototype). */
  attrs: Record<string, string>;
  children: XmlNode[];
}
export type XmlNode = XmlElement | string;

export interface XmlLimits {
  /** Largest input in characters (default 16 MB). */
  maxSize?: number | undefined;
  /** Deepest element nesting (default 64). */
  maxDepth?: number | undefined;
  /** Most elements (default 500 000). */
  maxNodes?: number | undefined;
}

export type XmlResult = { ok: true; root: XmlElement } | { ok: false; error: string };

const BASIC: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function decode(s: string): string | undefined {
  if (s.indexOf("&") < 0) return s;
  let bad = false;
  const out = s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][\w.-]*);?/g, (m, e: string) => {
    if (!m.endsWith(";")) { bad = true; return ""; }
    if (e[0] === "#") {
      const cp = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      if (!(cp > 0 && cp <= 0x10ffff) || (cp >= 0xd800 && cp <= 0xdfff)) { bad = true; return ""; }
      return String.fromCodePoint(cp);
    }
    const v = Object.prototype.hasOwnProperty.call(BASIC, e) ? BASIC[e] : undefined;
    if (v === undefined) bad = true;
    return v ?? "";
  });
  if (bad || /&(?![#\w])/.test(s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z][\w.-]*);/g, ""))) return undefined;
  return out;
}

const NAME = /^[A-Za-z_:][\w:.-]*/;
const ATTR = /\s*([A-Za-z_:][\w:.-]*)\s*=\s*("([^"<]*)"|'([^'<]*)')/y;

/** Parses XML text into an element tree, or tells why it was refused. */
export function parseXml(text: string, limits: XmlLimits = {}): XmlResult {
  const maxSize = limits.maxSize ?? 16 * 1024 * 1024, maxDepth = limits.maxDepth ?? 64, maxNodes = limits.maxNodes ?? 500000;
  if (typeof text !== "string") return { ok: false, error: "not text" };
  if (text.length > maxSize) return { ok: false, error: `file too large (${text.length} > ${maxSize})` };
  if (/<!ENTITY/i.test(text)) return { ok: false, error: "entity declarations are not allowed" };
  const stack: XmlElement[] = [];
  let root: XmlElement | undefined;
  let nodes = 0;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const n = text.length;
  const fail = (error: string): XmlResult => ({ ok: false, error: `${error} (at ${i})` });
  while (i < n) {
    const lt = text.indexOf("<", i);
    const end = lt < 0 ? n : lt;
    if (end > i) {
      const raw = text.slice(i, end);
      const top = stack[stack.length - 1];
      if (!top) { if (raw.trim()) return fail("text outside the root element"); }
      else {
        const t = decode(raw);
        if (t === undefined) return fail("unknown or malformed entity");
        top.children.push(t);
      }
    }
    if (lt < 0) break;
    i = lt;
    if (text.startsWith("<!--", i)) {
      const e = text.indexOf("-->", i + 4);
      if (e < 0) return fail("unclosed comment");
      i = e + 3;
    } else if (text.startsWith("<![CDATA[", i)) {
      const e = text.indexOf("]]>", i + 9);
      if (e < 0) return fail("unclosed CDATA");
      const top = stack[stack.length - 1];
      if (!top) return fail("CDATA outside the root element");
      top.children.push(text.slice(i + 9, e));
      i = e + 3;
    } else if (text.startsWith("<?", i)) {
      const e = text.indexOf("?>", i + 2);
      if (e < 0) return fail("unclosed processing instruction");
      i = e + 2;
    } else if (text.startsWith("<!", i)) {
      const e = text.indexOf(">", i + 2);
      if (e < 0) return fail("unclosed declaration");
      const decl = text.slice(i, e);
      if (!/^<!DOCTYPE\s+[\w:.-]+(\s+(PUBLIC|SYSTEM)\s+("[^"]*"|'[^']*')(\s+("[^"]*"|'[^']*'))?)?\s*$/i.test(decl))
        return fail("document type definitions are not allowed");
      if (root || stack.length) return fail("declaration inside the document");
      i = e + 1;
    } else if (text[i + 1] === "/") {
      const m = NAME.exec(text.slice(i + 2, i + 258));
      const top = stack.pop();
      if (!m || !top || top.name !== m[0]) return fail(`mismatched closing tag </${m?.[0] ?? ""}>`);
      const e = text.indexOf(">", i + 2 + m[0].length);
      if (e < 0 || text.slice(i + 2 + m[0].length, e).trim()) return fail("malformed closing tag");
      i = e + 1;
    } else {
      const m = NAME.exec(text.slice(i + 1, i + 257));
      if (!m) return fail("malformed tag");
      if (++nodes > maxNodes) return fail("too many elements");
      const el: XmlElement = { name: m[0], attrs: Object.create(null) as Record<string, string>, children: [] };
      let j = i + 1 + m[0].length;
      for (;;) {
        ATTR.lastIndex = j;
        const a = ATTR.exec(text);
        if (!a) break;
        if (a.index !== j) break;
        const v = decode(a[3] ?? a[4] ?? "");
        if (v === undefined) return fail("unknown or malformed entity");
        if (a[1]! in el.attrs) return fail(`duplicate attribute ${a[1]}`);
        el.attrs[a[1]!] = v;
        j = ATTR.lastIndex;
        if (!/\s/.test(text[j] ?? "") && text[j] !== "/" && text[j] !== ">") return fail("malformed attribute");
      }
      while (/\s/.test(text[j] ?? "")) j++;
      const self = text[j] === "/";
      if (self) j++;
      if (text[j] !== ">") return fail("malformed tag");
      i = j + 1;
      const top = stack[stack.length - 1];
      if (top) top.children.push(el);
      else if (root) return fail("more than one root element");
      else root = el;
      if (!self) {
        if (stack.length >= maxDepth) return fail("nesting too deep");
        stack.push(el);
      }
    }
  }
  if (stack.length) return { ok: false, error: `unclosed element <${stack[stack.length - 1]!.name}>` };
  if (!root) return { ok: false, error: "no root element" };
  return { ok: true, root };
}

/** Element children, optionally only those named `name`. */
export const elements = (el: XmlElement, name?: string): XmlElement[] =>
  el.children.filter((c): c is XmlElement => typeof c !== "string" && (name === undefined || c.name === name));

/** The first child element named `name`. */
export const child = (el: XmlElement, name: string): XmlElement | undefined =>
  el.children.find((c): c is XmlElement => typeof c !== "string" && c.name === name);

/** All text inside an element (iterative). */
export function textOf(el: XmlElement): string {
  let s = "";
  const todo: XmlNode[] = [el];
  while (todo.length) {
    const x = todo.pop()!;
    if (typeof x === "string") s += x;
    else for (let k = x.children.length - 1; k >= 0; k--) todo.push(x.children[k]!);
  }
  return s;
}

/** A new element (attributes with undefined values are left out). */
export function el(name: string, attrs: Record<string, string | number | undefined> = {}, children: XmlNode[] = []): XmlElement {
  const a = Object.create(null) as Record<string, string>;
  for (const k of Object.keys(attrs)) { const v = attrs[k]; if (v !== undefined) a[k] = String(v); }
  return { name, attrs: a, children };
}

/** Escapes text for XML (attributes and content); drops characters XML 1.0 cannot hold. */
export const escapeXml = (s: string): string =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;")
    .replace(/\r/g, "&#13;").replace(/\n/g, "&#10;").replace(/\t/g, "&#9;");

/** Writes an element tree as indented XML (iterative). */
export function stringifyXml(root: XmlElement, opts: { declaration?: boolean; doctype?: string | undefined; indent?: string } = {}): string {
  const ind = opts.indent ?? "    ";
  const out: string[] = [];
  if (opts.declaration !== false) out.push('<?xml version="1.0" encoding="UTF-8"?>\n');
  if (opts.doctype) out.push(`<!DOCTYPE ${opts.doctype}>\n`);
  type Job = { node: XmlNode; depth: number } | { close: string; depth: number; inline: boolean };
  const todo: Job[] = [{ node: root, depth: 0 }];
  while (todo.length) {
    const j = todo.pop()!;
    if ("close" in j) { out.push(j.inline ? `</${j.close}>\n` : `${ind.repeat(j.depth)}</${j.close}>\n`); continue; }
    const pad = ind.repeat(j.depth);
    if (typeof j.node === "string") { out.push(`${pad}${escapeXml(j.node).replace(/&#10;/g, "\n")}\n`); continue; }
    const e = j.node;
    const attrs = Object.keys(e.attrs).map((k) => ` ${k}="${escapeXml(e.attrs[k]!)}"`).join("");
    if (!e.children.length) { out.push(`${pad}<${e.name}${attrs}/>\n`); continue; }
    const only = e.children.length === 1 && typeof e.children[0] === "string" ? (e.children[0] as string) : undefined;
    if (only !== undefined) { out.push(`${pad}<${e.name}${attrs}>${escapeXml(only).replace(/&#10;/g, "\n")}</${e.name}>\n`); continue; }
    out.push(`${pad}<${e.name}${attrs}>\n`);
    todo.push({ close: e.name, depth: j.depth, inline: false });
    for (let k = e.children.length - 1; k >= 0; k--) todo.push({ node: e.children[k]!, depth: j.depth + 1 });
  }
  return out.join("");
}
