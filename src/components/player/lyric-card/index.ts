// LyricCard (march/player): a shareable card with a few lines of a song (or a quote from a podcast), drawn in the
// colors of the cover (coverPalette from march/av/palette; a calm fallback without one). Square, story (9:16) or wide;
// title and artist with a small cover, a large opening quote mark, a soft gradient and film grain. The card in the
// page is a DOM preview; `toImage({ type, scale })` draws the same card on a canvas (text wrapped and fitted by us, the
// page's own font) and gives a Blob: Download and Share buttons use it. Lines come as text, or from a CueTrack
// (march/captions) between two times.
import { merr } from "../../../core/err.ts";
import "./lyric-card.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, uid, later, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { coverPalette, paletteVars, FALLBACK_PALETTE, type CoverPalette } from "../../../av/palette.ts";
import type { Cue, CueTrack } from "../../../captions/model.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { upload as shareIcon } from "../../../icons/glyphs/upload.ts";
import { Button } from "../../actions/button/index.ts";
import { Picture } from "../../media/picture/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** square 1:1, story 9:16, wide 16:9. @tr Kare 1:1, hikâye 9:16, geniş 16:9. */
export type LyricCardLayout = "square" | "story" | "wide";

/** Pixel size of each layout at scale 1 (1080 on the short side). @tr Her düzenin ölçek 1'deki piksel boyutu. */
export const LYRIC_CARD_SIZES: Record<LyricCardLayout, [number, number]> = { square: [1080, 1080], story: [1080, 1920], wide: [1920, 1080] };

/** What the canvas draws. @tr Tuvalin çizdiği. */
export interface LyricCardSpec {
  lines: readonly string[];
  title?: string | undefined;
  artist?: string | undefined;
  palette: CoverPalette;
  layout: LyricCardLayout;
  align?: "start" | "center" | undefined;
  grain?: boolean | undefined;
  gradient?: boolean | undefined;
  /** The opening quote mark ("“"), or "" for none. */
  quote?: string | undefined;
  /** A small line at the bottom (your app's name). */
  brand?: string | undefined;
  /** CSS font family (default: the page's). */
  font?: string | undefined;
  /** A loaded cover image (drawn as the thumbnail). */
  cover?: CanvasImageSource | null | undefined;
  /** Right to left text. */
  rtl?: boolean | undefined;
}

/** Options of toImage(). @tr toImage() seçenekleri. */
export interface LyricCardImageOptions {
  /** "image/png" (default), "image/jpeg" or "image/webp". @tr Görüntü türü. */
  type?: string | undefined;
  /** 1 = 1080 px on the short side (default 1). @tr 1 = kısa kenarda 1080 px (varsayılan 1). */
  scale?: number | undefined;
  /** JPEG / WebP quality 0–1. @tr JPEG / WebP kalitesi. */
  quality?: number | undefined;
}

/** What `onReady` gets. @tr `onReady`'nin aldığı. */
export interface LyricCardHandle {
  toImage(o?: LyricCardImageOptions): Promise<Blob>;
  readonly palette: () => CoverPalette;
}

export interface LyricCardLabels { download?: string | undefined; share?: string | undefined; card?: string | undefined; failed?: string | undefined }

