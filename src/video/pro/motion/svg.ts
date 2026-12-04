// SVG import (march/video/pro/motion/svg): an SVG string → our comp model (`ImportedComp` from lottie.ts). DOMParser
// when present (option `parser: "builtin"` forces ours), else a small safe XML tokenizer: no DTD, no entities beyond
// the five basic ones, size / element / depth limits. Shapes (rect, circle, ellipse, line, polyline, polygon, path
// with the full path-data grammar, arcs → cubic beziers), groups with transforms, fill / stroke / opacity, and SMIL
// <animate> / <animateTransform> / <set> (values, from/to/by, keyTimes, keySplines, dur, begin, repeatCount, fill)
// → keyframes. Scripts, event attributes, foreignObject and external hrefs are never kept (whitelist reading).
//
// Pseudocode (semantic-map vocabulary):
//   READ prop svg text (≤ 5 MB; no DOCTYPE / ENTITY)
//   DERIVE element tree (DOMParser | builtin tokenizer; depth ≤ 64, ≤ 50 000 elements)
//   DERIVE style (presentation attributes + style="" whitelist, inherited down the tree)
//   DERIVE shapes per element (geometry → rect | ellipse | path M/C/Z; stroke, fill, transform item)
//   DERIVE keys from SMIL (clock values, keyTimes, keySplines → ease, discrete → hold, indefinite → loopOut expr)
//   EMIT { ok, comp, comps: [], assets, warnings } | { ok:false, error }
//
// Order: layers and group items are listed top-most first (Lottie/AE order): document order is reversed, and a
// shape's stroke comes before its fill. Static transforms are decomposed as T·R·SkewX·S (see ShapeTransform).

import {
  type Dash, type ImportedComp, type ImportedLayer, type ImportedShape, type ImportResult, type Key,
  type PathCommand, type Prop, type ShapeTransform,
  bezierEase, clamp, magnitude, pv, sampleNumber,
} from "./lottie.ts";

export interface SvgImportOptions {
  /** Max source length in characters (default 5 MB). */
  maxBytes?: number | undefined;
  fps?: number | undefined;
  /** Comp duration when nothing is animated (default 5 s). */
  duration?: number | undefined;
  /** "auto" (default) uses DOMParser when present. */
  parser?: "auto" | "builtin" | undefined;
}

export const SVG_LIMITS = { bytes: 5 * 1024 * 1024, elements: 50_000, depth: 64, commands: 200_000, keys: 1000, warnings: 200 } as const;

// ---------------------------------------------------------------- XML

export interface XNode {
  /** Local name (namespace prefix removed). */
  name: string;
  attrs: Map<string, string>;
  children: XNode[];
}

class Fail {
  message: string;
  constructor(message: string) { this.message = message; }
}

const ENT: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const decode = (s: string): string => s.replace(/&(lt|gt|amp|quot|apos);/g, (_m, e: string) => ENT[e] ?? "");
const localName = (n: string): string => n.slice(n.indexOf(":") + 1);

/** The builtin XML reader: elements and attributes only (text is ignored). Throws Fail on malformed input. */
export function parseXml(src: string): XNode {
  const doc: XNode = { name: "#document", attrs: new Map(), children: [] };
  const stack: XNode[] = [doc];
  const names: string[] = [];
  let count = 0;
  let i = 0;
  const n = src.length;
  const isWs = (c: string | undefined): boolean => c === " " || c === "\n" || c === "\t" || c === "\r";
  while (i < n) {
    const lt = src.indexOf("<", i);
    if (lt < 0) break;
    i = lt;
    if (src.startsWith("<!--", i)) {
      const end = src.indexOf("-->", i + 4);
      if (end < 0) throw new Fail("unterminated comment");
      i = end + 3;
    } else if (src.startsWith("<![CDATA[", i)) {
      const end = src.indexOf("]]>", i + 9);
      if (end < 0) throw new Fail("unterminated CDATA");
      i = end + 3;
    } else if (src.startsWith("<?", i)) {
      const end = src.indexOf("?>", i + 2);
      if (end < 0) throw new Fail("unterminated processing instruction");
      i = end + 2;
    } else if (src.startsWith("<!", i)) {
      throw new Fail("DTD and declarations are not allowed");
    } else if (src.startsWith("</", i)) {
      const end = src.indexOf(">", i);
      if (end < 0) throw new Fail("unterminated end tag");
      const name = src.slice(i + 2, end).trim();
      if (names.length === 0 || names[names.length - 1] !== name) throw new Fail(`mismatched end tag </${name}>`);
      names.pop();
      stack.pop();
      i = end + 1;
    } else {
      i++;
      const s = i;
      while (i < n && !isWs(src[i]) && src[i] !== ">" && src[i] !== "/") i++;
      const name = src.slice(s, i);
      if (!name) throw new Fail("empty tag name");
      const node: XNode = { name: localName(name), attrs: new Map(), children: [] };
      if (++count > SVG_LIMITS.elements) throw new Fail("too many elements");
      let selfClose = false;
      for (;;) {
        while (isWs(src[i])) i++;
        if (i >= n) throw new Fail("unterminated tag");
        if (src[i] === ">") { i++; break; }
        if (src[i] === "/" && src[i + 1] === ">") { selfClose = true; i += 2; break; }
        const as = i;
        while (i < n && !isWs(src[i]) && src[i] !== "=" && src[i] !== ">" && src[i] !== "/") i++;
        const an = src.slice(as, i);
        if (!an) throw new Fail("malformed attribute");
        while (isWs(src[i])) i++;
        if (src[i] !== "=") throw new Fail(`attribute "${an}" has no value`);
        i++;
        while (isWs(src[i])) i++;
        const q = src[i];
        if (q !== '"' && q !== "'") throw new Fail(`attribute "${an}" is not quoted`);
        const end = src.indexOf(q, i + 1);
        if (end < 0) throw new Fail("unterminated attribute value");
        if (!node.attrs.has(an)) node.attrs.set(an, decode(src.slice(i + 1, end)));
        i = end + 1;
      }
      stack[stack.length - 1]!.children.push(node);
      if (!selfClose) {
        if (stack.length > SVG_LIMITS.depth) throw new Fail("elements are nested too deeply");
        stack.push(node);
        names.push(name);
      }
    }
  }
  if (names.length > 0) throw new Fail(`unclosed element <${names[names.length - 1]}>`);
  const root = doc.children[0];
  if (!root || doc.children.length !== 1) throw new Fail("expected exactly one root element");
  return root;
}

