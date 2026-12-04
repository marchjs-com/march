// Hour-long timelines (march/video/pro/perf/scale): a static interval tree over clips (visible range in O(log n + k)),
// level-of-detail choice for thumbnails by zoom, viewport virtualization math (which clips to draw in a pixel window),
// and a waveform peak pyramid (min/max per bucket at powers of two) built once from samples.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop clips|zoom|scroll|width|samples
//   DERIVE interval tree (sorted by start, max end per implicit subtree; iterative query)
//   DERIVE thumbnail level (smallest power-of-two step ≥ one thumbnail width at this zoom)
//   VIRTUALIZE list (clips overlapping the viewport + overscan → x, width; sub-pixel clips counted, not drawn)
//   DERIVE peak pyramid (level 0 = min/max per base bucket; each level halves the previous)

// ── Interval tree ──────────────────────────────────────────────────────────────────────────────────────────────────

export interface IntervalTree<T> {
  readonly size: number;
  /** Items overlapping [from, to) (an item [s, e) overlaps when s < to and e > from), in start order. */
  query(from: number, to: number): T[];
  /** Items containing the point t. */
  at(t: number): T[];
}

/**
 * Builds a static interval tree: items sorted by start; the implicit balanced tree over the sorted array stores, at
 * each middle index, the largest end of its subtree. Rebuild after an edit (O(n log n)).
 */
export const intervalTree = <T>(items: readonly T[], start: (x: T) => number, end: (x: T) => number): IntervalTree<T> => {
  const n = items.length;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => start(items[a]!) - start(items[b]!));
  const s = new Float64Array(n), e = new Float64Array(n), mx = new Float64Array(n);
  const sorted: T[] = new Array<T>(n);
  for (let i = 0; i < n; i++) { const it = items[order[i]!]!; sorted[i] = it; s[i] = start(it); e[i] = end(it); }
  // Post-order fill of max end (iterative).
  const fill = (lo: number, hi: number): void => {
    const st: [number, number, number][] = [[lo, hi, 0]];
    const vals: number[] = [];
    while (st.length) {
      const top = st[st.length - 1]!;
      const [l, h, phase] = top;
      if (l >= h) { st.pop(); vals.push(-Infinity); continue; }
      const m = (l + h) >> 1;
      if (phase === 0) { top[2] = 1; st.push([l, m, 0]); }
      else if (phase === 1) { top[2] = 2; st.push([m + 1, h, 0]); }
      else {
        st.pop();
        const r = vals.pop()!, lft = vals.pop()!;
        const v = Math.max(e[m]!, lft, r);
        mx[m] = v;
        vals.push(v);
      }
    }
  };
  fill(0, n);
  const query = (from: number, to: number): T[] => {
    const out: number[] = [];
    const st: number[] = [0, n];
    while (st.length) {
      const h = st.pop()!, l = st.pop()!;
      if (l >= h) continue;
      const m = (l + h) >> 1;
      if (mx[m]! <= from) continue;
      // Right subtree first on the stack so the left is processed first (output stays near-sorted; sorted below).
      if (s[m]! < to) { st.push(m + 1, h); if (e[m]! > from) out.push(m); }
      st.push(l, m);
    }
    out.sort((a, b) => a - b);
    return out.map((i) => sorted[i]!);
  };
  return { size: n, query, at: (t) => query(t, t === 0 ? Number.MIN_VALUE : t + Math.abs(t) * Number.EPSILON * 2).filter((x) => start(x) <= t && end(x) > t) };
};

// ── Level of detail ────────────────────────────────────────────────────────────────────────────────────────────────

export interface ThumbPlan {
  /** Seconds between thumbnails (a power of two times `minStep`, so levels are shared between zooms). */
  step: number;
  /** Level index (0 = finest). */
  level: number;
  /** Times of the thumbnails to show in [from, to). */
  times: number[];
}

/**
 * Which thumbnail level to use at a zoom: the smallest power-of-two step (from `minStep`, default 1/8 s) that leaves
 * at least `thumbPx` pixels per thumbnail, and the thumbnail times inside the visible window [from, to).
 */
export const thumbnails = (pxPerSecond: number, thumbPx: number, from: number, to: number, minStep = 0.125, maxLevel = 24): ThumbPlan => {
  const need = pxPerSecond > 0 ? thumbPx / pxPerSecond : Infinity;
  let level = 0, step = minStep;
  while (step < need && level < maxLevel) { step *= 2; level++; }
  const times: number[] = [];
  const first = Math.floor(from / step) * step;
  for (let t = first, i = 0; t < to && i < 100_000; t += step, i++) times.push(t);
  return { step, level, times };
};

// ── Viewport virtualization ────────────────────────────────────────────────────────────────────────────────────────

