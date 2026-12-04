// Colour maths of PaletteBuilder: harmonies in OKLCH on the motion engine's OKLab conversions (motion/engine/color.ts),
// WCAG contrast with the theme's helper (theme/contrast.ts), and the export texts. Pure functions, no DOM.
import { parseColor, srgbToOklab, oklabToSrgb } from "../../../motion/engine/color.ts";
import { contrast } from "../../../theme/contrast.ts";
import { clamp } from "../../../core/util.ts";

/** How the palette is built from its base colour. */
export type Harmony = "complementary" | "analogous" | "triadic" | "split" | "tetradic" | "monochrome" | "shades";
/** Every harmony, in the order of the mode switcher. */
export const HARMONIES: readonly Harmony[] = ["analogous", "complementary", "triadic", "split", "tetradic", "monochrome", "shades"];
/** A colour in OKLCH: lightness 0–1, chroma (≈0–0.37), hue 0–360. */
export interface Lch { l: number; c: number; h: number }
/** How far a shuffled colour strays from its harmony: hue in degrees, lightness, chroma factor. */
export interface Jitter { h: number; l: number; c: number }
/** WCAG grade of a contrast ratio. */
export type ContrastGrade = "AAA" | "AA" | "AA large" | "fail";

const RAD = Math.PI / 180;
/** Any CSS colour the engine parses (hex, rgb(), oklab(), oklch(), names) → OKLCH; null when it is not one. */
export function oklchOf(color: string): Lch | null {
  const v = [0, 0, 0, 0];
  if (!parseColor(String(color ?? ""), v) || !v[3]) return null;
  const a = v[3]!, L = v[0]! / a, A = v[1]! / a, B = v[2]! / a;
  return { l: L, c: Math.hypot(A, B), h: (Math.atan2(B, A) / RAD + 360) % 360 };
}

const hx = (n: number): string => Math.round(clamp(n, 0, 1) * 255).toString(16).padStart(2, "0");
const rgb = [0, 0, 0], back = [0, 0, 0];
/** OKLab inside the sRGB gamut (a round trip lands where it started). */
function fits(l: number, a: number, b: number): boolean {
  oklabToSrgb(l, a, b, rgb);
  srgbToOklab(rgb[0]!, rgb[1]!, rgb[2]!, back);
  return Math.abs(back[0]! - l) + Math.abs(back[1]! - a) + Math.abs(back[2]! - b) < 2e-3;
}
/** OKLCH → "#rrggbb": out-of-gamut chroma is reduced (hue and lightness kept) instead of clipping the channels. */
export function fromOklch({ l, c, h }: Lch): string {
  const L = clamp(l, 0, 1), cos = Math.cos(h * RAD), sin = Math.sin(h * RAD);
  let C = Math.max(0, c);
  if (!fits(L, C * cos, C * sin)) {
    let lo = 0, hi = C;
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (fits(L, mid * cos, mid * sin)) lo = mid; else hi = mid; }
    C = lo;
  }
  oklabToSrgb(L, C * cos, C * sin, rgb);
  return `#${hx(rgb[0]!)}${hx(rgb[1]!)}${hx(rgb[2]!)}`;
}
/** Any CSS colour → "#rrggbb" (null when it does not parse). */
export const colorToHex = (color: string): string | null => { const x = oklchOf(color); return x ? fromOklch(x) : null; };

const HUES: Record<Harmony, readonly number[]> = {
  complementary: [0, 180], analogous: [0, 30, -30, 60, -60], triadic: [0, 120, 240], split: [0, 150, 210], tetradic: [0, 90, 180, 270],
  monochrome: [0], shades: [0],
};
const NONE: Jitter = { h: 0, l: 0, c: 1 };

/**
 * The colours of a harmony: `count` hex colours from `base`. The base itself is the first colour (shades: the step
 * nearest its lightness). Hues beyond the harmony's own repeat lighter and darker; `jitter` moves each colour a little
 * (what Shuffle draws).
 */
