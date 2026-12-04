// Text layers with animators (march/video/pro/motion/text): grapheme layout (Intl.Segmenter, so Turkish and emoji stay
// whole), word wrap in a box, and animators whose range selectors (characters, words, lines; percent or index;
// square / ramp / triangle / round / smooth; ease high/low; seeded random order) blend per-glyph offsets of position,
// scale, rotation, opacity, fill, tracking and blur.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop text|font|size|tracking|leading|justify|box|animators
//   DERIVE graphemes (Intl.Segmenter, fallback Array.from)
//   DERIVE layout (measure hook, greedy wrap at spaces, justification)
//   DERIVE selector amount per unit (range shape, ease, random order) → animator offsets per glyph
//   EMIT glyph states { char, x, y, scale, rotation, opacity, color, blur }
import type { Color, Layer, Prop } from "./comp.ts";
import { layerTime } from "./comp.ts";
import { valueAt } from "./keys.ts";

export type SelectorShape = "square" | "rampUp" | "rampDown" | "triangle" | "round" | "smooth";
export interface RangeSelector {
  basedOn?: "chars" | "charsNoSpaces" | "words" | "lines" | undefined;
  units?: "percent" | "index" | undefined;
  /** Defaults: start 0, end 100 % (or the unit count), offset 0. */
  start?: Prop<number> | undefined;
  end?: Prop<number> | undefined;
  offset?: Prop<number> | undefined;
  shape?: SelectorShape | undefined;
  /** −100..100 percent. */
  easeHigh?: number | undefined;
  easeLow?: number | undefined;
  randomize?: boolean | undefined;
  seed?: number | undefined;
  /** Percent (default 100). */
  amount?: Prop<number> | undefined;
}
export interface AnimatorProps {
  position?: Prop<number[]> | undefined;
  /** Target scale in percent. */
  scale?: Prop<number[]> | undefined;
  rotation?: Prop<number> | undefined;
  /** Target opacity in percent. */
  opacity?: Prop<number> | undefined;
  fill?: Prop<Color> | undefined;
  /** Extra tracking in 1/1000 em. */
  tracking?: Prop<number> | undefined;
  blur?: Prop<number> | undefined;
}
export interface TextAnimator { name?: string | undefined; selectors: RangeSelector[]; props: AnimatorProps }
export interface TextDoc {
  text: Prop<string>;
  font?: string | undefined;
  size?: number | undefined;
  fill?: Prop<Color> | undefined;
  /** 1/1000 em. */
  tracking?: number | undefined;
  /** Line height in pixels (default 1.2 × size). */
  leading?: number | undefined;
  justify?: "left" | "center" | "right" | undefined;
  /** Paragraph text box (wraps at its width); without it the text is point text around x = 0. */
  box?: { width: number; height?: number | undefined } | undefined;
  animators?: TextAnimator[] | undefined;
}

/** Width of a string in pixels. */
export type Measure = (s: string, font: string, size: number) => number;
/** Fallback metrics: 0.6 em per narrow char, 1 em for wide ones (CJK, emoji), 0.3 em for spaces. */
export const approxMeasure: Measure = (s, _f, size) => {
  let w = 0;
  for (const c of s) { const cp = c.codePointAt(0) ?? 0; w += c === " " ? 0.3 : cp > 0x2e80 ? 1 : 0.6; }
  return w * size;
};

let seg: Intl.Segmenter | null | undefined;
/** Graphemes of a string (Intl.Segmenter; Array.from where it is missing). */
export const graphemes = (s: string): string[] => {
  if (seg === undefined) seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  return seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s);
};

export interface LaidGlyph { char: string; x: number; y: number; width: number; index: number; nsIndex: number; word: number; line: number; space: boolean }
export interface LayoutOpts {
  font?: string | undefined; size?: number | undefined; tracking?: number | undefined; leading?: number | undefined;
  justify?: "left" | "center" | "right" | undefined; box?: { width: number; height?: number | undefined } | undefined;
}

