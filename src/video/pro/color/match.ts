// Still gallery and shot matching (march/video/pro/color/match): image statistics in OKLab (perceptual), a corrector
// that moves one shot toward another (per-channel gain, contrast around the target's mid level, saturation), split
// wipe and side-by-side compare geometry, and the Still record the gallery stores. Pure; runs in a worker.
//
// Pseudocode:
//   DERIVE stats of image (mean / std of L, a, b in OKLab; sampled every `step` pixels)
//   DERIVE corrector params (gain = target mean RGB / source mean RGB, contrast = relative spread, saturation = chroma spread)
//   DERIVE compare side of a pixel (wipe position + angle) and side-by-side rects
//   STORE db still { id, label, frame, thumb, grade, stats } (the app persists it)
import { type CorrectorParams, type GradeGraph, corrector } from "./grade.ts";
import { clamp } from "../../../core/util.ts";

export interface ImageStats {
  /** Mean of OKLab L, a, b. */
  mean: [number, number, number];
  /** Standard deviation of OKLab L, a, b. */
  std: [number, number, number];
  /** Pixels sampled. */
  count: number;
}

export interface Still {
  id: string;
  label: string;
  frame: number;
  /** Small data: URL or object URL of a thumbnail (the app makes it). */
  thumb?: string | undefined;
  grade: GradeGraph;
  stats: ImageStats;
}

type V3 = [number, number, number];

/** Linear sRGB → OKLab. */
export function linearToOklab(r: number, g: number, b: number): V3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** OKLab → linear sRGB. */
export function oklabToLinear(L: number, a: number, b: number): V3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

let DEC: Float32Array | undefined;
const dec = () => {
  if (!DEC) { DEC = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; DEC[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; } }
  return DEC;
};

/** OKLab statistics of RGBA pixels (8-bit sRGB by default; Float32 data is linear). */
export function imageStats(
  img: { data: Uint8ClampedArray | Uint8Array | Float32Array; width: number; height: number },
  o: { step?: number | undefined; input?: "srgb" | "linear" | undefined } = {},
): ImageStats {
  const { data, width: w, height: h } = img, st = Math.max(1, Math.floor(o.step ?? 1) || 1), D = dec();
  const isF = data instanceof Float32Array, srgb = !isF && o.input !== "linear";
  const s: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
  let n = 0;
  for (let y = 0; y < h; y += st)
    for (let x = 0; x < w; x += st) {
      const i = (y * w + x) * 4;
      const rd = (c: number) => (isF ? Math.max(0, data[i + c]!) : srgb ? D[data[i + c]!]! : data[i + c]! / 255);
      const lab = linearToOklab(rd(0), rd(1), rd(2));
      s[0] += lab[0]; s[1] += lab[1]; s[2] += lab[2];
      q[0] += lab[0] * lab[0]; q[1] += lab[1] * lab[1]; q[2] += lab[2] * lab[2];
      n++;
    }
  const mean = s.map((v) => (n ? v / n : 0)) as V3;
  const std = q.map((v, c) => (n ? Math.sqrt(Math.max(0, v / n - mean[c]! ** 2)) : 0)) as V3;
  return { mean, std, count: n };
}

/** Distance between two stats (means and spreads, OKLab units). */
export const statsDistance = (a: ImageStats, b: ImageStats): number =>
  Math.hypot(...a.mean.map((v, i) => v - b.mean[i]!), ...a.std.map((v, i) => v - b.std[i]!));

const finite = (v: number, lo: number, hi: number) => clamp(Number.isFinite(v) ? v : 1, lo, hi);

/** Corrector params that move a shot with `source` stats toward `target` stats. */
export function matchGrade(source: ImageStats, target: ImageStats): CorrectorParams {
  const sm = oklabToLinear(...source.mean), tm = oklabToLinear(...target.mean);
  const ratio = sm.map((s, c) => finite(s > 1e-5 ? tm[c]! / s : 1, 0.25, 4));
  const rel = (st: ImageStats) => st.std[0] / Math.max(1e-4, st.mean[0]);
  const contrast = finite(rel(source) > 1e-4 ? rel(target) / rel(source) : 1, 0.5, 2);
  const chroma = (st: ImageStats) => Math.hypot(st.std[1], st.std[2]);
  const saturation = finite(chroma(source) > 1e-4 ? chroma(target) / chroma(source) : 1, 0, 3);
  const pivot = Math.max(1e-4, 0.2126 * tm[0] + 0.7152 * tm[1] + 0.0722 * tm[2]);
  return corrector({ primaries: { gain: { r: ratio[0]! - 1, g: ratio[1]! - 1, b: ratio[2]! - 1 }, contrast, pivot, saturation } });
}

/** A gallery still. */
export const makeStill = (grade: GradeGraph, stats: ImageStats, o: { id: string; label?: string | undefined; frame?: number | undefined; thumb?: string | undefined }): Still => ({
  id: o.id, label: o.label ?? o.id, frame: o.frame ?? 0, grade, stats, ...(o.thumb ? { thumb: o.thumb } : {}),
});

/** Split wipe: 0 = show A (left/up of the line), 1 = show B. Line through (position·w, h/2), turned by `angle` degrees. */
export function wipeSide(x: number, y: number, w: number, h: number, position = 0.5, angle = 0): 0 | 1 {
  const th = (angle * Math.PI) / 180;
  return (x - position * w) * Math.cos(th) + (y - h / 2) * Math.sin(th) < 0 ? 0 : 1;
}

export interface Rect { x: number; y: number; width: number; height: number }

/** Two w×h frames fitted side by side (or stacked) into a view, centered, with a gap. */
export function sideBySide(w: number, h: number, viewW: number, viewH: number, gap = 8, stacked = false): { a: Rect; b: Rect } {
  const cw = stacked ? viewW : (viewW - gap) / 2, ch = stacked ? (viewH - gap) / 2 : viewH;
  const s = clamp(cw / w, 0, ch / h), fw = w * s, fh = h * s;
  const ox = stacked ? (viewW - fw) / 2 : (viewW - 2 * fw - gap) / 2, oy = stacked ? (viewH - 2 * fh - gap) / 2 : (viewH - fh) / 2;
  return {
    a: { x: ox, y: oy, width: fw, height: fh },
    b: stacked ? { x: ox, y: oy + fh + gap, width: fw, height: fh } : { x: ox + fw + gap, y: oy, width: fw, height: fh },
  };
}
