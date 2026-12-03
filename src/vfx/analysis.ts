// Frame analysis on the CPU: small sampled frames (RGBA bytes from `videoFx().sample(w, h)`, e.g. 64 × 36) become
// statistics, scene cuts, black or frozen frames and a photosensitivity guard. Pure functions and closures over their
// own state: no DOM, no GPU, so they run in workers and node tests alike.
//   const cut = sceneDetector(), guard = flashGuard();
//   onDraw: const px = fx.sample(64, 36); if (px) { if (cut(px, t).cut) …; safe = guard(px, t).safe; }
import { clamp } from "../core/util.ts";

/** RGBA bytes, 4 per pixel. @tr Piksel başına 4 RGBA baytı. */
export type Rgba = ArrayLike<number>;

/** Statistics of one frame. @tr Bir karenin istatistikleri. */
export interface FrameStats {
  /** Mean luma Y′ (Rec. 709 weights on the sRGB-encoded values), 0–1. */
  luma: number;
  /** Mean relative luminance (linear light, WCAG), 0–1. */
  luminance: number;
  /** Share of pixels in saturated red (WCAG: R / (R + G + B) ≥ 0.8 in linear light), 0–1. */
  redRatio: number;
  /** Mean WCAG red amount: (R − G − B) × 320 over saturated-red pixels, 0 elsewhere (a full red frame ≈ 320). */
  red: number;
  /** Luma histogram, 32 bins, fractions summing to 1. */
  histogram: Float32Array;
  /** Mean colour [r, g, b] (sRGB-encoded, 0–1). */
  rgb: [number, number, number];
  /** Pixels counted. */
  pixels: number;
}

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }

/** Statistics of a frame. @tr Bir karenin istatistikleri. */
export function frameStats(rgba: Rgba): FrameStats {
  const n = Math.floor(rgba.length / 4);
  const histogram = new Float32Array(32);
  let y = 0, lum = 0, reds = 0, red = 0, sr = 0, sg = 0, sb = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const r8 = rgba[o]! & 255, g8 = rgba[o + 1]! & 255, b8 = rgba[o + 2]! & 255;
    sr += r8; sg += g8; sb += b8;
    const yp = (0.2126 * r8 + 0.7152 * g8 + 0.0722 * b8) / 255;
    y += yp;
    histogram[Math.min(31, Math.floor(yp * 32))]! += 1;
    const R = LIN[r8]!, G = LIN[g8]!, B = LIN[b8]!;
    lum += 0.2126 * R + 0.7152 * G + 0.0722 * B;
    const s = R + G + B;
    if (s > 0 && R / s >= 0.8) { reds++; red += Math.max(0, (R - G - B) * 320); }
  }
  const d = Math.max(1, n);
  for (let k = 0; k < 32; k++) histogram[k] = histogram[k]! / d;
  return { luma: y / d, luminance: lum / d, redRatio: reds / d, red: red / d, histogram, rgb: [sr / d / 255, sg / d / 255, sb / d / 255], pixels: n };
}

/** Half the L1 distance of two histograms: 0 (same) … 1 (disjoint). @tr İki histogramın farkı (0…1). */
export function histogramDistance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  return s / 2;
}

/** Scene cut detection options. @tr Sahne kesmesi algılama seçenekleri. */
export interface SceneOptions {
  /** Score above which a frame starts a new shot (0–1). Default 0.35. */
  threshold?: number | undefined;
  /** Seconds after a cut during which no other cut is reported (flashes, fast pans). Default 0.25. */
  minGap?: number | undefined;
}

/**
 * Scene cut detector: score = 0.7 × histogram difference + 0.3 × luma jump (×3, capped), against the previous frame.
 * Time going backwards (a seek) counts as a cut with score 1. @tr Sahne kesmesi algılayıcı.
 */
export function sceneDetector(o: SceneOptions = {}): (rgba: Rgba, time: number) => { cut: boolean; score: number } {
  const threshold = o.threshold ?? 0.35, minGap = o.minGap ?? 0.25;
  let prev: FrameStats | null = null, lastT = -Infinity, lastCut = -Infinity;
  return (rgba, time) => {
    const s = frameStats(rgba);
    const p = prev;
    const seek = time < lastT;
    prev = s; lastT = time;
    if (seek) { lastCut = time; return { cut: true, score: 1 }; }
    if (!p) return { cut: false, score: 0 };
    const score = 0.7 * histogramDistance(s.histogram, p.histogram) + 0.3 * Math.min(1, Math.abs(s.luma - p.luma) * 3);
    const cut = score >= threshold && time - lastCut >= minGap;
    if (cut) lastCut = time;
    return { cut, score };
  };
}

/** Is a frame (nearly) black: at least `ratio` of its pixels with luma ≤ `threshold`? @tr Kare (neredeyse) siyah mı? */
export function blackFrame(rgba: Rgba, o: { threshold?: number | undefined; ratio?: number | undefined } = {}): boolean {
  const t = (o.threshold ?? 0.1) * 255, ratio = o.ratio ?? 0.98;
  const n = Math.floor(rgba.length / 4);
  let dark = 0;
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    if (0.2126 * (rgba[k]! & 255) + 0.7152 * (rgba[k + 1]! & 255) + 0.0722 * (rgba[k + 2]! & 255) <= t) dark++;
  }
  return n > 0 && dark / n >= ratio;
}

/**
 * Frozen picture detector: true once the frame has not changed (mean absolute difference per channel ≤ `tolerance`,
 * 0–1) for `seconds`. @tr Donmuş görüntü algılayıcı.
 */