const isSpace = (c: string) => /^\s$/.test(c);

/** Lays out graphemes: greedy wrap at spaces inside `box.width`, baselines `leading` apart, justified per line. */
export const layoutText = (text: string, measure: Measure = approxMeasure, o: LayoutOpts = {}) => {
  const font = o.font ?? "sans-serif", size = o.size ?? 48, lead = o.leading ?? size * 1.2;
  const track = ((o.tracking ?? 0) * size) / 1000, maxW = o.box?.width ?? Infinity;
  const lines: { char: string; w: number }[][] = [];
  for (const para of text.slice(0, 20000).split("\n")) {
    let line: { char: string; w: number }[] = [], x = 0;
    for (const char of graphemes(para)) {
      const w = measure(char, font, size) + track;
      if (!isSpace(char) && x + w > maxW && line.length) {
        let br = -1;
        for (let i = line.length - 1; i >= 0; i--) if (isSpace(line[i]!.char)) { br = i; break; }
        const rest = br >= 0 ? line.splice(br + 1) : [];
        lines.push(br >= 0 ? line : line.splice(0));
        line = br >= 0 ? rest : [];
        x = line.reduce((s, g) => s + g.w, 0);
      }
      line.push({ char, w });
      x += w;
    }
    lines.push(line);
  }
  const glyphs: LaidGlyph[] = [];
  let index = 0, ns = 0, word = -1, width = 0;
  lines.forEach((line, li) => {
    let end = line.length;
    while (end > 0 && isSpace(line[end - 1]!.char)) end--;
    const lw = line.slice(0, end).reduce((s, g) => s + g.w, 0);
    width = Math.max(width, lw);
    const room = o.box ? o.box.width : 0;
    let x = o.justify === "center" ? (room - lw) / 2 : o.justify === "right" ? room - lw : 0;
    const y = (o.box ? size : 0) + li * lead;
    let prevSpace = true;
    for (const g of line) {
      const space = isSpace(g.char);
      if (!space && prevSpace) word++;
      prevSpace = space;
      glyphs.push({ char: g.char, x, y, width: g.w, index: index++, nsIndex: space ? -1 : ns++, word: Math.max(0, word), line: li, space });
      x += g.w;
    }
  });
  return { glyphs, lines: lines.length, width, height: lines.length * lead };
};

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
  return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
};
const shuffled = (n: number, seed: number): number[] => {
  const a = Array.from({ length: n }, (_, i) => i), r = rng(seed);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
};
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Amount (0..1) of unit `u` of `n` for a selector with resolved start/end/offset (in units). */
export const shapeAmount = (shape: SelectorShape, u: number, st: number, en: number): number => {
  if (st > en) [st, en] = [en, st];
  if (shape === "square") return clamp01(Math.min(u + 1, en) - Math.max(u, st));
  const f = en > st ? (u + 0.5 - st) / (en - st) : u + 0.5 >= st ? 1 : 0;
  if (shape === "rampUp") return clamp01(f);
  if (shape === "rampDown") return 1 - clamp01(f);
  if (f < 0 || f > 1) return 0;
  if (shape === "triangle") return 1 - Math.abs(2 * f - 1);
  if (shape === "round") return Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * f);
};