interface DomEl { localName: string; attributes: ArrayLike<{ name: string; value: string }>; children: ArrayLike<DomEl> }

function fromDom(el: DomEl, depth: number, count: { n: number }): XNode {
  if (depth > SVG_LIMITS.depth) throw new Fail("elements are nested too deeply");
  if (++count.n > SVG_LIMITS.elements) throw new Fail("too many elements");
  const attrs = new Map<string, string>();
  for (let i = 0; i < el.attributes.length; i++) { const a = el.attributes[i]!; attrs.set(a.name, a.value); }
  const children: XNode[] = [];
  for (let i = 0; i < el.children.length; i++) children.push(fromDom(el.children[i]!, depth + 1, count));
  return { name: el.localName, attrs, children };
}

function parseTree(src: string, parser: "auto" | "builtin"): XNode {
  const DP = (globalThis as { DOMParser?: new () => { parseFromString(s: string, t: string): { documentElement: DomEl | null; getElementsByTagName(n: string): ArrayLike<unknown> } } }).DOMParser;
  if (parser === "auto" && typeof DP === "function") {
    const doc = new DP().parseFromString(src, "image/svg+xml");
    if (doc.getElementsByTagName("parsererror").length > 0 || !doc.documentElement) throw new Fail("not well-formed XML");
    return fromDom(doc.documentElement, 0, { n: 0 });
  }
  return parseXml(src);
}

// ---------------------------------------------------------------- numbers, colors, clock values

const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
const numbersIn = (s: string): number[] => (s.match(NUM) ?? []).map(Number);

const UNIT: Record<string, number> = { "": 1, px: 1, pt: 4 / 3, pc: 16, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };
function length(s: string | undefined): number | null {
  if (s === undefined) return null;
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s*(px|pt|pc|mm|cm|in)?\s*$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * (UNIT[m[2] ?? ""] ?? 1);
}

const NAMED: Record<string, string> = {
  black: "000000", white: "ffffff", red: "ff0000", green: "008000", lime: "00ff00", blue: "0000ff", yellow: "ffff00",
  cyan: "00ffff", aqua: "00ffff", magenta: "ff00ff", fuchsia: "ff00ff", gray: "808080", grey: "808080",
  silver: "c0c0c0", maroon: "800000", olive: "808000", purple: "800080", teal: "008080", navy: "000080",
  orange: "ffa500", pink: "ffc0cb", brown: "a52a2a", gold: "ffd700", indigo: "4b0082", violet: "ee82ee",
  coral: "ff7f50", salmon: "fa8072", crimson: "dc143c", tomato: "ff6347", skyblue: "87ceeb", darkgray: "a9a9a9",
  lightgray: "d3d3d3", darkblue: "00008b", darkgreen: "006400", darkred: "8b0000",
};

/** CSS color → [r, g, b, a] 0..1; "none" → null color; unreadable → undefined. */
export function parseColor(s: string): number[] | null | undefined {
  const v = s.trim().toLowerCase();
  if (v === "none" || v === "transparent") return null;
  if (v === "currentcolor") return [0, 0, 0, 1];
  const hex = /^#([0-9a-f]{3,8})$/.exec(v)?.[1] ?? NAMED[v];
  if (hex !== undefined) {
    const h = hex.length <= 4 ? [...hex].map((c) => c + c).join("") : hex;
    if (h.length !== 6 && h.length !== 8) return undefined;
    const p = (k: number): number => parseInt(h.slice(k, k + 2), 16) / 255;
    return [p(0), p(2), p(4), h.length === 8 ? p(6) : 1];
  }
  const fn = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(v);
  if (fn) {
    const parts = fn[2]!.split(/[\s,/]+/).filter(Boolean);
    const val = (x: string | undefined, scale: number): number => {
      if (x === undefined) return 1;
      return x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x) / scale;
    };
    if (fn[1]!.startsWith("rgb")) {
      const c = [val(parts[0], 255), val(parts[1], 255), val(parts[2], 255), val(parts[3], 1)];
      return c.some(Number.isNaN) ? undefined : c.map((x) => clamp(x, 0, 1));
    }
    const h = (parseFloat(parts[0] ?? "0") / 360) % 1, sat = val(parts[1], 100), l = val(parts[2], 100);
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q;
    const ch = (t: number): number => {
      t = ((t % 1) + 1) % 1;
      return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2;
    };
    const c = sat === 0 ? [l, l, l] : [ch(h + 1 / 3), ch(h), ch(h - 1 / 3)];
    return [...c, val(parts[3], 1)].map((x) => (Number.isNaN(x) ? 0 : clamp(x, 0, 1)));
  }
  return undefined;
}