export interface Viewport {
  /** Scroll offset in pixels from time 0. */
  scrollPx: number;
  widthPx: number;
  pxPerSecond: number;
  /** Extra pixels drawn on each side (default 200). */
  overscanPx?: number | undefined;
}

/** The time window [from, to) a viewport shows, overscan included. */
export const visibleWindow = (v: Viewport): { from: number; to: number } => {
  const o = v.overscanPx ?? 200;
  return { from: Math.max(0, (v.scrollPx - o) / v.pxPerSecond), to: (v.scrollPx + v.widthPx + o) / v.pxPerSecond };
};

export interface DrawItem<T> { item: T; x: number; w: number }

/**
 * Clips to draw: those overlapping the viewport window, with x (relative to the viewport's left edge) and width in
 * pixels. Clips narrower than `minPx` are not drawn individually; they are counted (`hidden`) so the view can draw a
 * density strip instead.
 */
export const visibleItems = <T>(tree: IntervalTree<T>, v: Viewport, start: (x: T) => number, end: (x: T) => number, minPx = 1): { draw: DrawItem<T>[]; hidden: number } => {
  const { from, to } = visibleWindow(v);
  const draw: DrawItem<T>[] = [];
  let hidden = 0;
  for (const it of tree.query(from, to)) {
    const x = start(it) * v.pxPerSecond - v.scrollPx, w = (end(it) - start(it)) * v.pxPerSecond;
    if (w < minPx) hidden++; else draw.push({ item: it, x, w });
  }
  return { draw, hidden };
};

// ── Waveform peak pyramid ──────────────────────────────────────────────────────────────────────────────────────────

export interface PeakPyramid {
  /** Samples per bucket at level 0. */
  base: number;
  length: number;
  /** levels[k]: interleaved min, max per bucket of base × 2^k samples. */
  levels: Float32Array[];
}

/** Builds the pyramid: level 0 = min/max per `base` samples, each next level merges pairs, down to one bucket. */
export const peakPyramid = (samples: Float32Array, base = 64): PeakPyramid => {
  const b = Math.max(1, Math.floor(base));
  const n0 = Math.max(1, Math.ceil(samples.length / b));
  const l0 = new Float32Array(n0 * 2);
  for (let i = 0; i < n0; i++) {
    let mn = Infinity, mx = -Infinity;
    const end = Math.min(samples.length, (i + 1) * b);
    for (let j = i * b; j < end; j++) { const v = samples[j]!; if (v < mn) mn = v; if (v > mx) mx = v; }
    if (mn === Infinity) mn = mx = 0;
    l0[i * 2] = mn; l0[i * 2 + 1] = mx;
  }
  const levels = [l0];
  for (let prev = l0; prev.length > 2;) {
    const pn = prev.length / 2, nn = Math.ceil(pn / 2);
    const next = new Float32Array(nn * 2);
    for (let i = 0; i < nn; i++) {
      const a = i * 2, c = a + 1 < pn ? a + 1 : a;
      next[i * 2] = Math.min(prev[a * 2]!, prev[c * 2]!);
      next[i * 2 + 1] = Math.max(prev[a * 2 + 1]!, prev[c * 2 + 1]!);
    }
    levels.push(next);
    prev = next;
  }
  return { base: b, length: samples.length, levels };
};

/** Level whose bucket is the largest not exceeding `samplesPerPx` (0 when zoomed in past the base). */
export const peakLevel = (p: PeakPyramid, samplesPerPx: number): number => {
  let k = 0;
  while (k + 1 < p.levels.length && p.base * 2 ** (k + 1) <= samplesPerPx) k++;
  return k;
};

/**
 * Min/max per pixel for samples [from, to) drawn in `px` pixels, read from the matching level (interleaved
 * min, max; written into `out` when given, so a redraw allocates nothing).
 */
export const peaksFor = (p: PeakPyramid, from: number, to: number, px: number, out?: Float32Array): Float32Array => {
  const res = out && out.length >= px * 2 ? out : new Float32Array(px * 2);
  const span = Math.max(0, to - from);
  const k = peakLevel(p, span / Math.max(1, px));
  const lv = p.levels[k]!, bs = p.base * 2 ** k, nb = lv.length / 2;
  for (let i = 0; i < px; i++) {
    const s = from + (span * i) / px, e = from + (span * (i + 1)) / px;
    let b0 = Math.floor(s / bs), b1 = Math.max(b0 + 1, Math.ceil(e / bs));
    b0 = Math.max(0, b0); b1 = Math.min(nb, b1);
    let mn = Infinity, mx = -Infinity;
    for (let b = b0; b < b1; b++) { const a = lv[b * 2]!, c = lv[b * 2 + 1]!; if (a < mn) mn = a; if (c > mx) mx = c; }
    if (mn === Infinity) mn = mx = 0;
    res[i * 2] = mn; res[i * 2 + 1] = mx;
  }
  return res;
};