export interface LyricCardProps {
  /** The lines: text (split at new lines) or a list. @tr Satırlar: metin (yeni satırlardan bölünür) ya da liste. */
  lines?: MaybeFn<string | readonly string[] | undefined>;
  /** Lines from a CueTrack or cues (march/captions), between `from` and `to`. @tr `from` ile `to` arasındaki CueTrack ya da ipuçlarından satırlar. */
  track?: MaybeFn<CueTrack | readonly Cue[] | undefined>;
  /** Start of the chosen range (seconds). @tr Seçilen aralığın başı (saniye). */
  from?: MaybeFn<number | undefined>;
  /** End of the chosen range (seconds). @tr Seçilen aralığın sonu (saniye). */
  to?: MaybeFn<number | undefined>;
  /** Song or episode title. @tr Şarkı ya da bölüm adı. */
  title?: MaybeFn<string | undefined>;
  /** Artist or speaker. @tr Sanatçı ya da konuşmacı. */
  artist?: MaybeFn<string | undefined>;
  /** Cover image URL: the thumbnail and (without `palette`) the colors. @tr Kapak resmi: küçük resim ve (`palette` yoksa) renkler. */
  cover?: MaybeFn<string | undefined>;
  /** Your colors (merged over the cover's). @tr Kendi renkleriniz (kapağınkilerin üstüne). */
  palette?: MaybeFn<Partial<CoverPalette> | undefined>;
  /** square (default), story (9:16) or wide (16:9). @tr square (varsayılan), story (9:16) ya da wide (16:9). */
  layout?: MaybeFn<LyricCardLayout | undefined>;
  /** Text alignment: start (default) or center. @tr Metin hizası: start (varsayılan) ya da center. */
  align?: MaybeFn<"start" | "center" | undefined>;
  /** Film grain (default true). @tr Film greni (varsayılan true). */
  grain?: MaybeFn<boolean | undefined>;
  /** Soft gradient in the accent color (default true). @tr Vurgu renginde yumuşak geçiş (varsayılan true). */
  gradient?: MaybeFn<boolean | undefined>;
  /** The opening quote mark: true (default "“"), false, or your own text. @tr Açılış tırnağı: true (varsayılan "“"), false ya da kendi metniniz. */
  quote?: MaybeFn<boolean | string | undefined>;
  /** A small line at the bottom (your app's name). @tr Altta küçük bir satır (uygulamanızın adı). */
  brand?: MaybeFn<string | undefined>;
  /** CSS font family for the card and the image (default: the page's). @tr Kart ve görüntü için yazı tipi (varsayılan: sayfanınki). */
  font?: MaybeFn<string | undefined>;
  /** Preview width (CSS length, default 20rem). @tr Önizleme genişliği (CSS uzunluğu, varsayılan 20rem). */
  width?: MaybeFn<string | undefined>;
  /** The Download button (default true). @tr İndir düğmesi (varsayılan true). */
  download?: boolean | undefined;
  /** The Share button where the browser can share files (default true). @tr Tarayıcı dosya paylaşabiliyorsa Paylaş düğmesi (varsayılan true). */
  share?: boolean | undefined;
  /** File name without extension (default from the title). @tr Uzantısız dosya adı (varsayılan başlıktan). */
  fileName?: MaybeFn<string | undefined>;
  /** Image options for Download / Share. @tr İndir / Paylaş için görüntü seçenekleri. */
  image?: LyricCardImageOptions | undefined;
  /** Lines rise in one after another; false (or reduced motion) shows them at once. Or `(lineEl, index) => void`. @tr Satırlar sırayla yükselir; false sabit; ya da kendi fonksiyonunuz. */
  motion?: MaybeFn<boolean | undefined> | ((el: HTMLElement, i: number) => void);
  /** Own texts: download, share, card (the image's accessible name), failed. @tr Kendi metinleriniz. */
  labels?: LyricCardLabels | undefined;
  /** Gets `{ toImage, palette }` once drawn. @tr Çizilince `{ toImage, palette }` alır. */
  onReady?: Handler<[handle: LyricCardHandle]> | undefined;
  /** Called with the image after Download or Share. @tr İndir ya da Paylaş'tan sonra görüntüyle çağrılır. */
  onExport?: Handler<[blob: Blob, how: "download" | "share"]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

/** The lines of `track` between `from` and `to` (cues that overlap the range). @tr Aralıkla örtüşen ipuçlarının satırları. */
export function linesFromCues(track: CueTrack | readonly Cue[] | null | undefined, from = 0, to = Infinity): string[] {
  const cues = (Array.isArray(track) ? track : (track as CueTrack | null | undefined)?.cues ?? []) as readonly Cue[];
  return cues.filter((c) => c.end > from && c.start < to).flatMap((c) => c.text.split("\n")).map((s) => s.trim()).filter(Boolean);
}

/** Break `text` into lines no wider than `max` (by words; a word longer than a line is cut). @tr Metni satırlara böler. */
export function wrapText(measure: (s: string) => number, text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= max) { line = next; continue; }
    if (line) out.push(line);
    if (measure(word) <= max) { line = word; continue; }
    let part = "";
    for (const ch of Array.from(word)) { if (part && measure(part + ch) > max) { out.push(part); part = ch; } else part += ch; }
    line = part;
  }
  if (line) out.push(line);
  return out;
}

