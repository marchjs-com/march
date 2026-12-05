// The vector animation format of VectorPlayer ("march.vector/v1"): plain JSON a designer, a script or an AI can write.
// A document has a size, a duration and layers (path, circle, ellipse, rect, line, text, group); a layer's `keys`
// animate x, y, scale, rotate, opacity, draw (a stroke drawn in, 0–1) and d (a path morphing into another, any point
// count). Colours are theme tokens ("accent", "cat-3", "text") or CSS colours. sampleVector(doc, t) is the pure
// "what does each layer look like at t" the player draws; nothing here touches the DOM.
import { ease } from "../../../motion/engine/ease.ts";
import { interpolatePath } from "../../../motion/path.ts";

/** One keyframe: [time in ms, value, easing to the next key ("out", "in-out", "spring", "linear"…)]. @tr Bir anahtar kare: [ms cinsinden zaman, değer, sonraki anahtara yumuşatma ("out", "in-out", "spring", "linear"…)]. */
export type VectorKey<T = number> = readonly [time: number, value: T, easing?: string];

/** What a layer can animate. @tr Bir katmanın canlandırabildikleri. */
export interface VectorKeys {
  x?: readonly VectorKey[] | undefined;
  y?: readonly VectorKey[] | undefined;
  scale?: readonly VectorKey[] | undefined;
  rotate?: readonly VectorKey[] | undefined;
  opacity?: readonly VectorKey[] | undefined;
  /** How much of the stroke is drawn, 0–1. */
  draw?: readonly VectorKey[] | undefined;
  /** Path data morphing (path layers). */
  d?: readonly VectorKey<string>[] | undefined;
}

/** One layer. @tr Bir katman. */
export interface VectorLayer {
  id?: string | undefined;
  shape: "path" | "circle" | "ellipse" | "rect" | "line" | "text" | "group";
  d?: string | undefined;
  cx?: number | undefined; cy?: number | undefined; r?: number | undefined; rx?: number | undefined; ry?: number | undefined;
  x?: number | undefined; y?: number | undefined; width?: number | undefined; height?: number | undefined;
  x1?: number | undefined; y1?: number | undefined; x2?: number | undefined; y2?: number | undefined;
  text?: string | undefined; size?: number | undefined; weight?: number | undefined;
  /** A theme token ("accent", "cat-2", "text", "surface") or a CSS colour; "none". */
  fill?: string | undefined;
  stroke?: string | undefined;
  strokeWidth?: number | undefined;
  /** The point it scales and turns around (default its own centre: [cx, cy] or the box's middle). */
  origin?: readonly [number, number] | undefined;
  keys?: VectorKeys | undefined;
  children?: readonly VectorLayer[] | undefined;
}

/** A named stretch of time ("intro", "loop"). @tr Adlandırılmış bir zaman aralığı ("intro", "loop"). */
export interface VectorMarker { name: string; start: number; end: number }

/** A vector animation document. @tr Bir vektör animasyon belgesi. */
export interface VectorDoc {
  format: "march.vector/v1";
  width: number;
  height: number;
  /** ms. */
  duration: number;
  loop?: boolean | undefined;
  background?: string | undefined;
  markers?: readonly VectorMarker[] | undefined;
  layers: readonly VectorLayer[];
}

/** A layer's look at one moment. @tr Bir katmanın bir andaki görünüşü. */
export interface VectorFrame { x: number; y: number; scale: number; rotate: number; opacity: number; draw: number | null; d: string | null }

const SHAPES = new Set(["path", "circle", "ellipse", "rect", "line", "text", "group"]);
const NUM_KEYS = ["x", "y", "scale", "rotate", "opacity", "draw"] as const;

