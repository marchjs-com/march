// The CSS model of the .css editor (march/editors/css): a lossless parse of a stylesheet into rules, at-rules,
// declarations, comments and kept-as-is pieces, and a formatter that writes it back clean (two spaces, one declaration
// per line, a blank line between top-level blocks) without dropping anything it did not understand. Pure functions:
// the visual editor, its tests and any tool can use them.
//
//   const sheet = parseCss(text)              // { nodes, problems }
//   const rule = findRule(sheet.nodes, ".card")
//   setDecl(rule, "padding", "var(--m-space-3)")
//   formatCss(sheet.nodes)                     // the file's new text

/** A declaration: `prop: value` (`!important` kept apart). */
export interface CssDecl { t: "decl"; prop: string; value: string; imp?: boolean }
/** A style rule: its selector and body. */
export interface CssRule { t: "rule"; sel: string; body: CssNode[] }
/** An at-rule: `@media (…) { … }`, `@keyframes x { … }`, `@layer a;`, `@import "x";` (body null: no block). */
export interface CssAt { t: "at"; name: string; prelude: string; body: CssNode[] | null }
export interface CssComment { t: "comment"; text: string }
/** Text that is none of the above (kept exactly). */
export interface CssRaw { t: "raw"; text: string }
export type CssNode = CssDecl | CssRule | CssAt | CssComment | CssRaw;
/** A structural problem of the text (unclosed block, stray brace): the editor shows the text view then. */
export interface CssProblem { at: number; message: string }

/** Index of the next top-level `{`, `;` or `}` from `i` (strings, comments, parentheses skipped). */
function scan(s: string, i: number): number {
  let depth = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i++; continue; }
    if (c === '"' || c === "'") { for (i++; i < s.length && s[i] !== c; i++) if (s[i] === "\\") i++; continue; }
    if (c === "/" && s[i + 1] === "*") { const e = s.indexOf("*/", i + 2); if (e < 0) return s.length; i = e + 1; continue; }
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth = Math.max(0, depth - 1);
    else if (!depth && (c === "{" || c === ";" || c === "}")) return i;
  }
  return i;
}
const clean = (s: string): string => s.replace(/\s+/g, " ").trim();

/** Parses a stylesheet; nothing is lost (unknown text stays as raw nodes). */
export function parseCss(text: string): { nodes: CssNode[]; problems: CssProblem[] } {
  const problems: CssProblem[] = [];
  let i = 0;
  const block = (closing: boolean): CssNode[] => {
    const out: CssNode[] = [];
    while (i < text.length) {
      while (i < text.length && /\s/.test(text[i]!)) i++;
      if (i >= text.length) break;
      if (text.startsWith("/*", i)) {
        const e = text.indexOf("*/", i + 2);
        if (e < 0) { problems.push({ at: i, message: "Yorum kapanmamış: */ eksik." }); out.push({ t: "comment", text: text.slice(i + 2) }); i = text.length; break; }
        out.push({ t: "comment", text: text.slice(i + 2, e) }); i = e + 2; continue;
      }
      if (text[i] === "}") { if (closing) { i++; return out; } problems.push({ at: i, message: "Fazladan kapanan süslü parantez: }" }); out.push({ t: "raw", text: "}" }); i++; continue; }
      const start = i, end = scan(text, i), head = text.slice(start, end);
      const stop = text[end];
      if (stop === "{") {
        i = end + 1;
        const h = clean(head);
        const at = /^@([\w-]+)\s*([\s\S]*)$/.exec(h);
        const body = block(true);
        if (at) out.push({ t: "at", name: at[1]!, prelude: at[2]!.trim(), body });
        else out.push({ t: "rule", sel: h.replace(/\s*,\s*/g, ", "), body });
        continue;
      }
      // a declaration or a block-less at-rule, ended by ";" or by the block's "}" (or the end)
      i = stop === ";" ? end + 1 : end;
      const h = head.trim();
      if (!h) continue;
      const at = /^@([\w-]+)\s*([\s\S]*)$/.exec(h);
      if (at) { out.push({ t: "at", name: at[1]!, prelude: clean(at[2]!), body: null }); continue; }
      const m = /^(--[\w-]+|[-\w]+)\s*:\s*([\s\S]*)$/.exec(h);
      if (m) {
        let value = m[2]!.trim(), imp = false;
        const im = /\s*!\s*important\s*$/i.exec(value);
        if (im) { imp = true; value = value.slice(0, im.index).trim(); }
        out.push({ t: "decl", prop: m[1]!.startsWith("--") ? m[1]! : m[1]!.toLowerCase(), value: m[1]!.startsWith("--") ? value : clean(value), ...(imp ? { imp: true } : {}) });
      } else out.push({ t: "raw", text: stop === ";" ? `${h};` : h });
    }
    if (closing) problems.push({ at: i, message: "Bir blok kapanmamış: } eksik." });
    return out;
  };
  const nodes = block(false);
  return { nodes, problems };
}

