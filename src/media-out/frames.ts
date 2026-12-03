// Frames out of a video: grabFrames() seeks a detached copy of a <video> (the one on the page keeps playing where it
// is) and returns scaled ImageBitmaps; bestCover() ranks them as a cover picture (sharp, well exposed, colourful,
// with contrast and a subject in the middle — no face detector); loopPoints() finds the most seamless loop (the two
// frames most alike) for a GIF or a looping clip. The scoring works on plain RGBA arrays (coverScore, testable).
import { clamp } from "../core/util.ts";

/** Plain RGBA pixels. @tr Düz RGBA pikseller. */
export interface Pixels { data: Uint8ClampedArray | Uint8Array; width: number; height: number }

/** Options of grabFrames(). @tr grabFrames() seçenekleri. */
export interface GrabOptions {
  /** How many frames, evenly spread (default 8; ignored when `times` is given). */
  count?: number | undefined;
  /** Exact times in seconds. */
  times?: readonly number[] | undefined;
  /** Width of each frame in px (height keeps the aspect; default: the video's own). */
  width?: number | undefined;
  /** Give up on a seek after this many ms (default 4000). */
  timeout?: number | undefined;
}

const once = (el: HTMLMediaElement, ok: string, ms: number): Promise<void> => new Promise((resolve, reject) => {
  const done = (e?: Event): void => {
    clearTimeout(timer); el.removeEventListener(ok, done); el.removeEventListener("error", done);
    if (e?.type === "error") reject(new Error("grabFrames: the video failed to load")); else if (e) resolve(); else reject(new Error(`grabFrames: no ${ok} in ${ms} ms`));
  };
  const timer = setTimeout(() => done(), ms);
  el.addEventListener(ok, done); el.addEventListener("error", done);
});

/** Frames of a video at times (a detached copy is seeked; the page's video is not touched). @tr Bir videodan kareler. */
export async function grabFrames(video: HTMLVideoElement, o: GrabOptions = {}): Promise<ImageBitmap[]> {
  if (typeof createImageBitmap !== "function") throw new Error("grabFrames: needs a browser with createImageBitmap");
  if (video.srcObject) throw new Error("grabFrames: a live stream cannot be seeked");
  const src = video.currentSrc || video.src;
  if (!src) throw new Error("grabFrames: the video has no source");
  const ms = o.timeout ?? 4000;
  // a detached copy: never inserted, muted, nothing heard or shown
  const v = document.createElement("video");
  v.muted = true; v.preload = "auto"; v.playsInline = true;
  if (video.crossOrigin !== null) v.crossOrigin = video.crossOrigin;
  const loaded = once(v, "loadeddata", ms * 2);
  v.src = src;
  try {
    await loaded;
    const dur = v.duration;
    if (!Number.isFinite(dur) || dur <= 0) throw new Error("grabFrames: the video has no finite duration");
    const n = Math.max(1, Math.round(o.count ?? 8));
    const times = (o.times ?? Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * dur)).map((t) => clamp(t, 0, dur - 0.001));
    const w = Math.max(1, Math.round(o.width ?? v.videoWidth)), h = Math.max(1, Math.round((w * v.videoHeight) / Math.max(1, v.videoWidth)));
    const out: ImageBitmap[] = [];
    for (const t of times) {
      if (Math.abs(v.currentTime - t) > 1e-3) { const s = once(v, "seeked", ms); v.currentTime = t; await s; }
      out.push(await createImageBitmap(v, { resizeWidth: w, resizeHeight: h, resizeQuality: "high" }));
    }
    return out;
  } finally {
    // let the copy go (stops its download)
    v.removeAttribute("src"); v.load();
  }
}