/** SMIL clock value → seconds (null when not a clock value). */
export function parseClock(s: string | undefined): number | null {
  if (s === undefined) return null;
  const v = s.trim();
  let m = /^(\d+):(\d{2}):(\d{2}(?:\.\d+)?)$/.exec(v);
  if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  m = /^(\d+):(\d{2}(?:\.\d+)?)$/.exec(v);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  m = /^([+-]?(?:\d+\.?\d*|\.\d+))(h|min|s|ms)?$/.exec(v);
  if (!m) return null;
  const x = Number(m[1]);
  return m[2] === "h" ? x * 3600 : m[2] === "min" ? x * 60 : m[2] === "ms" ? x / 1000 : x;
}

// ---------------------------------------------------------------- path data

const line = (x0: number, y0: number, x: number, y: number): PathCommand =>
  ["C", x0 + (x - x0) / 3, y0 + (y - y0) / 3, x0 + (2 * (x - x0)) / 3, y0 + (2 * (y - y0)) / 3, x, y];

/** Elliptical arc (SVG endpoint form) → cubic segments of ≤ 90°. */
export function arcToCubics(x1: number, y1: number, rx: number, ry: number, phiDeg: number, large: boolean, sweep: boolean, x2: number, y2: number): PathCommand[] {
  if (x1 === x2 && y1 === y2) return [];
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (rx === 0 || ry === 0) return [line(x1, y1, x2, y2)];
  const phi = (phiDeg * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx2 = (x1 - x2) / 2, dy2 = (y1 - y2) / 2;
  const x1p = cos * dx2 + sin * dy2, y1p = -sin * dx2 + cos * dy2;
  const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lambda > 1) { const s = Math.sqrt(lambda); rx *= s; ry *= s; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = (coef * rx * y1p) / ry, cyp = (-coef * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number): number => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const segs = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
  const delta = dt / segs, k = (4 / 3) * Math.tan(delta / 4);
  const pt = (t: number): [number, number] => [cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos];
  const dv = (t: number): [number, number] => [-rx * Math.sin(t) * cos - ry * Math.cos(t) * sin, -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos];
  const out: PathCommand[] = [];
  for (let s = 0; s < segs; s++) {
    const a = t1 + s * delta, b = a + delta;
    const [ax, ay] = pt(a), [bx, by] = s === segs - 1 ? [x2, y2] : pt(b), [dax, day] = dv(a), [dbx, dby] = dv(b);
    out.push(["C", ax + k * dax, ay + k * day, bx - k * dbx, by - k * dby, bx, by]);
  }
  return out;
}

/** SVG path data (full grammar) → absolute M / C / Z commands; stops at the first error (as SVG renders). */
export function parsePathData(d: string, warn?: (m: string) => void): PathCommand[] {
  const out: PathCommand[] = [];
  let i = 0;
  const n = d.length;
  let cx = 0, cy = 0, sx = 0, sy = 0;
  let lastC: [number, number] | null = null, lastQ: [number, number] | null = null;
  let cmd = "";
  let closed = false;
  const skip = (): void => { while (i < n && /[\s,]/.test(d[i]!)) i++; };
  const re = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
  const num = (): number => {
    skip();
    re.lastIndex = i;
    const m = re.exec(d);
    if (!m) throw new Fail("number expected");
    i = re.lastIndex;
    return Number(m[0]);
  };
  const flag = (): boolean => {
    skip();
    const c = d[i];
    if (c !== "0" && c !== "1") throw new Fail("arc flag expected");
    i++;
    return c === "1";
  };
  const push = (c: PathCommand): void => {
    if (out.length >= SVG_LIMITS.commands) throw new Fail("path is too long");
    if (closed && c[0] !== "M") out.push(["M", sx, sy]);
    closed = false;
    out.push(c);
  };
  try {
    for (;;) {
      skip();
      if (i >= n) break;
      const c = d[i]!;
      if (/[MmLlHhVvCcSsQqTtAaZz]/.test(c)) { cmd = c; i++; }
      else if (!cmd || cmd === "Z" || cmd === "z") throw new Fail(`unexpected "${c}"`);
      const rel = cmd === cmd.toLowerCase();
      const ox = rel ? cx : 0, oy = rel ? cy : 0;
      const C = cmd.toUpperCase();
      let nextC: [number, number] | null = null, nextQ: [number, number] | null = null;
      switch (C) {
        case "M": {
          const x = num() + ox, y = num() + oy;
          closed = false;
          if (out.length >= SVG_LIMITS.commands) throw new Fail("path is too long");
          out.push(["M", x, y]);
          cx = sx = x; cy = sy = y;
          cmd = rel ? "l" : "L";
          break;
        }
        case "L": { const x = num() + ox, y = num() + oy; push(line(cx, cy, x, y)); cx = x; cy = y; break; }
        case "H": { const x = num() + ox; push(line(cx, cy, x, cy)); cx = x; break; }
        case "V": { const y = num() + oy; push(line(cx, cy, cx, y)); cy = y; break; }
        case "C": {
          const x1 = num() + ox, y1 = num() + oy, x2 = num() + ox, y2 = num() + oy, x = num() + ox, y = num() + oy;
          push(["C", x1, y1, x2, y2, x, y]); nextC = [x2, y2]; cx = x; cy = y; break;
        }
        case "S": {
          const x1 = lastC ? 2 * cx - lastC[0] : cx, y1 = lastC ? 2 * cy - lastC[1] : cy;
          const x2 = num() + ox, y2 = num() + oy, x = num() + ox, y = num() + oy;
          push(["C", x1, y1, x2, y2, x, y]); nextC = [x2, y2]; cx = x; cy = y; break;
        }
        case "Q": case "T": {
          let qx: number, qy: number;
          if (C === "Q") { qx = num() + ox; qy = num() + oy; }
          else { qx = lastQ ? 2 * cx - lastQ[0] : cx; qy = lastQ ? 2 * cy - lastQ[1] : cy; }
          const x = num() + ox, y = num() + oy;
          push(["C", cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy), x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x, y]);
          nextQ = [qx, qy]; cx = x; cy = y; break;
        }
        case "A": {
          const rx = num(), ry = num(), rot = num(), large = flag(), sweep = flag(), x = num() + ox, y = num() + oy;
          for (const seg of arcToCubics(cx, cy, rx, ry, rot, large, sweep, x, y)) push(seg);
          cx = x; cy = y; break;
        }
        case "Z":
          if (out.length > 0 && !closed) { out.push(["Z"]); closed = true; }
          cx = sx; cy = sy;
          break;
      }
      lastC = nextC; lastQ = nextQ;
    }
  } catch (e) {
    if (!(e instanceof Fail)) throw e;
    if (e.message === "path is too long") throw e;
    warn?.(`path data: ${e.message} at ${i}; the rest is ignored`);
  }
  return out;
}