/** Writes the nodes as clean CSS (the same nodes always give the same text). */
export function formatCss(nodes: readonly CssNode[], indent = "  "): string {
  const write = (list: readonly CssNode[], pad: string, top: boolean): string => {
    const parts: string[] = [];
    let prevBlock = false;
    for (const n of list) {
      const isBlock = (n.t === "rule" || n.t === "at") && (n.t === "rule" || n.body !== null);
      // a blank line between top-level blocks (a comment sticks to the block after it)
      if (top && parts.length && (isBlock || n.t === "comment") && (prevBlock || n.t === "comment")) parts.push("");
      if (n.t === "decl") parts.push(`${pad}${n.prop}: ${n.value}${n.imp ? " !important" : ""};`);
      else if (n.t === "comment") parts.push(`${pad}/*${n.text}*/`);
      else if (n.t === "raw") parts.push(`${pad}${n.text}`);
      else if (n.t === "rule") parts.push(blockText(`${pad}${n.sel.replace(/\s*,\s*/g, ",\n" + pad)}`, n.body, pad));
      else parts.push(n.body === null ? `${pad}@${n.name}${n.prelude ? " " + n.prelude : ""};` : blockText(`${pad}@${n.name}${n.prelude ? " " + n.prelude : ""}`, n.body, pad));
      prevBlock = isBlock;
    }
    return parts.join("\n");
  };
  const blockText = (head: string, body: readonly CssNode[], pad: string): string => body.length ? `${head} {\n${write(body, pad + indent, false)}\n${pad}}` : `${head} {}`;
  const out = write(nodes, "", true);
  return out ? out + "\n" : "";
}

// ------------------------------------------------------------------------------------------------- outline and edits
/** A block of the sheet for the rule list: where it is, how it reads, how deep. */
export interface CssBlock { path: number[]; node: CssRule | CssAt; label: string; kind: "rule" | "media" | "container" | "supports" | "layer" | "keyframes" | "font-face" | "at"; depth: number }
const kindOf = (n: CssRule | CssAt): CssBlock["kind"] => {
  if (n.t === "rule") return "rule";
  const k = n.name.toLowerCase();
  return k === "media" || k === "container" || k === "supports" || k === "layer" || k === "font-face" ? k : /keyframes$/.test(k) ? "keyframes" : "at";
};
/** Every block (rules and at-rules with a body), in file order, nested ones under their parent. */
export function outline(nodes: readonly CssNode[]): CssBlock[] {
  const out: CssBlock[] = [];
  const walk = (list: readonly CssNode[], path: number[], depth: number): void => {
    list.forEach((n, i) => {
      if (n.t !== "rule" && !(n.t === "at" && n.body)) return;
      const p = [...path, i];
      out.push({ path: p, node: n, label: n.t === "rule" ? n.sel : `@${n.name} ${n.prelude}`.trim(), kind: kindOf(n), depth });
      // keyframe steps are edited inside their @keyframes, not listed
      if (n.body && !(n.t === "at" && /keyframes$/i.test(n.name))) walk(n.body, p, depth + 1);
    });
  };
  walk(nodes, [], 0);
  return out;
}
/** The node at a path. */
export const nodeAt = (nodes: readonly CssNode[], path: readonly number[]): CssNode | undefined =>
  path.reduce<CssNode | undefined>((n, i, k) => (k === 0 ? nodes[i] : n && "body" in n && n.body ? n.body[i] : undefined), undefined);
