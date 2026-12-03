// march/av/palette: colours from cover art, for players that dress in the album's colours.
//
//   import { coverPalette, paletteVars } from "march/av/palette";
//   const p = await coverPalette(item.cover);                 // { bg, fg, accent, muted, onAccent, dark }
//   <div class="m-player" style={paletteVars(p)}>…</div>      // --m-cover-bg, --m-cover-fg, --m-cover-accent…
//
// The image is shrunk onto a small canvas; pixels are grouped in OKLab (even to the eye), the most common group is the
// background, the most vivid one (that is not too dark or too light) the accent. Text colours are checked: fg and
// muted on bg reach 4.5:1, the accent 3:1 on bg, onAccent 4.5:1 on the accent where any colour can. A cross-origin
// image without CORS (a tainted canvas), a failed load or no canvas at all gives the fallback palette, never an error.
import { srgbToOklab, oklabToSrgb } from "../motion/engine/color.ts";
import { contrast } from "../theme/contrast.ts";

/** Colours picked from a cover (hex). @tr Kapaktan seçilen renkler (hex). */
export interface CoverPalette {
  /** Background: the cover's main colour. @tr Arka plan: kapağın ana rengi. */
  bg: string;
  /** Text on bg (≥ 4.5:1). @tr bg üstündeki metin. */
  fg: string;
  /** The most vivid colour, for the seekbar and buttons (≥ 3:1 on bg). @tr En canlı renk. */
  accent: string;
  /** Secondary text on bg (≥ 4.5:1). @tr bg üstündeki ikincil metin. */
  muted: string;
  /** Text / icon on an accent fill. @tr Vurgu dolgusu üstündeki metin. */
  onAccent: string;
  /** bg is dark (light text). @tr bg koyu mu. */
  dark: boolean;
}

/** Options of coverPalette(). @tr coverPalette() seçenekleri. */
export interface CoverPaletteOptions {
  /** Side of the sample canvas in px (default 24). @tr Örnek tuvalin kenarı. */
  size?: number | undefined;
  /** Palette when the image cannot be read (merged over the built-in one). @tr Görsel okunamazsa kullanılan palet. */
  fallback?: Partial<CoverPalette> | undefined;
}

/** The palette used when a cover cannot be read: calm dark blue-grey. @tr Kapak okunamayınca kullanılan palet. */
export const FALLBACK_PALETTE: CoverPalette = { bg: "#1f2430", fg: "#f4f5f7", accent: "#8ab4ff", muted: "#a9afbb", onAccent: "#0b1020", dark: true };