// ---------------------------------------------------------------- transforms

type Mat = [number, number, number, number, number, number];
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const D2R = Math.PI / 180;

/** SVG transform list → matrix [a b c d e f]. */
export function parseTransform(s: string): Mat {
  let m: Mat = [1, 0, 0, 1, 0, 0];
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g;
  for (let r = re.exec(s); r; r = re.exec(s)) {
    const a = numbersIn(r[2]!);
    const v = (k: number, d = 0): number => a[k] ?? d;
    let t: Mat;
    switch (r[1]) {
      case "matrix": t = [v(0, 1), v(1), v(2), v(3, 1), v(4), v(5)]; break;
      case "translate": t = [1, 0, 0, 1, v(0), v(1)]; break;
      case "scale": t = [v(0, 1), 0, 0, v(1, v(0, 1)), 0, 0]; break;
      case "rotate": {
        const c = Math.cos(v(0) * D2R), sn = Math.sin(v(0) * D2R), px = v(1), py = v(2);
        t = mul(mul([1, 0, 0, 1, px, py], [c, sn, -sn, c, 0, 0]), [1, 0, 0, 1, -px, -py]);
        break;
      }
      case "skewX": t = [1, 0, Math.tan(v(0) * D2R), 1, 0, 0]; break;
      default: t = [1, Math.tan(v(0) * D2R), 0, 1, 0, 0];
    }
    m = mul(m, t);
  }
  return m;
}

/** Matrix → T·R·SkewX·S parts (degrees). */
export function decompose(m: Mat): { position: number[]; rotation: number; scale: number[]; skew: number } {
  const [a, b, c, d, e, f] = m;
  const sx = Math.hypot(a, b);
  if (sx === 0) return { position: [e, f], rotation: 0, scale: [0, 0], skew: 0 };
  const r = Math.atan2(b, a), cs = Math.cos(r), sn = Math.sin(r);
  const cp = cs * c + sn * d, sy = -sn * c + cs * d;
  return { position: [e, f], rotation: r / D2R, scale: [sx, sy], skew: sy === 0 ? 0 : Math.atan(cp / sy) / D2R };
}

function transformItem(p: Partial<ShapeTransform>, name: string): ImportedShape {
  return {
    kind: "transform", name,
    anchor: p.anchor ?? pv([0, 0]), position: p.position ?? pv([0, 0]), scale: p.scale ?? pv([1, 1]),
    rotation: p.rotation ?? pv(0), opacity: p.opacity ?? pv(1), skew: p.skew ?? pv(0), skewAxis: p.skewAxis ?? pv(0),
  };
}

// ---------------------------------------------------------------- import state

class Ctx {
  warnings = new Set<string>();
  ids = new Map<string, XNode>();
  maxTime = 0;
  warn(m: string): void { if (this.warnings.size < SVG_LIMITS.warnings) this.warnings.add(m); }
}

const INHERITED = ["fill", "stroke", "stroke-width", "fill-opacity", "stroke-opacity", "fill-rule", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "visibility"];
const OWN_STYLE = ["opacity", "display", ...INHERITED];
type Style = Map<string, string>;

function styleOf(el: XNode, parent: Style): Style {
  const st = new Map(parent);
  const own = new Map<string, string>();
  for (const k of OWN_STYLE) { const v = el.attrs.get(k); if (v !== undefined) own.set(k, v); }
  for (const decl of (el.attrs.get("style") ?? "").split(";")) {
    const c = decl.indexOf(":");
    if (c < 0) continue;
    const k = decl.slice(0, c).trim().toLowerCase(), v = decl.slice(c + 1).replace(/!important/i, "").trim();
    if (OWN_STYLE.includes(k)) own.set(k, v);
  }
  st.delete("opacity"); st.delete("display");
  for (const [k, v] of own) { if (v !== "inherit") st.set(k, v); }
  return st;
}

// ---------------------------------------------------------------- SMIL → keys

interface Anim { el: XNode; attr: string; used: boolean }

function animsOf(ctx: Ctx, el: XNode): Anim[] {
  const out: Anim[] = [];
  for (const c of el.children) {
    if (c.name === "animate" || c.name === "set" || c.name === "animateTransform") {
      out.push({ el: c, attr: c.name === "animateTransform" ? "transform" : c.attrs.get("attributeName") ?? "", used: false });
    } else if (c.name === "animateMotion" || c.name === "animateColor") ctx.warn(`<${c.name}> is not supported`);
  }
  return out;
}