/** A copy of the nodes with the node at `path` replaced by `fn(node)` (null removes it). */
export function updateAt(nodes: readonly CssNode[], path: readonly number[], fn: (n: CssNode) => CssNode | null): CssNode[] {
  const [i, ...rest] = path;
  return nodes.flatMap((n, k): CssNode[] => {
    if (k !== i) return [n];
    if (!rest.length) { const r = fn(n); return r ? [r] : []; }
    return "body" in n && n.body ? [{ ...n, body: updateAt(n.body, rest, fn) } as CssNode] : [n];
  });
}
/** The first rule with this selector (top level or nested). */
export function findRule(nodes: readonly CssNode[], sel: string): CssRule | undefined {
  return outline(nodes).find((b) => b.node.t === "rule" && b.node.sel === sel)?.node as CssRule | undefined;
}
/** Declarations of a block. */
export const declsOf = (n: { body: CssNode[] | null }): CssDecl[] => (n.body ?? []).filter((x): x is CssDecl => x.t === "decl");
/** The last declaration of a property in a block (the one that wins). */
export const getDecl = (n: { body: CssNode[] | null }, prop: string): CssDecl | undefined => { let f: CssDecl | undefined; for (const d of declsOf(n)) if (d.prop === prop) f = d; return f; };
/** Sets (or, with an empty value, removes) a property in a block, in place of its last declaration, else at the end. */
export function setDecl<T extends { body: CssNode[] | null }>(n: T, prop: string, value: string): T {
  const body = [...(n.body ?? [])];
  let last = -1;
  body.forEach((x, i) => { if (x.t === "decl" && x.prop === prop) last = i; });
  const v = value.trim();
  if (!v) return { ...n, body: body.filter((x) => !(x.t === "decl" && x.prop === prop)) };
  const d: CssDecl = { t: "decl", prop, value: v, ...(last >= 0 && (body[last] as CssDecl).imp ? { imp: true } : {}) };
  if (last >= 0) body[last] = d; else {
    // after the last declaration (before nested rules), so the block reads properties first
    let at = body.length;
    while (at > 0 && body[at - 1]!.t !== "decl" && body[at - 1]!.t !== "comment") at--;
    body.splice(at, 0, d);
  }
  return { ...n, body };
}