type Lab = [number, number, number];
const hex = (lab: Lab): string => {
  const o = [0, 0, 0];
  oklabToSrgb(lab[0], lab[1], lab[2], o);
  return `#${o.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
};
const chroma = (l: Lab): number => Math.hypot(l[1], l[2]);
// move L toward `up` (lighter) or down until `ok`; returns hex (the last try when none passes)
const reach = (lab: Lab, up: boolean, ok: (h: string) => boolean): string => {
  let l: Lab = [...lab];
  for (let i = 0; i < 60; i++) {
    const h = hex(l);
    if (ok(h)) return h;
    l = [Math.min(1, Math.max(0, l[0] + (up ? 0.02 : -0.02))), l[1] * 0.97, l[2] * 0.97];
  }
  return up ? "#ffffff" : "#000000";
};

/**
 * The palette of raw RGBA pixels (a canvas ImageData's `data`): the pure part of coverPalette, for workers and tests.
 * @tr Ham RGBA piksellerinin paleti.
 */
export function paletteFromPixels(data: ArrayLike<number>, opts: CoverPaletteOptions = {}): CoverPalette {
  const bins = new Map<number, { n: number; l: number; a: number; b: number }>();
  const lab = [0, 0, 0];
  let total = 0;
  for (let i = 0; i + 3 < data.length; i += 4) {
    if ((data[i + 3] as number) < 128) continue;
    srgbToOklab((data[i] as number) / 255, (data[i + 1] as number) / 255, (data[i + 2] as number) / 255, lab);
    const L = lab[0] as number, A = lab[1] as number, B = lab[2] as number;
    const key = Math.min(9, Math.floor(L * 10)) * 400 + Math.max(0, Math.min(19, Math.floor((A + 0.4) / 0.04))) * 20 + Math.max(0, Math.min(19, Math.floor((B + 0.4) / 0.04)));
    const g = bins.get(key) ?? { n: 0, l: 0, a: 0, b: 0 };
    g.n++; g.l += L; g.a += A; g.b += B;
    bins.set(key, g);
    total++;
  }
  if (!total) return { ...FALLBACK_PALETTE, ...opts.fallback };
  const groups = [...bins.values()].map((g) => ({ n: g.n, c: [g.l / g.n, g.a / g.n, g.b / g.n] as Lab })).sort((x, y) => y.n - x.n);
  const base = (groups[0] as { c: Lab }).c;
  // the background: the most common colour, kept off pure white / black so text and accent have room
  const bgLab: Lab = [Math.min(0.94, Math.max(0.14, base[0])), base[1], base[2]];
  const bg = hex(bgLab);
  const dark = contrast(bg, "#ffffff") >= contrast(bg, "#000000");
  // the accent: vivid, not too dark or light, not the background again, weighted by how much of the cover it is
  let best: Lab | null = null, score = 0;
  for (const g of groups) {
    const dist = Math.hypot(g.c[0] - bgLab[0], g.c[1] - bgLab[1], g.c[2] - bgLab[2]);
    const s = chroma(g.c) * Math.sqrt(g.n / total) * (g.c[0] > 0.3 && g.c[0] < 0.92 ? 1 : 0.35) * (dist > 0.1 ? 1 : 0.3);
    if (s > score) { score = s; best = g.c; }
  }
  const vivid: Lab = best && chroma(best) > 0.04 ? best : [dark ? 0.8 : 0.45, bgLab[1] * 2, bgLab[2] * 2];
  const fg = reach([dark ? 0.97 : 0.22, bgLab[1] * 0.2, bgLab[2] * 0.2], dark, (h) => contrast(h, bg) >= 4.5);
  const accent = reach(vivid, dark, (h) => contrast(h, bg) >= 3);
  const fgLab = [0, 0, 0];
  srgbToOklab(...(rgb01(fg)), fgLab);
  const muted = reach([bgLab[0] + ((fgLab[0] as number) - bgLab[0]) * 0.62, bgLab[1] * 0.5, bgLab[2] * 0.5], dark, (h) => contrast(h, bg) >= 4.5);
  const onAccent = contrast(accent, "#ffffff") >= contrast(accent, "#000000") ? "#ffffff" : "#000000";
  return { bg, fg, accent, muted, onAccent, dark };
}
const rgb01 = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

const cache = new Map<string, Promise<CoverPalette>>();
const loadImage = (src: string): Promise<HTMLImageElement> => new Promise((res, rej) => {
  const Img = (globalThis as { Image?: new () => HTMLImageElement }).Image;
  if (!Img) { rej(new Error("no Image")); return; }
  const img = new Img();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.onload = () => res(img);
  img.onerror = () => rej(new Error("load failed"));
  img.src = src;
});

/**
 * Colours of a cover image (URL or a loaded <img>): background, text, accent, muted text, text on the accent, and
 * whether it is dark. Contrast-safe; never rejects (the fallback palette stands in). Results are cached per URL.
 * @tr Kapak görselinin renkleri; kontrastı güvenli, hiç reddetmez (yedek palet).
 */
export function coverPalette(src: string | HTMLImageElement, opts: CoverPaletteOptions = {}): Promise<CoverPalette> {
  const key = typeof src === "string" ? src : src.currentSrc || src.src;
  const hit = key && !opts.fallback ? cache.get(`${key}|${opts.size ?? 24}`) : undefined;
  if (hit) return hit;
  const run = (async (): Promise<CoverPalette> => {
    try {
      const img = typeof src === "string" ? await loadImage(src) : src;
      if (typeof src !== "string" && !img.complete) await new Promise((r, j) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", j, { once: true }); });
      const n = Math.max(4, opts.size ?? 24);
      const OC = (globalThis as { OffscreenCanvas?: new (w: number, h: number) => OffscreenCanvas }).OffscreenCanvas;
      const canvas = OC ? new OC(n, n) : Object.assign(globalThis.document.createElement("canvas"), { width: n, height: n });
      const ctx = canvas.getContext("2d", { willReadFrequently: true }) as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
      if (!ctx) throw new Error("no 2d");
      ctx.drawImage(img, 0, 0, n, n);
      return paletteFromPixels(ctx.getImageData(0, 0, n, n).data, opts); // throws SecurityError on a tainted canvas
    } catch {
      return { ...FALLBACK_PALETTE, ...opts.fallback };
    }
  })();
  if (key && !opts.fallback) cache.set(`${key}|${opts.size ?? 24}`, run);
  return run;
}

/**
 * The palette as CSS custom properties for a `style` object: --m-cover-bg, --m-cover-fg, --m-cover-accent,
 * --m-cover-muted, --m-cover-on-accent (CSP-safe: set through the CSSOM).
 * @tr Paleti `style` nesnesi için CSS özel özellikleri olarak ver.
 */
export function paletteVars(p: CoverPalette): Record<string, string> {
  return { "--m-cover-bg": p.bg, "--m-cover-fg": p.fg, "--m-cover-accent": p.accent, "--m-cover-muted": p.muted, "--m-cover-on-accent": p.onAccent };
}