/** One SMIL animation element → keys (+ loop expression). */
function timeline<T>(ctx: Ctx, a: XNode, parse: (s: string) => T | null, base: T | null, mag: ((x: T, y: T) => number | null) | null, add?: (x: T, y: T) => T): Prop<T> | null {
  const isSet = a.name === "set";
  const dur = isSet ? 0 : parseClock(a.attrs.get("dur"));
  const beginRaw = (a.attrs.get("begin") ?? "0").split(";")[0]!.trim();
  let begin = parseClock(beginRaw);
  if (begin === null) { ctx.warn(`begin="${beginRaw}" is not a clock value; the animation starts at 0`); begin = 0; }
  if (!isSet && (dur === null || !(dur > 0))) { ctx.warn("animation without a usable dur skipped"); return null; }
  const D = dur ?? 0;
  let vals: (T | null)[];
  const values = a.attrs.get("values");
  const fromS = a.attrs.get("from"), toS = a.attrs.get("to"), byS = a.attrs.get("by");
  if (values !== undefined && !isSet) vals = values.split(";").map((s) => s.trim()).filter(Boolean).map(parse);
  else if (toS !== undefined) vals = isSet ? [parse(toS)] : [fromS !== undefined ? parse(fromS) : base, parse(toS)];
  else if (byS !== undefined && add) {
    const f = fromS !== undefined ? parse(fromS) : base, by = parse(byS);
    vals = [f, f !== null && by !== null ? add(f, by) : null];
  } else { ctx.warn("animation without values/to/by skipped"); return null; }
  if (vals.length === 0 || vals.some((v) => v === null)) { ctx.warn(`animation of "${a.attrs.get("attributeName") ?? a.attrs.get("type") ?? ""}" has unreadable values; skipped`); return null; }
  const vs = vals as T[];
  const n = vs.length;
  const mode = isSet ? "discrete" : a.attrs.get("calcMode") ?? "linear";
  if (mode === "paced") ctx.warn('calcMode="paced" imported as linear');
  let kt = (a.attrs.get("keyTimes") ?? "").split(";").map((s) => s.trim()).filter(Boolean).map(Number);
  if (kt.length !== n || kt.some((x) => !(x >= 0 && x <= 1))) kt = vs.map((_, i) => (mode === "discrete" ? i / n : n === 1 ? 0 : i / (n - 1)));
  const keys: Key<T>[] = vs.map((v, i) => ({ t: begin! + kt[i]! * D, v }));
  if (mode === "discrete") for (const k of keys) k.hold = true;
  if (mode === "spline") {
    const sp = (a.attrs.get("keySplines") ?? "").split(";").map(numbersIn).filter((x) => x.length === 4);
    if (sp.length === n - 1) {
      for (let j = 0; j + 1 < n; j++) {
        const [x1, y1, x2, y2] = sp[j] as [number, number, number, number];
        const e = bezierEase(x1, y1, x2, y2, (mag ? mag(keys[j]!.v, keys[j + 1]!.v) : null) ?? 1, keys[j + 1]!.t - keys[j]!.t);
        (keys[j]!.ease ??= {}).out = e.out;
        (keys[j + 1]!.ease ??= {}).in = e.in;
      }
    } else ctx.warn("keySplines do not match the values; linear used");
  }
  const rc = a.attrs.get("repeatCount");
  const out: Prop<T> = { keys };
  let end = begin + D;
  if (rc === "indefinite" || a.attrs.get("repeatDur") === "indefinite") {
    out.expr = 'loopOut("cycle")';
  } else if (rc !== undefined && Number(rc) > 1) {
    const reps = Math.floor(Number(rc));
    if (reps !== Number(rc)) ctx.warn("fractional repeatCount rounded down");
    const one = keys.slice();
    for (let r = 1; r < reps && keys.length + one.length <= SVG_LIMITS.keys; r++) {
      for (const k of one) keys.push({ ...k, t: k.t + r * D });
      end = begin + (r + 1) * D;
    }
  }
  if (out.expr === undefined && a.attrs.get("fill") !== "freeze" && base !== null && !isSet) {
    keys[keys.length - 1]!.hold = true;
    keys.push({ t: end + 0.001, v: base });
  }
  if (begin > 0 && base !== null) keys.unshift({ t: 0, v: base, hold: true }); // the base value until begin
  ctx.maxTime = Math.max(ctx.maxTime, end);
  return out;
}

const numParse = (s: string): number | null => length(s);
const addNum = (x: number, y: number): number => x + y;
const absMag = (x: number, y: number): number => Math.abs(y - x);

/** A numeric attribute as a Prop, animated when an <animate> targets it. */
function numAttr(ctx: Ctx, el: XNode, anims: Anim[], name: string, def: number, source?: Style): Prop<number> {
  const raw = source?.get(name) ?? el.attrs.get(name);
  const base = raw !== undefined ? numParse(raw) : def;
  if (raw !== undefined && base === null) ctx.warn(`${el.name} ${name}="${raw}" is not a plain length; ${def} used`);
  let prop: Prop<number> = pv(base ?? def);
  for (const a of anims) {
    if (a.attr !== name) continue;
    a.used = true;
    const t = timeline(ctx, a.el, numParse, base ?? def, absMag, addNum);
    if (t) prop = t;
  }
  return prop;
}