/** RGBA pixels of a bitmap (or a picture), scaled to a width. @tr Bir bit eşleminin RGBA pikselleri. */
export function pixelsOf(img: ImageBitmap | Pixels, width = 160): Pixels {
  if ("data" in img) return img;
  const w = clamp(img.width, 1, width), h = Math.max(1, Math.round((w * img.height) / Math.max(1, img.width)));
  const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(w, h) : Object.assign(document.createElement("canvas"), { width: w, height: h });
  const g = (c as OffscreenCanvas).getContext("2d", { willReadFrequently: true }) as OffscreenCanvasRenderingContext2D | null;
  if (!g) throw new Error("pixelsOf: no 2D canvas");
  g.drawImage(img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  return { data: d.data, width: w, height: h };
}

/** The parts of a cover score, each 0–1. @tr Kapak puanının parçaları. */
export interface CoverMetrics { sharpness: number; exposure: number; colorfulness: number; contrast: number; subject: number; clipped: number; score: number }

/** Cover-picture metrics of RGBA pixels. @tr RGBA piksellerin kapak ölçüleri. */
export function coverMetrics(rgba: ArrayLike<number>, w: number, h: number): CoverMetrics {
  // work on at most ~256 px across
  const step = Math.max(1, Math.floor(Math.max(w, h) / 256));
  const gw = Math.max(1, Math.floor(w / step)), gh = Math.max(1, Math.floor(h / step));
  const L = new Float32Array(gw * gh);
  let sum = 0, sum2 = 0, clip = 0, rgS = 0, rgS2 = 0, ybS = 0, ybS2 = 0, skinC = 0, skinE = 0, cN = 0, eN = 0;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = (y * step * w + x * step) * 4;
      const r = rgba[i] ?? 0, g = rgba[i + 1] ?? 0, b = rgba[i + 2] ?? 0;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      L[y * gw + x] = l;
      sum += l; sum2 += l * l;
      if (l < 8 || l > 247) clip++;
      const rg = r - g, yb = 0.5 * (r + g) - b;
      rgS += rg; rgS2 += rg * rg; ybS += yb; ybS2 += yb * yb;
      // a subject without a face detector: skin-like tones (YCbCr box), more in the middle third than at the edges
      const cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
      const skin = l > 40 && cb > 77 && cb < 127 && cr > 133 && cr < 173 ? 1 : 0;
      const mid = x > gw / 3 && x < (2 * gw) / 3 && y > gh / 5 && y < (4 * gh) / 5;
      if (mid) { skinC += skin; cN++; } else { skinE += skin; eN++; }
    }
  }
  const n = gw * gh;
  const mean = sum / n, sd = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  // sharpness: variance of the Laplacian (4-neighbour)
  let ls = 0, ls2 = 0, ln = 0;
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const k = y * gw + x;
      const lap = L[k - 1]! + L[k + 1]! + L[k - gw]! + L[k + gw]! - 4 * L[k]!;
      ls += lap; ls2 += lap * lap; ln++;
    }
  }
  const lapVar = ln ? ls2 / ln - (ls / ln) ** 2 : 0;
  const sharpness = lapVar / (lapVar + 150);
  const m = mean / 255;
  const exposure = Math.exp(-(((m - 0.48) / 0.24) ** 2));
  // Hasler–Süsstrunk colourfulness
  const rgM = rgS / n, ybM = ybS / n;
  const rgSd = Math.sqrt(Math.max(0, rgS2 / n - rgM * rgM)), ybSd = Math.sqrt(Math.max(0, ybS2 / n - ybM * ybM));
  const C = Math.hypot(rgSd, ybSd) + 0.3 * Math.hypot(rgM, ybM);
  const colorfulness = C / (C + 45);
  const contrast = Math.min(1, sd / 64);
  const cS = cN ? skinC / cN : 0, eS = eN ? skinE / eN : 0;
  const subject = Math.min(1, Math.max(0, cS - eS * 0.5) * 4);
  const clipped = clip / n;
  const score = (0.35 * sharpness + 0.22 * exposure + 0.15 * colorfulness + 0.18 * contrast + 0.1 * subject) * (1 - 0.8 * clipped);
  return { sharpness, exposure, colorfulness, contrast, subject, clipped, score };
}

/** How good RGBA pixels are as a cover picture, 0–1. @tr RGBA piksellerin kapak olarak ne kadar iyi olduğu. */
export const coverScore = (rgba: ArrayLike<number>, w: number, h: number): number => coverMetrics(rgba, w, h).score;

/** Frame indices ranked best cover first. @tr Kare dizinleri, en iyi kapak önce. */
export function bestCover(frames: readonly (ImageBitmap | Pixels)[]): number[] {
  const scores = frames.map((f) => { const p = pixelsOf(f); return coverScore(p.data, p.width, p.height); });
  return scores.map((_, i) => i).sort((a, b) => scores[b]! - scores[a]! || a - b);
}

/** A seamless loop: play frames start … end − 1, then start again (frame end ≈ frame start). @tr Dikişsiz döngü. */
export interface LoopPoint { start: number; end: number; distance: number }

// a 32-wide signature (RGB, 0–1) for comparing frames quickly
function signature(p: Pixels): { v: Float32Array; w: number; h: number } {
  const w = Math.min(32, p.width), h = Math.max(1, Math.round((w * p.height) / p.width));
  const v = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = Math.min(p.width - 1, Math.floor(((x + 0.5) * p.width) / w)), sy = Math.min(p.height - 1, Math.floor(((y + 0.5) * p.height) / h));
      const i = (sy * p.width + sx) * 4, o = (y * w + x) * 3;
      v[o] = (p.data[i] ?? 0) / 255; v[o + 1] = (p.data[i + 1] ?? 0) / 255; v[o + 2] = (p.data[i + 2] ?? 0) / 255;
    }
  }
  return { v, w, h };
}
const dist = (a: Float32Array, b: Float32Array): number => {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += Math.abs(a[i]! - b[i]!);
  return n ? s / n : 1;
};

/** The best loops, most seamless first (frame pairs at least `minLength` apart). @tr En iyi döngüler, en dikişsiz önce. */
export function loopPoints(frames: readonly (ImageBitmap | Pixels)[], o: { minLength?: number | undefined; count?: number | undefined } = {}): LoopPoint[] {
  const sigs = frames.map((f) => signature(pixelsOf(f, 64)).v);
  const min = Math.max(2, Math.round(o.minLength ?? Math.max(2, frames.length / 4)));
  const all: LoopPoint[] = [];
  for (let s = 0; s < sigs.length; s++) {
    for (let e = s + min; e < sigs.length; e++) {
      // the frame after the loop's last should be the first again; a longer loop wins a near tie
      all.push({ start: s, end: e, distance: dist(sigs[s]!, sigs[e]!) });
    }
  }
  all.sort((a, b) => a.distance - b.distance || (b.end - b.start) - (a.end - a.start));
  return all.slice(0, Math.max(1, o.count ?? 5));
}