// a seeded random (the grain looks the same in every export)
const seeded = (s: number) => (): number => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const alpha = (hex: string, a: number): string => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1] as string, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

/**
 * Draw the card on a 2D context of `w` × `h` pixels (what toImage() uses; for your own canvas too).
 * @tr Kartı `w` × `h` piksellik bir 2B bağlama çizer.
 */
export function drawLyricCard(ctx: CanvasRenderingContext2D, spec: LyricCardSpec, w: number, hgt: number): void {
  const p = spec.palette, u = Math.min(w, hgt) / 1080, font = spec.font || "system-ui, sans-serif";
  const pad = 96 * u, center = spec.align === "center";
  ctx.save();
  ctx.direction = spec.rtl ? "rtl" : "ltr";
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, hgt);
  if (spec.gradient !== false) {
    const g = ctx.createRadialGradient(w * 0.12, hgt * 0.08, 0, w * 0.12, hgt * 0.08, Math.max(w, hgt) * 0.95);
    g.addColorStop(0, alpha(p.accent, 0.55));
    g.addColorStop(0.55, alpha(p.accent, 0.12));
    g.addColorStop(1, alpha(p.accent, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, hgt);
    const shade = ctx.createLinearGradient(0, hgt * 0.55, 0, hgt);
    shade.addColorStop(0, alpha(p.bg, 0));
    shade.addColorStop(1, alpha(p.dark ? "#000000" : p.bg, p.dark ? 0.35 : 0.5));
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, hgt);
  }
  if (spec.grain !== false) {
    const rnd = seeded(7), n = Math.round((w * hgt) / 90), dot = Math.max(1, u * 1.6);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
      ctx.fillRect(rnd() * w, rnd() * hgt, dot, dot);
    }
  }
  // header: cover thumbnail, title, artist
  const thumb = 132 * u;
  let top = pad;
  const x0 = spec.rtl ? w - pad : pad;
  const dir = spec.rtl ? -1 : 1;
  ctx.textAlign = "start";
  ctx.textBaseline = "alphabetic";
  if (spec.cover || spec.title || spec.artist) {
    let tx = x0;
    if (spec.cover) {
      const cx0 = spec.rtl ? x0 - thumb : x0;
      ctx.save();
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") ctx.roundRect(cx0, top, thumb, thumb, 20 * u); else ctx.rect(cx0, top, thumb, thumb);
      ctx.clip();
      ctx.drawImage(spec.cover, cx0, top, thumb, thumb);
      ctx.restore();
      tx = x0 + dir * (thumb + 32 * u);
    }
    const maxW = w - pad * 2 - (spec.cover ? thumb + 32 * u : 0);
    ctx.fillStyle = p.fg;
    ctx.font = `700 ${42 * u}px ${font}`;
    const title = wrapText((s) => ctx.measureText(s).width, spec.title ?? "", maxW)[0] ?? "";
    ctx.fillText(title, tx, top + (spec.cover ? thumb / 2 - 6 * u : 42 * u));
    ctx.fillStyle = p.muted;
    ctx.font = `500 ${32 * u}px ${font}`;
    ctx.fillText(wrapText((s) => ctx.measureText(s).width, spec.artist ?? "", maxW)[0] ?? "", tx, top + (spec.cover ? thumb / 2 + 40 * u : 92 * u));
    top += (spec.cover ? thumb : 110 * u) + 64 * u;
  }
  // footer
  const footH = spec.brand ? 90 * u : 0;
  if (spec.brand) {
    ctx.fillStyle = p.accent;
    ctx.fillRect(center ? w / 2 - 28 * u : spec.rtl ? w - pad - 56 * u : pad, hgt - pad - 54 * u, 56 * u, 6 * u);
    ctx.fillStyle = p.muted;
    ctx.font = `600 ${28 * u}px ${font}`;
    ctx.textAlign = center ? "center" : "start";
    ctx.fillText(spec.brand, center ? w / 2 : x0, hgt - pad);
    ctx.textAlign = "start";
  }
  // the quote mark
  const q = spec.quote ?? "“";
  if (q) {
    ctx.fillStyle = p.accent;
    ctx.font = `800 ${220 * u}px Georgia, "Times New Roman", serif`;
    ctx.textAlign = center ? "center" : "start";
    ctx.fillText(q, center ? w / 2 : x0, top + 150 * u);
    top += 120 * u;
  }
  // the lines: the largest size that fits
  const boxW = w - pad * 2, boxH = hgt - top - pad - footH;
  let size = (spec.layout === "story" ? 96 : spec.layout === "wide" ? 80 : 84) * u;
  let rows: string[][] = [];
  for (; size > 22 * u; size -= 4 * u) {
    ctx.font = `700 ${size}px ${font}`;
    rows = spec.lines.map((l) => wrapText((s) => ctx.measureText(s).width, l, boxW));
    const lines = rows.reduce((n, r) => n + r.length, 0);
    if (lines * size * 1.2 + (rows.length - 1) * size * 0.35 <= boxH) break;
  }
  ctx.fillStyle = p.fg;
  ctx.textAlign = center ? "center" : "start";
  ctx.textBaseline = "top";
  let y = top + 8 * u;
  for (const r of rows) {
    for (const line of r) { ctx.fillText(line, center ? w / 2 : x0, y); y += size * 1.2; }
    y += size * 0.35;
  }
  ctx.restore();
}