/** Several number props → one vector prop (keys kept when one source is animated; merged linearly otherwise). */
function combine(ctx: Ctx, props: Prop<number>[], f: (v: number[]) => number[]): Prop<number[]> {
  const keyed = props.filter((p) => "keys" in p) as { keys: Key<number>[]; expr?: string | undefined }[];
  const at = (t: number): number[] => f(props.map((p) => sampleNumber(p, t)));
  if (keyed.length === 0) return pv(f(props.map((p) => (p as { value: number }).value)));
  if (keyed.length === 1) {
    const src = keyed[0]!;
    const keys = src.keys.map((k, j) => {
      const v = at(k.t);
      const out: Key<number[]> = { t: k.t, v };
      if (k.hold) out.hold = true;
      if (k.ease) {
        const scale = (o: number): number => {
          const nb = src.keys[j + o];
          if (!nb) return 1;
          const d0 = Math.abs(nb.v - k.v), d1 = magnitude(v, at(nb.t)) ?? 0;
          return d0 > 0 ? d1 / d0 : 1;
        };
        out.ease = {};
        if (k.ease.in) out.ease.in = [k.ease.in[0], k.ease.in[1] * scale(-1)];
        if (k.ease.out) out.ease.out = [k.ease.out[0], k.ease.out[1] * scale(1)];
      }
      return out;
    });
    const p: Prop<number[]> = { keys };
    if (src.expr !== undefined) p.expr = src.expr;
    return p;
  }
  ctx.warn("several animated attributes merged into one property (eases approximated as linear)");
  const times = [...new Set(keyed.flatMap((p) => p.keys.map((k) => k.t)))].sort((a, b) => a - b);
  return { keys: times.map((t) => ({ t, v: at(t) })) };
}

// ---------------------------------------------------------------- elements → shapes

const DRAWN = new Set(["rect", "circle", "ellipse", "line", "polyline", "polygon", "path"]);
const CONTAINERS = new Set(["g", "a", "svg", "switch"]);
const SILENT = new Set(["defs", "title", "desc", "metadata", "linearGradient", "radialGradient", "stop", "clipPath", "mask", "symbol", "marker", "pattern", "filter", "animate", "animateTransform", "animateMotion", "animateColor", "set"]);
const DROPPED = new Set(["script", "foreignObject", "iframe", "style", "use", "text", "image", "video", "audio", "canvas", "handler", "listener"]);

