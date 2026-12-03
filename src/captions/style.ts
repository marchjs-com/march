// The viewer's caption look (font, size, colors, box opacity, edge, position): one saved value per storage key, shared
// by every CaptionOverlay, CaptionSettings and VideoPlayer that use the key, written onto a root as the --m-cap-*
// variables the streaming parts read too. No DOM here: components put captionVars() into their style object.
import { signal, type Signal } from "../core/reactive.ts";
import { persisted } from "../managers/storage/index.ts";
import { safeColor } from "./render.ts";

/** How the letters are set off from the picture. @tr Harflerin görüntüden nasıl ayrıldığı. */
export type CaptionEdge = "none" | "outline" | "shadow" | "raised" | "depressed";

/** The viewer's caption settings. @tr İzleyicinin altyazı ayarları. */
export interface CaptionPrefs {
  /** "sans", "serif", "mono", "rounded", "casual" or a font family. @tr Yazı tipi. */
  font: string;
  /** Size factor, 1 = normal (0.5–2.5). @tr Boyut çarpanı, 1 = normal. */
  size: number;
  /** Text color (#hex, rgb(), a name). @tr Metin rengi. */
  color: string;
  /** Box color. @tr Kutu rengi. */
  background: string;
  /** Box opacity 0–1 (0: no box). @tr Kutu saydamlığı 0–1. */
  opacity: number;
  edge: CaptionEdge;
  /** Where unpositioned cues sit. @tr Konumsuz ipuçlarının yeri. */
  position: "bottom" | "top";
}

/** The defaults: white sans text on a 75% black box. @tr Varsayılanlar. */
export const CAPTION_DEFAULTS: Readonly<CaptionPrefs> = Object.freeze({ font: "sans", size: 1, color: "#ffffff", background: "#000000", opacity: 0.75, edge: "none", position: "bottom" });

/** Font stacks of the named fonts. @tr Adlı yazı tiplerinin yığınları. */
export const CAPTION_FONTS: Readonly<Record<string, string>> = Object.freeze({
  sans: "var(--m-font, system-ui, sans-serif)",
  serif: "Georgia, Cambria, \"Times New Roman\", serif",
  mono: "ui-monospace, \"Cascadia Mono\", Menlo, Consolas, monospace",
  rounded: "ui-rounded, \"Nunito\", \"Varela Round\", \"Arial Rounded MT Bold\", system-ui, sans-serif",
  casual: "\"Comic Neue\", \"Comic Sans MS\", \"Segoe Print\", \"Chalkboard SE\", cursive",
});

const shared = new Map<string, Signal<CaptionPrefs>>();

/**
 * The saved caption settings for `key` (one signal per key, so every overlay and settings panel on the page agree);
 * `false` gives a fresh unsaved signal.
 * @tr `key` için kayıtlı altyazı ayarları (anahtar başına tek sinyal); `false` kaydedilmeyen yeni bir sinyal verir.
 */
export function captionPrefs(key: string | false = "m-captions"): Signal<CaptionPrefs> {
  if (key === false) return signal<CaptionPrefs>({ ...CAPTION_DEFAULTS });
  let s = shared.get(key);
  if (!s) { s = persisted<CaptionPrefs>(key, { ...CAPTION_DEFAULTS }); shared.set(key, s); }
  return s;
}

/** Settings checked and filled from the defaults (a stored value may be old or edited by hand). @tr Denetlenmiş ve varsayılanla tamamlanmış ayarlar. */
export function cleanPrefs(p: Partial<CaptionPrefs> | null | undefined): CaptionPrefs {
  const d = CAPTION_DEFAULTS, x = p ?? {};
  const num = (v: unknown, lo: number, hi: number, def: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def);
  return {
    font: typeof x.font === "string" && /^[\w\s,"'-]{1,80}$/.test(x.font) ? x.font : d.font,
    size: num(x.size, 0.5, 2.5, d.size),
    color: safeColor(x.color) ?? d.color,
    background: safeColor(x.background) ?? d.background,
    opacity: num(x.opacity, 0, 1, d.opacity),
    edge: (["none", "outline", "shadow", "raised", "depressed"] as const).includes(x.edge as CaptionEdge) ? x.edge as CaptionEdge : d.edge,
    position: x.position === "top" ? "top" : "bottom",
  };
}

// a light or a dark text decides the edge color
function light(color: string): boolean {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})/i.exec(color);
  if (!m) return !/^(black|navy|maroon|purple|green|teal|olive|gray|grey)$/i.test(color);
  const hex = m[1]!.length === 3 ? m[1]!.replace(/./g, "$&$&") : m[1]!;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r! + 0.587 * g! + 0.114 * b! > 140;
}

/** The text-shadow of an edge in a text color. @tr Bir kenar türünün text-shadow değeri. */
export function edgeShadow(edge: CaptionEdge, color = "#ffffff"): string {
  const k = light(color) ? "rgb(0 0 0 / .9)" : "rgb(255 255 255 / .9)", hi = light(color) ? "rgb(255 255 255 / .45)" : "rgb(0 0 0 / .45)";
  switch (edge) {
    case "outline": return `-.06em -.06em 0 ${k}, .06em -.06em 0 ${k}, -.06em .06em 0 ${k}, .06em .06em 0 ${k}, 0 .06em 0 ${k}, 0 -.06em 0 ${k}`;
    case "shadow": return `.05em .06em .14em ${k}, 0 0 .3em rgb(0 0 0 / .35)`;
    case "raised": return `-.04em -.04em 0 ${hi}, .05em .05em 0 ${k}`;
    case "depressed": return `.04em .04em 0 ${hi}, -.05em -.05em 0 ${k}`;
    default: return "none";
  }
}

/** The --m-cap-* variables of settings (for a style object). @tr Ayarların --m-cap-* değişkenleri. */
export function captionVars(p: CaptionPrefs): Record<string, string> {
  return {
    "--m-cap-scale": String(p.size),
    "--m-cap-size": `calc(var(--m-cap-base) * ${p.size})`,
    "--m-cap-color": p.color,
    "--m-cap-bg": p.opacity <= 0 ? "transparent" : `color-mix(in srgb, ${p.background} ${Math.round(p.opacity * 100)}%, transparent)`,
    "--m-cap-edge": edgeShadow(p.edge, p.color),
    "--m-cap-font": CAPTION_FONTS[p.font] ?? p.font,
  };
}