/** Selector amount (0..1) for every glyph at layer time `lt`. */
export const selectorValues = (s: RangeSelector, glyphs: readonly LaidGlyph[], lt: number): Float64Array => {
  const basis = s.basedOn ?? "chars";
  const unit = (g: LaidGlyph) => basis === "words" ? (g.space ? -1 : g.word) : basis === "lines" ? g.line : basis === "charsNoSpaces" ? g.nsIndex : g.index;
  let n = 0;
  for (const g of glyphs) n = Math.max(n, unit(g) + 1);
  const pct = (s.units ?? "percent") === "percent", k = pct ? n / 100 : 1;
  const off = (s.offset ? valueAt(s.offset, lt) : 0) * k;
  const st = (s.start ? valueAt(s.start, lt) : 0) * k + off;
  const en = (s.end ? valueAt(s.end, lt) : pct ? 100 : n) * k + off;
  const amt = (s.amount ? valueAt(s.amount, lt) : 100) / 100;
  const perm = s.randomize ? shuffled(n, s.seed ?? 1) : null;
  const lo = (s.easeLow ?? 0) / 100, hi = (s.easeHigh ?? 0) / 100;
  const out = new Float64Array(glyphs.length);
  glyphs.forEach((g, i) => {
    let u = unit(g);
    if (u < 0) return;
    if (perm) u = perm[u]!;
    let a = shapeAmount(s.shape ?? "square", u, st, en);
    if (lo) a = lo > 0 ? a ** (1 + lo * 2) : a ** (1 / (1 - lo * 2));
    if (hi) a = hi > 0 ? 1 - (1 - a) ** (1 + hi * 2) : 1 - (1 - a) ** (1 / (1 - hi * 2));
    out[i] = a * amt;
  });
  return out;
};

export interface GlyphState { char: string; x: number; y: number; scale: [number, number]; rotation: number; opacity: number; color: Color; blur: number }

/** Every visible glyph of a text layer at comp time `t` (opacity 0..1, scale as factors). */
export const glyphStates = (layer: Layer, t: number, measure: Measure = approxMeasure): GlyphState[] => {
  const doc = layer.text;
  if (!doc) return [];
  const lt = layerTime(layer, t), size = doc.size ?? 48;
  const { glyphs } = layoutText(valueAt(doc.text, lt), measure, doc);
  const base = doc.fill ? valueAt(doc.fill, lt) : [1, 1, 1, 1];
  const st: GlyphState[] = glyphs.map((g) => ({ char: g.char, x: g.x, y: g.y, scale: [1, 1], rotation: 0, opacity: 1, color: base, blur: 0 }));
  const extra = new Float64Array(glyphs.length);
  for (const an of doc.animators ?? []) {
    let amt: Float64Array | null = null;
    for (const s of an.selectors) {
      const v = selectorValues(s, glyphs, lt);
      if (!amt) amt = v; else for (let i = 0; i < v.length; i++) amt[i]! *= v[i]!;
    }
    if (!amt) continue;
    const p = an.props;
    const pos = p.position && valueAt(p.position, lt), sc = p.scale && valueAt(p.scale, lt);
    const rot = p.rotation ? valueAt(p.rotation, lt) : 0, op = p.opacity ? valueAt(p.opacity, lt) : 100;
    const fill = p.fill && valueAt(p.fill, lt), tr = p.tracking ? valueAt(p.tracking, lt) : 0, bl = p.blur ? valueAt(p.blur, lt) : 0;
    st.forEach((g, i) => {
      const a = amt![i]!;
      if (!a) return;
      if (pos) { g.x += a * (pos[0] ?? 0); g.y += a * (pos[1] ?? 0); }
      if (sc) g.scale = [g.scale[0] * (1 + a * ((sc[0] ?? 100) / 100 - 1)), g.scale[1] * (1 + a * ((sc[1] ?? sc[0] ?? 100) / 100 - 1))];
      g.rotation += a * rot;
      g.opacity *= 1 + a * (op / 100 - 1);
      if (fill) g.color = g.color.map((c, k) => c + ((fill[k] ?? c) - c) * a);
      extra[i] = extra[i]! + (a * tr * size) / 1000;
      g.blur += a * bl;
    });
  }
  let shift = 0, line = -1;
  st.forEach((g, i) => {
    const gl = glyphs[i]!;
    if (gl.line !== line) { line = gl.line; shift = 0; }
    g.x += shift;
    shift += extra[i]!;
    g.opacity = clamp01(g.opacity);
  });
  return st.filter((_, i) => !glyphs[i]!.space);
};