function paint(ctx: Ctx, v: string | undefined): number[] | null {
  if (v === undefined) return null;
  const url = /^url\(\s*#([^)\s]+)\s*\)/.exec(v.trim());
  if (url) {
    const g = ctx.ids.get(url[1]!);
    const stop = g?.children.find((c) => c.name === "stop");
    if (!stop) { ctx.warn(`paint url(#${url[1]}) not found; none used`); return null; }
    ctx.warn("gradients are imported as their first stop color");
    const st = styleOf(stop, new Map());
    const sc = stop.attrs.get("stop-color") ?? /stop-color\s*:\s*([^;]+)/.exec(stop.attrs.get("style") ?? "")?.[1] ?? st.get("stop-color") ?? "black";
    return parseColor(sc) ?? null;
  }
  const c = parseColor(v);
  if (c === undefined) { ctx.warn(`color "${v}" not understood; black used`); return [0, 0, 0, 1]; }
  return c;
}

function colorProp(ctx: Ctx, anims: Anim[], attr: string, base: number[]): Prop<number[]> {
  let p: Prop<number[]> = pv(base);
  for (const a of anims) {
    if (a.attr !== attr) continue;
    a.used = true;
    const t = timeline(ctx, a.el, (s) => parseColor(s) ?? null, base, magnitude);
    if (t) p = t;
  }
  return p;
}

function geometry(ctx: Ctx, el: XNode, anims: Anim[]): ImportedShape | null {
  const nm = el.attrs.get("id") ?? el.name;
  switch (el.name) {
    case "rect": {
      const x = numAttr(ctx, el, anims, "x", 0), y = numAttr(ctx, el, anims, "y", 0);
      const w = numAttr(ctx, el, anims, "width", 0), h = numAttr(ctx, el, anims, "height", 0);
      const rxA = el.attrs.has("rx") ? "rx" : el.attrs.has("ry") ? "ry" : "rx";
      if (el.attrs.has("rx") && el.attrs.has("ry") && el.attrs.get("rx") !== el.attrs.get("ry")) ctx.warn("rect with rx ≠ ry: rx used for the roundness");
      return {
        kind: "rect", name: nm,
        position: combine(ctx, [x, y, w, h], ([a = 0, b = 0, c = 0, d = 0]) => [a + c / 2, b + d / 2]),
        size: combine(ctx, [w, h], ([a = 0, b = 0]) => [a, b]),
        roundness: numAttr(ctx, el, anims, rxA, 0),
      };
    }
    case "circle": {
      const r = numAttr(ctx, el, anims, "r", 0);
      return { kind: "ellipse", name: nm, position: combine(ctx, [numAttr(ctx, el, anims, "cx", 0), numAttr(ctx, el, anims, "cy", 0)], ([a = 0, b = 0]) => [a, b]), size: combine(ctx, [r], ([a = 0]) => [2 * a, 2 * a]) };
    }
    case "ellipse":
      return {
        kind: "ellipse", name: nm,
        position: combine(ctx, [numAttr(ctx, el, anims, "cx", 0), numAttr(ctx, el, anims, "cy", 0)], ([a = 0, b = 0]) => [a, b]),
        size: combine(ctx, [numAttr(ctx, el, anims, "rx", 0), numAttr(ctx, el, anims, "ry", 0)], ([a = 0, b = 0]) => [2 * a, 2 * b]),
      };
    case "line": {
      const v = (k: string): number => length(el.attrs.get(k)) ?? 0;
      return { kind: "path", name: nm, path: pv([["M", v("x1"), v("y1")], line(v("x1"), v("y1"), v("x2"), v("y2"))]) };
    }
    case "polyline": case "polygon": case "path": {
      const toPath = (s: string): PathCommand[] => {
        if (el.name === "path") return parsePathData(s, (m) => ctx.warn(m));
        const p = numbersIn(s);
        const cmds: PathCommand[] = [];
        for (let i = 0; i + 1 < p.length; i += 2) cmds.push(i === 0 ? ["M", p[0]!, p[1]!] : line(p[i - 2]!, p[i - 1]!, p[i]!, p[i + 1]!));
        if (el.name === "polygon" && cmds.length > 0) cmds.push(["Z"]);
        return cmds;
      };
      const attr = el.name === "path" ? "d" : "points";
      const base = toPath(el.attrs.get(attr) ?? "");
      let path: Prop<PathCommand[]> = pv(base);
      for (const a of anims) {
        if (a.attr !== attr) continue;
        a.used = true;
        const sig = (c: PathCommand[]): string => c.map((x) => x[0]).join("");
        const t = timeline(ctx, a.el, (s) => { const c = toPath(s); return sig(c) === sig(base) ? c : null; }, base, null);
        if (t) path = t; else ctx.warn(`${attr} animation needs the same commands in every value; skipped`);
      }
      return base.length > 0 ? { kind: "path", name: nm, path } : null;
    }
  }
  return null;
}

function dashes(ctx: Ctx, st: Style): Dash[] | undefined {
  const arr = st.get("stroke-dasharray");
  if (arr === undefined || arr.trim() === "none") return undefined;
  let d = numbersIn(arr);
  if (d.length === 0) return undefined;
  if (d.length % 2 === 1) d = d.concat(d);
  const out: Dash[] = d.slice(0, 64).map((v, i) => ({ kind: i % 2 === 0 ? "dash" : "gap", value: pv(v) }));
  const off = length(st.get("stroke-dashoffset"));
  if (off) out.push({ kind: "offset", value: pv(off) });
  if (/%/.test(arr)) ctx.warn("percent dash lengths read as pixels");
  return out;
}

function element(ctx: Ctx, el: XNode, parent: Style, depth: number): ImportedShape | null {
  if (depth > SVG_LIMITS.depth) throw new Fail("elements are nested too deeply");
  if (SILENT.has(el.name)) return null;
  if (DROPPED.has(el.name)) {
    ctx.warn(el.name === "script" || el.name === "foreignObject" || el.name === "iframe" ? `<${el.name}> removed` : `<${el.name}> is not imported`);
    return null;
  }
  const st = styleOf(el, parent);
  if (st.get("display") === "none") return null;
  for (const a of ["clip-path", "mask", "filter"]) if (el.attrs.has(a)) ctx.warn(`${a} is not imported`);
  const anims = animsOf(ctx, el);
  const name = el.attrs.get("id") ?? el.name;
  let items: ImportedShape[];
  if (CONTAINERS.has(el.name)) {
    if (el.name === "svg" && depth > 0) ctx.warn("nested <svg> imported as a group (its viewport is ignored)");
    items = el.children.map((c) => element(ctx, c, st, depth + 1)).filter((x): x is ImportedShape => x !== null).reverse();
  } else if (DRAWN.has(el.name)) {
    const g = geometry(ctx, el, anims);
    if (!g || st.get("visibility") === "hidden") return null;
    items = [g];
    const stroke = paint(ctx, st.get("stroke"));
    if (stroke) {
      const cap = st.get("stroke-linecap"), join = st.get("stroke-linejoin");
      const s: ImportedShape = {
        kind: "stroke", color: colorProp(ctx, anims, "stroke", stroke),
        opacity: numAttr(ctx, el, anims, "stroke-opacity", 1, st), width: numAttr(ctx, el, anims, "stroke-width", 1, st),
        cap: cap === "round" ? "round" : cap === "square" ? "square" : "butt",
        join: join === "round" ? "round" : join === "bevel" ? "bevel" : "miter",
        miterLimit: length(st.get("stroke-miterlimit")) ?? 4,
      };
      const ds = dashes(ctx, st);
      if (ds) s.dashes = ds;
      items.push(s);
    }
    const fill = paint(ctx, st.get("fill") ?? "black");
    if (fill && el.name !== "line") {
      items.push({ kind: "fill", color: colorProp(ctx, anims, "fill", fill), opacity: numAttr(ctx, el, anims, "fill-opacity", 1, st), rule: st.get("fill-rule") === "evenodd" ? "evenodd" : "nonzero" });
    }
  } else {
    ctx.warn(`<${el.name}> is not supported`);
    return null;
  }
  // Transform chain: static (unless an animateTransform replaces it) outermost, then each animateTransform inward.
  const tAnims = anims.filter((a) => a.attr === "transform");
  const lastReplace = tAnims.map((a) => a.el.attrs.get("additive") !== "sum").lastIndexOf(true);
  const chain = tAnims.slice(Math.max(0, lastReplace));
  for (const a of tAnims) a.used = true;
  for (let k = chain.length - 1; k >= 0; k--) {
    const t = animTransform(ctx, chain[k]!.el);
    if (t) items = [{ kind: "group", name: "animateTransform", items: [...items, t] }];
  }
  const parts = decompose(lastReplace >= 0 ? [1, 0, 0, 1, 0, 0] : parseTransform(el.attrs.get("transform") ?? ""));
  const opacity = numAttr(ctx, el, anims, "opacity", 1, st); // not inherited: st holds only this element's own
  items.push(transformItem({ position: pv(parts.position), rotation: pv(parts.rotation), scale: pv(parts.scale), skew: pv(parts.skew), opacity }, "transform"));
  for (const a of anims) if (!a.used) ctx.warn(`animation of "${a.attr}" on <${el.name}> is not imported`);
  return { kind: "group", name, items };
}

function animTransform(ctx: Ctx, a: XNode): ImportedShape | null {
  const type = a.attrs.get("type") ?? "translate";
  const vec = (s: string): number[] | null => { const v = numbersIn(s); return v.length > 0 ? v : null; };
  const addV = (x: number[], y: number[]): number[] => x.map((v, i) => v + (y[i] ?? 0));
  const zero: Record<string, number[]> = { translate: [0, 0], scale: [1, 1], rotate: [0, 0, 0], skewX: [0], skewY: [0] };
  const base = zero[type];
  if (!base) { ctx.warn(`animateTransform type="${type}" is not supported`); return null; }
  const p = timeline(ctx, a, vec, base, magnitude, addV);
  if (!p) return null;
  const mapP = <T>(f: (v: number[]) => T): Prop<T> => {
    if ("value" in p) return pv(f(p.value));
    const keys = p.keys.map((k): Key<T> => ({ ...k, v: f(k.v) }));
    const r: Prop<T> = { keys };
    if (p.expr !== undefined) r.expr = p.expr;
    return r;
  };
  const first = "value" in p ? p.value : p.keys[0]?.v ?? [];
  switch (type) {
    case "translate": return transformItem({ position: mapP((v) => [v[0] ?? 0, v[1] ?? 0]) }, "animateTransform");
    case "scale": return transformItem({ scale: mapP((v) => [v[0] ?? 1, v[1] ?? v[0] ?? 1]) }, "animateTransform");
    case "rotate": {
      const c = [first[1] ?? 0, first[2] ?? 0];
      if ("keys" in p && p.keys.some((k) => (k.v[1] ?? 0) !== c[0] || (k.v[2] ?? 0) !== c[1])) ctx.warn("animated rotation center: the first center is used");
      return transformItem({ rotation: mapP((v) => v[0] ?? 0), anchor: pv(c), position: pv(c) }, "animateTransform");
    }
    case "skewX": return transformItem({ skew: mapP((v) => v[0] ?? 0) }, "animateTransform");
    default:
      ctx.warn("animateTransform skewY imported as skew along the 90° axis (approximate)");
      return transformItem({ skew: mapP((v) => -(v[0] ?? 0)), skewAxis: pv(90) }, "animateTransform");
  }
}

// ---------------------------------------------------------------- entry

function collectIds(ctx: Ctx, el: XNode, depth: number): void {
  if (depth > SVG_LIMITS.depth) return;
  const id = el.attrs.get("id");
  if (id !== undefined && !ctx.ids.has(id)) ctx.ids.set(id, el);
  for (const c of el.children) collectIds(ctx, c, depth + 1);
}

/** Imports an SVG document. Never throws, never fetches. */
export function importSvg(src: string, options?: SvgImportOptions): ImportResult {
  const ctx = new Ctx();
  const done = (error: string): ImportResult => ({ ok: false, error, warnings: [...ctx.warnings] });
  if (typeof src !== "string") return done("the SVG must be a string");
  const max = options?.maxBytes ?? SVG_LIMITS.bytes;
  if (src.length > max) return done(`the file is larger than ${max} bytes`);
  if (/<!DOCTYPE|<!ENTITY/i.test(src)) return done("DTD and entity declarations are not allowed");
  try {
    const root = parseTree(src, options?.parser ?? "auto");
    if (root.name !== "svg") return done("the root element is not <svg>");
    collectIds(ctx, root, 0);
    const vb = numbersIn(root.attrs.get("viewBox") ?? "");
    const hasVb = vb.length === 4 && vb[2]! > 0 && vb[3]! > 0;
    const W = length(root.attrs.get("width")) ?? (hasVb ? vb[2]! : 300);
    const H = length(root.attrs.get("height")) ?? (hasVb ? vb[3]! : 150);
    if (!(W > 0 && H > 0 && W <= 16384 && H <= 16384)) return done("invalid size");
    let pos = [0, 0], scale = [1, 1];
    if (hasVb) {
      let sx = W / vb[2]!, sy = H / vb[3]!;
      const par = root.attrs.get("preserveAspectRatio") ?? "xMidYMid meet";
      if (!par.startsWith("none")) {
        const s = /slice/.test(par) ? Math.max(sx, sy) : Math.min(sx, sy);
        sx = sy = s;
        if (!/xMidYMid|^\s*$/.test(par.split(/\s+/)[0] ?? "")) ctx.warn(`preserveAspectRatio="${par}" imported as xMidYMid`);
      }
      pos = [(W - vb[2]! * sx) / 2 - vb[0]! * sx, (H - vb[3]! * sy) / 2 - vb[1]! * sy];
      scale = [sx, sy];
    }
    const st = styleOf(root, new Map());
    const items: { el: XNode; shape: ImportedShape }[] = [];
    for (const c of root.children) {
      const shape = element(ctx, c, st, 1);
      if (shape) items.push({ el: c, shape });
    }
    for (const a of animsOf(ctx, root)) ctx.warn(`animation of "${a.attr}" on the root <svg> is not imported`);
    const fps = options?.fps ?? 30;
    const duration = ctx.maxTime > 0 ? ctx.maxTime : options?.duration ?? 5;
    const layers: ImportedLayer[] = items.reverse().map(({ el, shape }, i) => ({
      id: `L${items.length - i}`, name: el.attrs.get("id") ?? el.name, kind: "shape", in: 0, out: duration, startOffset: 0,
      enabled: true, opacity: pv(1),
      transform: { anchor: pv([0, 0]), position: pv(pos), scale: pv(scale), rotation: pv(0) },
      shapes: [shape],
    }));
    const comp: ImportedComp = { id: "root", name: root.attrs.get("id") ?? "SVG", width: W, height: H, fps, duration, layers };
    return { ok: true, comp, comps: [], assets: [], warnings: [...ctx.warnings] };
  } catch (e) {
    if (e instanceof Fail) return done(e.message);
    return done(e instanceof RangeError ? "the file is nested too deeply" : "the file could not be imported");
  }
}