export function frozenDetector(o: { seconds?: number | undefined; tolerance?: number | undefined } = {}): (rgba: Rgba, time: number) => boolean {
  const seconds = o.seconds ?? 2, tol = (o.tolerance ?? 0.01) * 255;
  let prev: Uint8Array | null = null, since = 0, lastT = -Infinity;
  return (rgba, time) => {
    const n = rgba.length;
    let still = !!prev && prev.length === n && time >= lastT;
    if (still) {
      let diff = 0, count = 0;
      for (let i = 0; i < n; i++) { if ((i & 3) === 3) continue; diff += Math.abs((rgba[i]! & 255) - prev![i]!); count++; }
      still = diff / Math.max(1, count) <= tol;
    }
    if (!prev || prev.length !== n) prev = new Uint8Array(n);
    for (let i = 0; i < n; i++) prev[i] = rgba[i]! & 255;
    if (!still) since = time;
    lastT = time;
    return still && time - since >= seconds;
  };
}

/** Photosensitivity guard options. @tr Işığa duyarlılık koruması seçenekleri. */
export interface FlashOptions {
  /** Flashes allowed in any one second (WCAG 2.3.1: no more than 3). Default 3. */
  maxFlashesPerSecond?: number | undefined;
  /** Change of relative luminance that counts as a transition (WCAG: 10 % of the maximum). Default 0.1. */
  minLumaDelta?: number | undefined;
  /** Also watch saturated red flashes. Default true. */
  redFlash?: boolean | undefined;
  /** How fast `safe` recovers after risky content, per second. Default 0.5. */
  recover?: number | undefined;
}

/** What the guard reports for a frame. @tr Korumanın bir kare için bildirdiği. */
export interface FlashReport {
  /** General flashes (pairs of opposing luminance transitions) in the last second. */
  flashes: number;
  /** Saturated red flashes in the last second. */
  redFlashes: number;
  /** Red flashing above the limit. */
  red: boolean;
  /** Above the limit (general or red): soften now. */
  risky: boolean;
  /** Strength to give videoFx's `safe()` (1 = full, lower = flashing filters softened). */
  safe: number;
}

/**
 * Photosensitivity guard after WCAG 2.3.1 (Three Flashes or Below Threshold), on the sampled output frame.
 * Approximations, documented:
 *  - Luminance is the frame's mean relative luminance; WCAG's area condition (a flashing area of at least 25 % of a
 *    10° field of view, about a tenth of a typical screen) is folded into it: a flashing region of share A changes
 *    the mean by A × its own swing, so small flashing areas are diluted and large ones count.
 *  - A transition is a change of at least `minLumaDelta` (10 % of the maximum relative luminance) from the last
 *    extreme in the opposite direction, where the darker state is below 0.80; slow changes count once, not per frame.
 *  - A flash is a pair of opposing transitions: flashes = transitions in the last second / 2; risky above the limit.
 *  - Red: the mean WCAG red amount, (R − G − B) × 320 over pixels with R / (R + G + B) ≥ 0.8 (linear), with
 *    transitions of more than 20 counted the same way.
 *  - The sample rate limits what is seen: at 30 samples/s flicker above 15 Hz aliases (sample at the frame rate).
 * `safe` drops at once to max / flashes when risky and recovers by `recover` per second.
 * @tr WCAG 2.3.1'e göre ışığa duyarlılık koruması.
 */
export function flashGuard(o: FlashOptions = {}): (rgba: Rgba, time: number) => FlashReport {
  const max = o.maxFlashesPerSecond ?? 3, delta = o.minLumaDelta ?? 0.1, watchRed = o.redFlash ?? true, recover = o.recover ?? 0.5;
  const track = (d: number, darkLimit: number) => {
    let ext = NaN, dir = 0;
    const times: number[] = [];
    return {
      times,
      reset() { ext = NaN; dir = 0; times.length = 0; },
      step(v: number, t: number): void {
        if (Number.isNaN(ext)) { ext = v; return; }
        if (dir >= 0 && v > ext && dir !== 0) { ext = v; return; }
        if (dir <= 0 && v < ext && dir !== 0) { ext = v; return; }
        const up = v - ext >= d, down = ext - v >= d;
        if ((up && dir <= 0) || (down && dir >= 0)) {
          if (Math.min(v, ext) < darkLimit) { times.push(t); dir = up ? 1 : -1; ext = v; }
        }
      },
      count(t: number): number { while (times.length && times[0]! <= t - 1) times.shift(); return times.length / 2; },
    };
  };
  const lum = track(delta, 0.8), red = track(20, Infinity);
  let lastT = -Infinity, safe = 1;
  return (rgba, time) => {
    if (time < lastT) { lum.reset(); red.reset(); safe = 1; }
    const s = frameStats(rgba);
    lum.step(s.luminance, time);
    if (watchRed) red.step(s.red, time);
    const flashes = lum.count(time), redFlashes = watchRed ? red.count(time) : 0;
    const redRisky = redFlashes > max, risky = flashes > max || redRisky;
    const worst = Math.max(flashes, redFlashes);
    const target = risky ? clamp(max / worst, 0, 1) : 1;
    const dt = Number.isFinite(lastT) ? Math.max(0, time - lastT) : 0;
    safe = target < safe ? target : Math.min(target, safe + dt * recover);
    lastT = time;
    return { flashes, redFlashes, red: redRisky, risky, safe };
  };
}