const loadImage = (src: string): Promise<HTMLImageElement | null> => new Promise((done) => {
  const Img = globalThis.Image;
  if (!Img || !src) { done(null); return; }
  const img = new Img();
  img.crossOrigin = "anonymous";
  img.decoding = "async";
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = src;
});

/**
 * The card as an image: draws `spec` on a canvas and returns a Blob. A cover from another origin without CORS is
 * left out (it would block the export).
 * @tr Kartı tuvale çizip Blob döndürür.
 */
export async function lyricCardImage(spec: Omit<LyricCardSpec, "cover"> & { cover?: string | CanvasImageSource | null | undefined }, o: LyricCardImageOptions = {}): Promise<Blob> {
  const [bw, bh] = LYRIC_CARD_SIZES[spec.layout] ?? LYRIC_CARD_SIZES.square;
  const k = Math.max(0.1, o.scale ?? 1), w = Math.round(bw * k), hh = Math.round(bh * k);
  const canvas = globalThis.document.createElement("canvas");
  canvas.width = w; canvas.height = hh;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw merr("M5009", globalThis.__MARCH_DEV__ !== false && "LyricCard has no 2D canvas to draw the image on. Fix: export the card in a browser (canvas 2D)");
  await (globalThis.document as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
  const cover = typeof spec.cover === "string" ? await loadImage(spec.cover) : spec.cover ?? null;
  const out = (s: LyricCardSpec): Promise<Blob> => {
    ctx.clearRect(0, 0, w, hh);
    drawLyricCard(ctx, s, w, hh);
    return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(merr("M5010", globalThis.__MARCH_DEV__ !== false && "the canvas gave no image. Fix: use a type the browser can encode (image/png), and covers from this origin or with CORS"))), o.type ?? "image/png", o.quality));
  };
  try { return await out({ ...spec, cover }); } catch (e) {
    if (!cover) throw e;
    return out({ ...spec, cover: null }); // a tainted canvas (cover without CORS): export without it
  }
}