export function harmonyColors(base: string, mode: Harmony, count: number, jitter: readonly (Jitter | undefined)[] = []): string[] {
  const b = oklchOf(base) ?? { l: 0.7, c: 0.15, h: 50 };
  const n = Math.max(1, Math.round(count));
  const j = (i: number): Jitter => jitter[i] ?? NONE;
  const make = (i: number, x: Lch): string => (i === 0 && mode !== "shades" ? fromOklch(b) : fromOklch({ l: clamp(x.l + j(i).l, 0.08, 0.98), c: Math.max(0, x.c * j(i).c), h: (x.h + j(i).h + 360) % 360 }));
  if (mode === "shades") {
    // an even ramp from light to dark; the base replaces its nearest step
    const steps = Array.from({ length: n }, (_, i) => (n === 1 ? b.l : 0.96 - (i * 0.74) / (n - 1)));
    const at = steps.reduce((best, l, i) => (Math.abs(l - b.l) < Math.abs((steps[best] as number) - b.l) ? i : best), 0);
    return steps.map((l, i) => (i === at ? fromOklch(b) : fromOklch({ l: clamp(l + j(i).l, 0.08, 0.98), c: Math.max(0, b.c * (1 - 0.55 * Math.abs(l - b.l)) * j(i).c), h: (b.h + j(i).h + 360) % 360 })));
  }
  if (mode === "monochrome") {
    return Array.from({ length: n }, (_, i) => {
      const k = Math.ceil(i / 2), s = i % 2 ? 1 : -1;
      return make(i, { l: b.l + s * k * 0.14, c: b.c * Math.max(0.25, 1 - 0.2 * k), h: b.h });
    });
  }
  const anchors = HUES[mode];
  return Array.from({ length: n }, (_, i) => {
    const round = Math.floor(i / anchors.length), k = Math.ceil(round / 2), s = round % 2 ? -1 : 1;
    return make(i, { l: b.l + s * k * 0.16, c: b.c * (round ? 0.85 : 1), h: b.h + (anchors[i % anchors.length] as number) });
  });
}

/** One random move for Shuffle (`random` 0–1, Math.random by default). */
export const jitterOf = (random: () => number = Math.random): Jitter => ({ h: (random() - 0.5) * 50, l: (random() - 0.5) * 0.2, c: 0.75 + random() * 0.4 });
/** A new random base colour for Shuffle: any hue, a lightness and chroma that make a lively colour. */
export const randomBase = (random: () => number = Math.random): string => fromOklch({ l: 0.5 + random() * 0.3, c: 0.09 + random() * 0.11, h: random() * 360 });

/** WCAG contrast ratio of two CSS colours (1–21), with the theme's helper. */
export const contrastRatio = (a: string, b: string): number => contrast(colorToHex(a) ?? "#000000", colorToHex(b) ?? "#000000");
/** The WCAG grade of a ratio: AAA ≥ 7, AA ≥ 4.5, AA large ≥ 3 (text of 24px, or 18.5px bold), else fail. */
export const contrastGrade = (r: number): ContrastGrade => (r >= 7 ? "AAA" : r >= 4.5 ? "AA" : r >= 3 ? "AA large" : "fail");
/** White or near-black: whichever reads better on `bg`. */
export const readableOn = (bg: string): string => (contrastRatio(bg, "#ffffff") >= contrastRatio(bg, "#111111") ? "#ffffff" : "#111111");

/** Export formats. */
export type PaletteFormat = "css" | "json" | "tokens";
/** The palette as text: CSS custom properties, JSON, or March theme tokens (a ThemeColors fragment for defineTheme). */
export function exportPalette(colors: readonly string[], format: PaletteFormat, prefix = "palette", names: readonly string[] = []): string {
  const key = (i: number): string => `${prefix}-${names[i] ?? i + 1}`;
  if (format === "css") return `:root {\n${colors.map((c, i) => `  --${key(i)}: ${c};`).join("\n")}\n}`;
  if (format === "json") return JSON.stringify(Object.fromEntries(colors.map((c, i) => [key(i), c])), null, 2);
  // defineTheme({ …, light: { …, primary, brand } }): each colour becomes --m-<name>, -soft, -text and on-<name>
  return JSON.stringify({ primary: colors[0] ?? null, brand: Object.fromEntries(colors.map((c, i) => [key(i), { color: c }])) }, null, 2);
}