/** Checks a document: the list of problems ("layers[2].keys.x[1]: time goes back"), empty when it is fine. @tr Bir belgeyi denetler: sorunların listesi ("layers[2].keys.x[1]: time goes back"), sorunsuzsa boş. */
export function validateVector(doc: unknown): string[] {
  const out: string[] = [];
  const d = doc as Partial<VectorDoc> | null;
  if (!d || typeof d !== "object") return ["not an object"];
  if (d.format !== "march.vector/v1") out.push(`format: expected "march.vector/v1"`);
  for (const k of ["width", "height", "duration"] as const) if (!(typeof d[k] === "number" && (d[k] as number) > 0)) out.push(`${k}: a positive number`);
  const walk = (list: unknown, at: string): void => {
    if (!Array.isArray(list)) { out.push(`${at}: a list of layers`); return; }
    list.forEach((l: VectorLayer, i) => {
      const p = `${at}[${i}]`;
      if (!l || !SHAPES.has(l.shape)) { out.push(`${p}.shape: one of ${[...SHAPES].join(", ")}`); return; }
      if (l.shape === "path" && typeof l.d !== "string") out.push(`${p}.d: a path`);
      for (const [name, keys] of Object.entries(l.keys ?? {})) {
        if (!Array.isArray(keys) || !keys.length) { out.push(`${p}.keys.${name}: a list of [time, value]`); continue; }
        keys.forEach((k, j) => {
          if (!Array.isArray(k) || typeof k[0] !== "number") out.push(`${p}.keys.${name}[${j}]: [time, value, easing?]`);
          else if (j && k[0] < (keys[j - 1] as VectorKey)[0]) out.push(`${p}.keys.${name}[${j}]: time goes back`);
        });
      }
      if (l.children) walk(l.children, `${p}.children`);
    });
  };
  walk(d.layers, "layers");
  return out;
}

const easings = new Map<string, (t: number) => number>();
const easeOf = (name: string | undefined): ((t: number) => number) => {
  const n = name ?? "in-out";
  let f = easings.get(n);
  if (!f) easings.set(n, (f = ease(n, "in-out")));
  return f;
};
const paths = new WeakMap<object, (t: number) => string>();

/** A number track at time t (held before the first and after the last key). @tr Bir sayı izinin t anındaki değeri (ilk anahtardan önce ve sonuncudan sonra sabit). */
export function sampleKeys(keys: readonly VectorKey[], t: number): number {
  const first = keys[0]!;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!, a = keys[i - 1]!;
    if (t <= b[0]) { const span = b[0] - a[0] || 1; return a[1] + (b[1] - a[1]) * easeOf(a[2])((t - a[0]) / span); }
  }
  return keys[keys.length - 1]![1];
}
const sampleD = (keys: readonly VectorKey<string>[], t: number): string => {
  const first = keys[0]!;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i]!, a = keys[i - 1]!;
    if (t <= b[0]) {
      let mix = paths.get(a as object);
      if (!mix) paths.set(a as object, (mix = interpolatePath(a[1], b[1])));
      return mix(easeOf(a[2])((t - a[0]) / (b[0] - a[0] || 1)));
    }
  }
  return keys[keys.length - 1]![1];
};

/** How a layer looks at time t. @tr Bir katmanın t anında nasıl göründüğü. */
export function sampleLayer(l: VectorLayer, t: number): VectorFrame {
  const k = l.keys ?? {};
  const v = (name: (typeof NUM_KEYS)[number], def: number): number => { const keys = k[name]; return keys && keys.length ? sampleKeys(keys, t) : def; };
  return { x: v("x", 0), y: v("y", 0), scale: v("scale", 1), rotate: v("rotate", 0), opacity: v("opacity", 1), draw: k.draw?.length ? v("draw", 1) : null, d: k.d?.length ? sampleD(k.d, t) : null };
}

/** A colour of the format: a theme token ("accent", "cat-3", "text") becomes its CSS variable. @tr Biçimin bir rengi: tema belirteci ("accent", "cat-3", "text") CSS değişkenine dönüşür. */
export function vectorColor(c: string | undefined): string | null {
  if (c == null) return null;
  if (c === "none" || c.startsWith("#") || c.includes("(")) return c;
  if (c === "accent") return "var(--m-accent, var(--m-primary))";
  return /^(primary|text|text-2|muted|surface|surface-2|border|success|warning|danger|info|cat-[1-8]|brand-[a-z]+)$/.test(c) ? `var(--m-${c})` : c;
}