/**
 * `<LyricCard lines={"First line\nSecond line"} title="Song" artist="Band" cover="/cover.jpg" />`,
 * `<LyricCard track={track} from={42} to={51} layout="story" />`.
 */
export function LyricCard(props: LyricCardProps): Element {
  const L = (): LyricCardLabels => props.labels ?? {};
  const fromCover = signal<CoverPalette | null>(null);
  effect(() => {
    const c = val(props.cover);
    fromCover.set(null);
    if (c) void coverPalette(c).then((p) => { if (untrack(() => val(props.cover)) === c) fromCover.set(p); });
  });
  const palette = computed<CoverPalette>(() => ({ ...FALLBACK_PALETTE, ...(fromCover() ?? {}), ...(val(props.palette) ?? {}) }));
  const lines = computed<string[]>(() => {
    const given = val(props.lines);
    if (given != null) return (typeof given === "string" ? given.split("\n") : [...given]).map((s) => s.trim()).filter(Boolean);
    return linesFromCues(val(props.track), val(props.from) ?? 0, val(props.to) ?? Infinity);
  });
  const layout = (): LyricCardLayout => val(props.layout) ?? "square";
  const quote = (): string => { const q = val(props.quote); return q === false ? "" : typeof q === "string" ? q : "“"; };
  const length = computed(() => lines().join(" ").length);

  let root!: HTMLElement;
  const fontOf = (): string => val(props.font) || (root?.isConnected ? globalThis.getComputedStyle?.(root).fontFamily : "") || "";
  const spec = (): LyricCardSpec => untrack(() => ({
    lines: lines(), title: val(props.title), artist: val(props.artist), palette: palette(), layout: layout(), align: val(props.align) ?? "start",
    grain: val(props.grain) !== false, gradient: val(props.gradient) !== false, quote: quote(), brand: val(props.brand), font: fontOf(),
    rtl: !!root?.closest?.('[dir="rtl"]'),
  }));
  const toImage = (o?: LyricCardImageOptions): Promise<Blob> => lyricCardImage({ ...spec(), cover: untrack(() => val(props.cover)) }, { ...props.image, ...o });
  const fileName = (): string => `${(val(props.fileName) ?? (val(props.title) || "lyrics")).replace(/[\\/:*?"<>|]+/g, "").trim() || "lyrics"}`;
  const ext = (): string => ({ "image/jpeg": "jpg", "image/webp": "webp" } as Record<string, string>)[props.image?.type ?? ""] ?? "png";

  const busy = signal<"download" | "share" | null>(null);
  const save = async (): Promise<void> => {
    busy.set("download");
    try {
      const blob = await toImage();
      const url = URL.createObjectURL(blob);
      const a = h("a", { href: url, download: `${fileName()}.${ext()}`, hidden: true }) as HTMLAnchorElement;
      root.appendChild(a);
      a.click();
      a.remove();
      later(() => URL.revokeObjectURL(url), 1000);
      props.onExport?.(blob, "download");
    } finally { busy.set(null); }
  };
  const nav = globalThis.navigator as Navigator & { canShare?: (d: unknown) => boolean };
  const canShare = (): boolean => props.share !== false && typeof nav?.share === "function" && typeof nav.canShare === "function" && typeof globalThis.File === "function";
  const share = async (): Promise<void> => {
    busy.set("share");
    try {
      const blob = await toImage();
      const file = new File([blob], `${fileName()}.${ext()}`, { type: blob.type });
      if (!nav.canShare?.({ files: [file] })) { props.onExport?.(blob, "share"); return; }
      await nav.share({ files: [file], ...(val(props.title) ? { title: val(props.title) } : {}) } as ShareData);
      props.onExport?.(blob, "share");
    } catch { /* closed */ } finally { busy.set(null); }
  };

  // the preview
  const noise = uid("m-lyric-noise");
  const lineEls = (): unknown => lines().map((l) => h("p", { class: "m-lyric-line" }, l));
  const textBox = h("div", { class: "m-lyric-lines" }, lineEls) as HTMLElement;
  const card = h("figure", {
    class: () => cx("m-lyric-card", `m-lyric-${layout()}`, val(props.align) === "center" && "is-center", palette().dark ? "is-dark" : "is-light",
      length() > 160 ? "is-long" : length() > 70 ? "is-mid" : "is-short", val(props.gradient) !== false && "is-gradient"),
    style: () => ({ ...paletteVars(palette()), ...(val(props.font) ? { "font-family": val(props.font) } : {}) }),
    role: "img", "aria-label": () => `${L().card ?? t`Lyric card`}: ${lines().join(" / ")}${val(props.title) ? ` — ${val(props.title)}` : ""}${val(props.artist) ? `, ${val(props.artist)}` : ""}`,
  },
  () => (val(props.grain) !== false ? h("svg", { class: "m-lyric-grain", "aria-hidden": "true", focusable: "false" },
    h("filter", { id: noise }, h("feTurbulence", { type: "fractalNoise", baseFrequency: "0.9", numOctaves: "2", stitchTiles: "stitch" }), h("feColorMatrix", { type: "saturate", values: "0" })),
    h("rect", { width: "100%", height: "100%", filter: `url(#${noise})` })) : null),
  h("div", { class: "m-lyric-inner", "aria-hidden": "true" },
    () => (val(props.cover) || val(props.title) || val(props.artist) ? h("header", { class: "m-lyric-head" },
      () => (val(props.cover) ? h(Picture, { src: () => val(props.cover), alt: "", class: "m-lyric-cover", fit: "cover" }) : null),
      h("span", { class: "m-lyric-meta" }, h("b", { class: "m-lyric-title" }, () => val(props.title) ?? ""), h("span", { class: "m-lyric-artist" }, () => val(props.artist) ?? ""))) : null),
    () => (quote() ? h("span", { class: "m-lyric-quote" }, quote()) : null),
    textBox,
    () => (val(props.brand) ? h("footer", { class: "m-lyric-brand" }, val(props.brand)) : null)));

  // lines rise in when they change
  effect(() => {
    lines();
    queueMicrotask(() => {
      const m = props.motion;
      const els = [...textBox.querySelectorAll<HTMLElement>(".m-lyric-line")];
      if (typeof m === "function" && m.length) { els.forEach((el, i) => (m as (el: HTMLElement, i: number) => void)(el, i)); return; }
      if (!textBox.isConnected || untrack(() => still(m as MaybeFn<boolean | undefined>))) return;
      els.forEach((el, i) => play(el, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: 70 * i, easing: "expo", fill: "backwards" }));
    });
  });

  const actions = props.download === false && !canShare() ? null : h("div", { class: "m-lyric-actions" },
    props.download !== false ? h(Button, { class: "m-lyric-download", size: "sm", variant: "secondary", icon: downloadIcon, loading: () => busy() === "download", onClick: save }, () => L().download ?? t`Download`) : null,
    canShare() ? h(Button, { class: "m-lyric-share", size: "sm", variant: "primary", icon: shareIcon, loading: () => busy() === "share", onClick: share }, () => L().share ?? t`Share`) : null);

  root = h("div", { ...rest(props, OWN), class: () => cx("m-lyric", val(props.class)), style: () => ({ "--m-lyric-w": val(props.width) ?? "20rem" }) }, card, actions) as HTMLElement;
  const handle: LyricCardHandle = { toImage, palette };
  if (props.onReady) queueMicrotask(() => props.onReady?.(handle));
  return root;
}

const OWN = ["lines", "track", "from", "to", "title", "artist", "cover", "palette", "layout", "align", "grain", "gradient", "quote", "brand", "font", "width", "download", "share", "fileName", "image", "motion", "labels", "onReady", "onExport", "class"];