// ------------------------------------------------------------------------------------------------- values
/** Splits a value at top-level separators (not inside parentheses or quotes). */
export function splitTop(v: string, sep: " " | "," = " "): string[] {
  const out: string[] = [];
  let depth = 0, cur = "", q = "";
  for (const c of v) {
    if (q) { cur += c; if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (!depth && (sep === " " ? /\s/.test(c) : c === ",")) { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
/** "1px 2px" → [top, right, bottom, left]. */
export function sides(v: string): [string, string, string, string] {
  const p = splitTop(v);
  return [p[0] ?? "", p[1] ?? p[0] ?? "", p[2] ?? p[0] ?? "", p[3] ?? p[1] ?? p[0] ?? ""];
}
/** [top, right, bottom, left] → the shortest shorthand. */
export function sidesText([t, r, b, l]: readonly string[]): string {
  const o = (x: string | undefined): string => x || "0";
  if (t === b && r === l) return t === r ? o(t) : `${o(t)} ${o(r)}`;
  return r === l ? `${o(t)} ${o(r)} ${o(b)}` : `${o(t)} ${o(r)} ${o(b)} ${o(l)}`;
}
/** A shadow layer. */
export interface ShadowLayer { inset: boolean; x: string; y: string; blur: string; spread: string; color: string }
/** box-shadow → layers (a value it cannot read gives []). */
export function parseShadows(v: string): ShadowLayer[] {
  if (!v || v === "none") return [];
  return splitTop(v, ",").map((s) => {
    const p = splitTop(s), inset = p.includes("inset"), rest = p.filter((x) => x !== "inset");
    const lens = rest.filter((x) => /^-?[\d.]/.test(x)), color = rest.find((x) => !/^-?[\d.]/.test(x)) ?? "currentColor";
    return { inset, x: lens[0] ?? "0", y: lens[1] ?? "0", blur: lens[2] ?? "0", spread: lens[3] ?? "0", color };
  });
}
export const shadowsText = (l: readonly ShadowLayer[]): string => l.length ? l.map((s) => [s.inset ? "inset" : "", s.x, s.y, s.blur, s.spread, s.color].filter(Boolean).join(" ")).join(", ") : "none";
/** A transition. */
export interface Transition { prop: string; dur: string; ease: string; delay: string }
export function parseTransitions(v: string): Transition[] {
  if (!v || v === "none") return [];
  return splitTop(v, ",").map((s) => {
    const p = splitTop(s), times = p.filter((x) => /^[\d.]+m?s$/.test(x));
    const ease = p.find((x) => /^(ease|linear|step|cubic-bezier|var\()/.test(x)) ?? "";
    const prop = p.find((x) => !times.includes(x) && x !== ease) ?? "all";
    return { prop, dur: times[0] ?? "200ms", ease, delay: times[1] ?? "" };
  });
}
export const transitionsText = (l: readonly Transition[]): string => l.map((x) => [x.prop, x.dur, x.ease, x.delay].filter(Boolean).join(" ")).join(", ");

// ------------------------------------------------------------------------------------------------- checks
/** The properties the editor knows (autocomplete and "unknown property" checks). */
export const CSS_PROPS = [
  "display", "position", "inset", "top", "right", "bottom", "left", "z-index", "float", "clear", "overflow", "overflow-x", "overflow-y", "visibility", "isolation", "contain", "container-type", "container-name",
  "flex", "flex-direction", "flex-wrap", "flex-flow", "flex-grow", "flex-shrink", "flex-basis", "order", "justify-content", "justify-items", "justify-self", "align-content", "align-items", "align-self", "place-content", "place-items", "place-self", "gap", "row-gap", "column-gap",
  "grid", "grid-template", "grid-template-columns", "grid-template-rows", "grid-template-areas", "grid-auto-flow", "grid-auto-columns", "grid-auto-rows", "grid-column", "grid-row", "grid-area",
  "width", "height", "min-width", "min-height", "max-width", "max-height", "inline-size", "block-size", "min-inline-size", "min-block-size", "max-inline-size", "max-block-size", "aspect-ratio", "box-sizing",
  "margin", "margin-top", "margin-right", "margin-bottom", "margin-left", "margin-inline", "margin-block", "margin-inline-start", "margin-inline-end", "margin-block-start", "margin-block-end",
  "padding", "padding-top", "padding-right", "padding-bottom", "padding-left", "padding-inline", "padding-block", "padding-inline-start", "padding-inline-end", "padding-block-start", "padding-block-end",
  "border", "border-width", "border-style", "border-color", "border-top", "border-right", "border-bottom", "border-left", "border-inline", "border-block", "border-inline-start", "border-inline-end", "border-block-start", "border-block-end", "border-radius", "outline", "outline-offset",
  "color", "background", "background-color", "background-image", "background-size", "background-position", "background-repeat", "background-clip", "background-attachment", "opacity", "mix-blend-mode", "box-shadow", "filter", "backdrop-filter", "clip-path", "mask",
  "font", "font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "line-height", "letter-spacing", "word-spacing", "text-align", "text-transform", "text-decoration", "text-shadow", "text-overflow", "white-space", "word-break", "overflow-wrap", "hyphens", "text-wrap", "vertical-align", "list-style",
  "transform", "transform-origin", "translate", "rotate", "scale", "perspective", "transition", "transition-property", "transition-duration", "transition-timing-function", "transition-delay", "animation", "animation-name", "animation-duration", "animation-timing-function", "animation-delay", "animation-iteration-count", "animation-direction", "animation-fill-mode", "will-change",
  "cursor", "pointer-events", "user-select", "touch-action", "scroll-behavior", "scroll-snap-type", "scroll-snap-align", "scroll-margin", "scroll-padding", "resize", "appearance", "accent-color", "caret-color", "content", "object-fit", "object-position", "table-layout", "border-collapse", "fill", "stroke", "stroke-width",
] as const;
const KNOWN = new Set<string>(CSS_PROPS);
/** A finding of the checks (Turkish), with where it is. */
export interface CssFinding { path: number[]; prop?: string; level: "error" | "warning" | "info"; message: string; fix?: string }
const HEX = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
const isVendor = (p: string): boolean => /^-(webkit|moz|ms|o)-/.test(p);
/** Edit distance (for "did you mean"). */
function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]!; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const tmp = d[j]!; d[j] = Math.min(d[j]! + 1, d[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = tmp; }
  }
  return d[b.length]!;
}
/** The known property closest to a misspelt one (at most two edits away). */
const nearest = (p: string): string | undefined => { let best: string | undefined, d = 3; for (const k of CSS_PROPS) { const e = distance(p, k); if (e < d) { d = e; best = k; } } return best; };

/** Checks a sheet: unknown properties, values the browser refuses (`supports`), raw colours where a theme token fits,
 *  empty rules, duplicate properties, unknown @keyframes names, selectors that match nothing in the project's sources. */
export function lintCss(nodes: readonly CssNode[], o: { supports?: (prop: string, value: string) => boolean; tokens?: (prop: string, value: string) => string | undefined; usedNames?: ReadonlySet<string> } = {}): CssFinding[] {
  const out: CssFinding[] = [];
  const frames = new Set(outline(nodes).filter((b) => b.kind === "keyframes").map((b) => (b.node as CssAt).prelude));
  for (const b of outline(nodes)) {
    if (b.node.t !== "rule" && b.kind !== "font-face") continue;
    const ds = declsOf(b.node);
    if (b.node.t === "rule" && !b.node.body.length) out.push({ path: b.path, level: "info", message: `"${b.label}" kuralı boş: bir özellik ekle ya da kuralı sil.` });
    const seen = new Set<string>();
    for (const d of ds) {
      if (seen.has(d.prop) && !d.prop.startsWith("--")) out.push({ path: b.path, prop: d.prop, level: "warning", message: `"${d.prop}" bu kuralda iki kez var: yalnız sonuncusu geçerli.` });
      seen.add(d.prop);
      if (!d.prop.startsWith("--") && !KNOWN.has(d.prop) && !isVendor(d.prop) && b.kind !== "font-face") {
        const near = nearest(d.prop);
        out.push({ path: b.path, prop: d.prop, level: "warning", message: `"${d.prop}" tanınmayan bir özellik${near ? `; "${near}" mı demek istedin?` : "."}` });
      } else if (o.supports && !d.prop.startsWith("--") && !/var\(|env\(|attr\(/.test(d.value) && !o.supports(d.prop, d.value)) {
        out.push({ path: b.path, prop: d.prop, level: "error", message: `"${d.prop}: ${d.value}" geçerli bir değer değil; tarayıcı bu satırı yok sayar.` });
      }
      if (!d.prop.startsWith("--") && HEX.test(d.value)) {
        const tok = /shadow/.test(d.prop) ? undefined : o.tokens?.(d.prop, d.value);
        const hint = /shadow/.test(d.prop) ? "Bir gölge belirteci kullan: var(--m-shadow-1) … var(--m-shadow-4)." : tok ? `Tema belirteci öner: ${tok}` : "Bir tema belirteci (var(--m-…)) kullan.";
        out.push({ path: b.path, prop: d.prop, level: "info", message: `"${d.prop}" sabit bir renk kullanıyor; tema değişince uymaz. ${hint}`, ...(tok ? { fix: tok } : {}) });
      }
      if ((d.prop === "animation-name" || d.prop === "animation") && frames.size >= 0) {
        const name = d.prop === "animation-name" ? d.value : splitTop(d.value).find((x) => /^[a-z_][\w-]*$/i.test(x) && !/^(ease|linear|infinite|alternate|both|forwards|backwards|normal|reverse|running|paused|none|ease-in|ease-out|ease-in-out)$/.test(x));
        if (name && name !== "none" && !frames.has(name)) out.push({ path: b.path, prop: d.prop, level: "warning", message: `"${name}" adlı bir @keyframes bu dosyada yok.` });
      }
    }
    if (b.node.t === "rule" && o.usedNames) {
      const names = [...b.node.sel.matchAll(/[.#]([\w-]+)/g)].map((m) => m[1]!);
      if (names.length && names.every((n) => !o.usedNames!.has(n))) out.push({ path: b.path, level: "info", message: `"${b.label}" projede hiçbir öğeye uymuyor (sınıf / kimlik kullanılmıyor).` });
    }
  }
  return out;
}

/** Class and id names a source text uses (class="a b", class: "…", className, id="…", cx("…")): for unused-selector hints. */
export function usedNames(sources: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const s of sources) {
    for (const m of s.matchAll(/\b(?:class|className|id)\s*[=:]\s*(?:\{?\s*)?["'`]([^"'`]+)["'`]/g)) for (const n of m[1]!.split(/\s+|\$\{[^}]*\}/)) if (n) out.add(n);
    for (const m of s.matchAll(/["'`]([\w-]+(?:\s+[\w-]+)*)["'`]/g)) for (const n of m[1]!.split(/\s+/)) if (/^[a-z][\w-]*-[\w-]+$/i.test(n)) out.add(n);
  }
  return out;
}
