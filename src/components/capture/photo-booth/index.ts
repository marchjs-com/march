// PhotoBooth (march/capture): an event photo booth. One press starts a session: `shots` photos (1–6), each after a
// CountdownOverlay (ring, flash, a rotating "pose!" prompt), each flying from the viewfinder into its slot of the strip
// beside it (compositor only). The strip is drawn on a canvas (layout strip / grid / polaroid, a frame theme, a caption
// with the title and the date, the chosen filter) and develops like an instant photo when the session ends; Retake,
// Download, Share and Edit follow. Source: the camera (started by the first press), the "demo" scene, a MediaStream, a
// <video> or a <canvas>; a blocked / refused / missing camera shows statusMessage() and "Use demo". Kiosk mode resets
// itself after `resetAfter` idle seconds. Space starts, Escape cancels.
import "./photo-booth.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, later, setStyle, on, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { cameraStream, statusMessage, drawFrame, type CameraStream, type CaptureStatus } from "../../../capture/core.ts";
import { cameraFilters, type CameraFilter } from "../../../capture/filters.ts";
import { Button, type ButtonHref } from "../../actions/button/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { CaptureButton } from "../capture-button/index.ts";
import { CountdownOverlay, countdown, type CountdownAnimation } from "../countdown-overlay/index.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import { download as downloadIcon } from "../../../icons/glyphs/download.ts";
import { edit as editIcon } from "../../../icons/glyphs/edit.ts";
import type { ColorToken } from "../../../theme/colors.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where the picture comes from. @tr Görüntünün geldiği yer. */
export type BoothSource = "camera" | "demo" | MediaStream | HTMLVideoElement | HTMLCanvasElement;
/** How the photos sit on the print. @tr Fotoğrafların baskıda nasıl durduğu. */
export type BoothLayout = "strip" | "grid" | "polaroid";
/** The built-in frame themes. @tr Yerleşik çerçeve temaları. */
export type BoothFrameName = "classic" | "night" | "confetti" | "hadi";

/** A frame theme drawn on the print. @tr Baskıya çizilen bir çerçeve teması. */
export interface BoothFrame {
  /** Paper colour, or colours of a top-to-bottom gradient. @tr Kâğıt rengi ya da yukarıdan aşağı bir gradyanın renkleri. */
  paper: string | readonly string[];
  /** Caption colour. @tr Alt yazı rengi. */
  ink: string;
  /** Date colour (default: ink). @tr Tarih rengi (varsayılan: ink). */
  muted?: string | undefined;
  /** Border colours around the photos, one per photo in turn. @tr Fotoğrafların çevresindeki kenar renkleri, sırayla her fotoğrafa bir tane. */
  edges?: readonly string[] | undefined;
  /** Border width in print pixels. @tr Kenar kalınlığı, baskı pikseliyle. */
  edgeWidth?: number | undefined;
  /** Caption font family. @tr Alt yazının yazı tipi ailesi. */
  font?: string | undefined;
  /** Draw on the paper before the photos (stars, confetti); `rand` is seeded, so a print redraws the same. @tr Fotoğraflardan önce kâğıda çiz (yıldız, konfeti); `rand` tohumludur, baskı aynı çizilir. */
  decorate?: ((ctx: CanvasRenderingContext2D, width: number, height: number, rand: () => number) => void) | undefined;
}

/** A box on the print. @tr Baskıda bir kutu. */
export interface BoothRect { x: number; y: number; w: number; h: number }

/** The print's size and where each photo and the caption go. @tr Baskının boyutu, her fotoğrafın ve alt yazının yeri. */
export function stripGeometry(layout: BoothLayout, count: number): { w: number; h: number; cells: BoothRect[]; caption: BoothRect } {
  const n = clamp(Math.round(count), 1, 6), poly = layout === "polaroid";
  const cols = layout !== "strip" && n > 1 ? 2 : 1, rows = Math.ceil(n / cols);
  const cw = layout === "strip" ? 560 : poly ? 420 : 480, ch = poly ? cw : Math.round((cw * 3) / 4);
  const pad = poly ? 40 : 36, gap = poly ? 14 : 20, foot = poly ? 210 : 150;
  const w = pad * 2 + cols * cw + (cols - 1) * gap, hh = pad + rows * ch + (rows - 1) * gap + foot;
  const cells = Array.from({ length: n }, (_, i) => {
    const alone = cols === 2 && i === n - 1 && n % 2 === 1;
    return { x: alone ? (w - cw) / 2 : pad + (i % cols) * (cw + gap), y: pad + Math.floor(i / cols) * (ch + gap), w: cw, h: ch };
  });
  return { w, h: hh, cells, caption: { x: pad, y: hh - foot, w: w - pad * 2, h: foot } };
}

// a small seeded random (the decoration of a print stays put when it is redrawn)
const seeded = (seed: number) => (): number => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

/** HADİ's four brand colours read from the theme (`--m-brand-orange|blue|green|purple`). @tr Temadan okunan HADİ'nin dört marka rengi (`--m-brand-orange|blue|green|purple`). */
export function brandColors(el?: Element | null): [string, string, string, string] {
  let cs: CSSStyleDeclaration | null = null;
  try { cs = globalThis.getComputedStyle?.(el ?? globalThis.document.documentElement) ?? null; } catch { /* detached */ }
  const read = (k: string, d: string): string => String(cs?.getPropertyValue?.(`--m-brand-${k}`) ?? "").trim() || d;
  return [read("orange", "#F2801F"), read("blue", "#1D9AD6"), read("green", "#78BE3A"), read("purple", "#A3338C")];
}

const CONFETTI = ["#ff5a5f", "#ffb400", "#00a699", "#7b61ff", "#ff7ac6", "#3a8bff"];

/** A built-in frame theme (`el` is where the theme's brand colours are read). @tr Yerleşik bir çerçeve teması (`el` temanın marka renklerinin okunduğu yer). */
export function boothFrame(name: BoothFrameName, el?: Element | null): BoothFrame {
  if (name === "night") return {
    paper: ["#0b1030", "#1d1747", "#2a1a52"], ink: "#f5f2ff", muted: "#b8b2e8", edges: ["#ffffff"], edgeWidth: 4,
    decorate: (ctx, w, hh, r) => {
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(255,255,255,${(0.3 + r() * 0.65).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(r() * w, r() * hh, 0.5 + r() * 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#ffe7a3";
      for (let i = 0; i < 12; i++) {
        const x = r() * w, y = r() * hh, s = 5 + r() * 9;
        ctx.beginPath(); ctx.moveTo(x, y - s); ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
        ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
      }
    },
  };
  if (name === "confetti") return {
    paper: "#fff8ee", ink: "#2b2233", muted: "#7a6e80", edges: ["#ffffff"], edgeWidth: 6,
    decorate: (ctx, w, hh, r) => {
      for (let i = 0; i < 130; i++) {
        ctx.save(); ctx.translate(r() * w, r() * hh); ctx.rotate(r() * Math.PI);
        ctx.fillStyle = CONFETTI[i % CONFETTI.length]!;
        if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, 4 + r() * 3, 0, Math.PI * 2); ctx.fill(); } else ctx.fillRect(-8, -3, 16, 6);
        ctx.restore();
      }
    },
  };
  if (name === "hadi") {
    const c = brandColors(el);
    return {
      paper: "#ffffff", ink: "#14181F", muted: "#5b6270", edges: c, edgeWidth: 10,
      decorate: (ctx, w, hh) => { c.forEach((col, i) => { ctx.fillStyle = col; ctx.fillRect((w / 4) * i, hh - 16, w / 4 + 1, 16); ctx.fillRect((w / 4) * i, 0, w / 4 + 1, 8); }); },
    };
  }
  return { paper: "#ffffff", ink: "#1b1b1f", muted: "#6b6f78", edges: ["#e6e6ec"], edgeWidth: 2 };
}

/** What drawStrip draws. @tr drawStrip'in çizdikleri. */
export interface StripOptions {
  layout?: BoothLayout | undefined;
  /** Number of slots (default: the shots given); missing shots are drawn as empty slots. @tr Yuva sayısı (varsayılan: verilen kareler); eksik kareler boş yuva çizilir. */
  count?: number | undefined;
  frame?: BoothFrameName | BoothFrame | undefined;
  filter?: CameraFilter | null | undefined;
  title?: string | undefined;
  date?: string | undefined;
  /** Where the theme's colours are read. @tr Temanın renklerinin okunduğu yer. */
  el?: Element | null | undefined;
}

type Shot = HTMLCanvasElement | HTMLImageElement | ImageBitmap;
const sizeOf = (s: Shot): [number, number] => [(s as HTMLImageElement).naturalWidth || s.width, (s as HTMLImageElement).naturalHeight || s.height];

// one photo, cover-cropped into its cell, with the filter (a CSS filter, or a canvas `apply` on its own cell)
function photo(ctx: CanvasRenderingContext2D, img: Shot, c: BoothRect, f: CameraFilter | null | undefined): void {
  const [sw, sh] = sizeOf(img);
  if (!sw || !sh) return;
  const k = Math.max(c.w / sw, c.h / sh), cw = c.w / k, ch = c.h / k, sx = (sw - cw) / 2, sy = (sh - ch) / 2;
  if (f?.apply) {
    const tmp = globalThis.document.createElement("canvas");
    tmp.width = c.w; tmp.height = c.h;
    const tc = tmp.getContext?.("2d");
    if (tc) {
      if (f.css) tc.filter = f.css;
      tc.drawImage(img, sx, sy, cw, ch, 0, 0, c.w, c.h);
      tc.filter = "none"; f.apply(tc, c.w, c.h);
      ctx.drawImage(tmp, c.x, c.y);
      return;
    }
  }
  ctx.save();
  if (f?.css) ctx.filter = f.css;
  ctx.drawImage(img, sx, sy, cw, ch, c.x, c.y, c.w, c.h);
  ctx.restore();
}

/** Draw the print (paper, frame, photos, caption) into a canvas. @tr Baskıyı (kâğıt, çerçeve, fotoğraflar, alt yazı) bir tuvale çiz. */
export function drawStrip(canvas: HTMLCanvasElement, shots: readonly Shot[], o: StripOptions = {}): HTMLCanvasElement {
  const layout = o.layout ?? "strip", g = stripGeometry(layout, o.count ?? Math.max(1, shots.length));
  canvas.width = g.w; canvas.height = g.h;
  const ctx = canvas.getContext?.("2d");
  if (!ctx) return canvas;
  const f = typeof o.frame === "object" && o.frame ? o.frame : boothFrame((o.frame as BoothFrameName | undefined) ?? "classic", o.el);
  if (typeof f.paper === "string") ctx.fillStyle = f.paper;
  else {
    const gr = ctx.createLinearGradient(0, 0, 0, g.h);
    f.paper.forEach((col, i) => gr.addColorStop(i / Math.max(1, f.paper.length - 1), col));
    ctx.fillStyle = gr;
  }
  ctx.fillRect(0, 0, g.w, g.h);
  f.decorate?.(ctx, g.w, g.h, seeded(g.cells.length * 7919 + g.h));
  const ew = f.edgeWidth ?? 0, edges = f.edges ?? [];
  g.cells.forEach((c, i) => {
    if (ew && edges.length) { ctx.fillStyle = edges[i % edges.length]!; ctx.fillRect(c.x - ew, c.y - ew, c.w + ew * 2, c.h + ew * 2); }
    const shot = shots[i];
    if (shot) photo(ctx, shot, c, o.filter);
    else { ctx.fillStyle = "rgba(128,128,140,0.22)"; ctx.fillRect(c.x, c.y, c.w, c.h); }
  });
  const font = f.font ?? (layout === "polaroid" ? "Georgia, 'Times New Roman', serif" : "system-ui, -apple-system, 'Segoe UI', sans-serif");
  const fit = (text: string, size: number, weight: string): void => {
    let s = size;
    ctx.font = `${weight} ${s}px ${font}`;
    while (s > 12 && ctx.measureText(text).width > g.caption.w) { s -= 2; ctx.font = `${weight} ${s}px ${font}`; }
  };
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const mid = g.caption.y + g.caption.h / 2;
  if (o.title) { fit(o.title, layout === "polaroid" ? 54 : 46, layout === "polaroid" ? "italic 700" : "800"); ctx.fillStyle = f.ink; ctx.fillText(o.title, g.w / 2, o.date ? mid - 20 : mid); }
  if (o.date) { fit(o.date, 26, "500"); ctx.fillStyle = f.muted ?? f.ink; ctx.fillText(o.date, g.w / 2, o.title ? mid + 30 : mid); }
  return canvas;
}

const toBlob = (c: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> =>
  new Promise((res) => { try { if (c.toBlob) c.toBlob((b) => res(b), type, quality); else res(null); } catch { res(null); } });

/** Control a booth from outside (a hardware button, a remote). @tr Kabini dışarıdan yönet (bir donanım düğmesi, bir kumanda). */
export interface PhotoBoothApi {
  /** Start a session (starts the camera first if needed). @tr Bir oturum başlat (gerekirse önce kamerayı başlatır). */
  start(): Promise<void>;
  /** Stop the session and clear the photos. @tr Oturumu durdur ve fotoğrafları temizle. */
  reset(): void;
}

/** Texts of the booth (defaults are the translated ones). @tr Kabinin metinleri (varsayılanlar çevrilmiş olanlar). */
export interface PhotoBoothLabels {
  region?: string; start?: string; retake?: string; download?: string; share?: string; edit?: string; useDemo?: string;
  idle?: string; done?: string; filters?: string; print?: string;
  photoOf?: (index: number, total: number) => string;
}

export interface PhotoBoothProps {
  /** "camera" (default; asked on the first press), "demo" (an animated stand-in scene), a MediaStream, a <video> or a <canvas>. @tr "camera" (varsayılan; ilk basışta sorulur), "demo" (hareketli yedek sahne), bir MediaStream, bir <video> ya da bir <canvas>. */
  source?: MaybeFn<BoothSource | undefined>;
  /** Photos per session, 1–6. Default 4. @tr Oturum başına fotoğraf, 1–6. Varsayılan 4. */
  shots?: MaybeFn<number | undefined>;
  /** Seconds counted down before each photo (0 = none). Default 3. @tr Her fotoğraftan önce geri sayılan saniye (0 = yok). Varsayılan 3. */
  countdown?: MaybeFn<number | undefined>;
  /** ms of pause after each photo. Default 900. @tr Her fotoğraftan sonraki ara, ms. Varsayılan 900. */
  interval?: MaybeFn<number | undefined>;
  /** "strip" (default: a vertical strip), "grid" (2 columns) or "polaroid" (square photos, a wide bottom edge). @tr "strip" (varsayılan: dikey şerit), "grid" (2 sütun) ya da "polaroid" (kare fotoğraflar, geniş alt kenar). */
  layout?: MaybeFn<BoothLayout | undefined>;
  /** Frame theme: "classic" (default, white), "night" (dark with stars), "confetti", "hadi" (the four brand colours from the theme) or your own BoothFrame. @tr Çerçeve teması: "classic" (varsayılan, beyaz), "night" (yıldızlı koyu), "confetti", "hadi" (temadan dört marka rengi) ya da kendi BoothFrame'in. */
  frame?: MaybeFn<BoothFrameName | BoothFrame | undefined>;
  /** Caption title on the print; false = none. Default "HADİ". @tr Baskıdaki alt yazı başlığı; false = yok. Varsayılan "HADİ". */
  title?: MaybeFn<string | false | undefined>;
  /** Date on the print (formatted in the page's locale); false = none. Default today. @tr Baskıdaki tarih (sayfanın diline göre biçimlenir); false = yok. Varsayılan bugün. */
  date?: MaybeFn<Date | number | string | false | undefined>;
  /** How the date is written (Intl options). Default day month year. @tr Tarihin nasıl yazıldığı (Intl seçenekleri). Varsayılan gün ay yıl. */
  dateFormat?: Intl.DateTimeFormatOptions | undefined;
  /** The looks to choose from. Default cameraFilters() (march/capture/filters). @tr Seçilebilecek görünümler. Varsayılan cameraFilters() (march/capture/filters). */
  filters?: readonly CameraFilter[] | undefined;
  /** The look in use (its id); a signal keeps it in step. Default the first filter. @tr Kullanılan görünüm (kimliği); bir sinyal onu eşit tutar. Varsayılan ilk filtre. */
  filter?: MaybeFn<string | undefined>;
  /** Called when a look is chosen. @tr Bir görünüm seçildiğinde çağrılır. */
  onFilterChange?: Handler<[id: string]> | undefined;
  /** The filter row with live thumbnails. Default true. @tr Canlı küçük resimli filtre satırı. Varsayılan true. */
  filterChooser?: boolean | undefined;
  /** Prompts shown with the countdown, in turn ("Pose!", "Big smile!" …); false = none. @tr Geri sayımla sırayla gösterilen çağrılar ("Poz ver!", "Kocaman gülümse!" …); false = yok. */
  prompts?: readonly string[] | false | undefined;
  /** Mirror the preview and the photos (a selfie as people see themselves). Default true. @tr Önizlemeyi ve fotoğrafları aynala (insanların kendini gördüğü gibi). Varsayılan true. */
  mirror?: MaybeFn<boolean | undefined>;
  /** The tick ring of the countdown. Default true. @tr Geri sayımın çentik halkası. Varsayılan true. */
  ring?: boolean | undefined;
  /** The white flash at each photo. Default true. @tr Her fotoğrafta beyaz flaş. Varsayılan true. */
  flash?: boolean | undefined;
  /** How each countdown number comes in (CountdownOverlay `animation`). Default "pop". @tr Geri sayım sayılarının nasıl geldiği (CountdownOverlay `animation`). Varsayılan "pop". */
  countdownAnimation?: CountdownAnimation | undefined;
  /** The strip beside the viewfinder (the print is still made). Default true. @tr Vizörün yanındaki şerit (baskı yine yapılır). Varsayılan true. */
  strip?: boolean | undefined;
  /** Each photo flies into its slot. Default true. @tr Her fotoğraf yuvasına uçar. Varsayılan true. */
  fly?: boolean | undefined;
  /** How the finished print appears: "fade" (default: develops like an instant photo), "print" (slides out of a slot) or false. @tr Bitmiş baskının nasıl göründüğü: "fade" (varsayılan: şipşak fotoğraf gibi belirir), "print" (bir yarıktan kayarak çıkar) ya da false. */
  develop?: "fade" | "print" | false | undefined;
  /** The paper look of the print (shadow, gloss, a slight tilt). Default true. @tr Baskının kâğıt görünümü (gölge, parlaklık, hafif eğim). Varsayılan true. */
  paper?: boolean | undefined;
  /** The "2 / 4" badge on the viewfinder. Default true. @tr Vizördeki "2 / 4" rozeti. Varsayılan true. */
  counter?: boolean | undefined;
  /** The start button: true (CaptureButton, default), false (start with Space or the api) or your own node. @tr Başlat düğmesi: true (CaptureButton, varsayılan), false (Boşluk ya da api ile başlat) ya da kendi düğümün. */
  captureButton?: unknown;
  /** Colour token of the start button. @tr Başlat düğmesinin renk belirteci. */
  color?: ColorToken | undefined;
  /** The Retake button after a session. Default true. @tr Oturumdan sonra Yeniden çek düğmesi. Varsayılan true. */
  retakeButton?: boolean | undefined;
  /** The Download button. Default true. @tr İndir düğmesi. Varsayılan true. */
  downloadButton?: boolean | undefined;
  /** The Share button (where the browser can share files, or with onShare). Default true. @tr Paylaş düğmesi (tarayıcı dosya paylaşabiliyorsa ya da onShare ile). Varsayılan true. */
  shareButton?: boolean | undefined;
  /** File name of the download and the shared file. Default "photo-booth.jpg". @tr İndirilen ve paylaşılan dosyanın adı. Varsayılan "photo-booth.jpg". */
  fileName?: string | undefined;
  /** "image/jpeg" (default), "image/png" or "image/webp". @tr "image/jpeg" (varsayılan), "image/png" ya da "image/webp". */
  type?: string | undefined;
  /** jpeg / webp quality 0–1. Default 0.92. @tr jpeg / webp kalitesi 0–1. Varsayılan 0,92. */
  quality?: number | undefined;
  /** Kiosk: bigger targets, Space anywhere on the page starts, and it resets itself after `resetAfter` idle seconds. @tr Kiosk: daha büyük hedefler, sayfanın her yerinde Boşluk başlatır ve `resetAfter` saniye boşta kalınca kendini sıfırlar. */
  kiosk?: MaybeFn<boolean | undefined>;
  /** Idle seconds before a kiosk resets (0 = never). Default 30. @tr Kioskun sıfırlanmadan önce boşta beklediği saniye (0 = asla). Varsayılan 30. */
  resetAfter?: MaybeFn<number | undefined>;
  /** The print is ready: the image and each photo (filter applied). @tr Baskı hazır: görüntü ve her fotoğraf (filtre uygulanmış). */
  onDone?: Handler<[image: Blob | null, shots: (Blob | null)[]]> | undefined;
  /** Each photo as it is taken (index from 0, the unfiltered frame). @tr Her fotoğraf çekildikçe (0'dan sıra, filtresiz kare). */
  onShot?: Handler<[index: number, frame: HTMLCanvasElement]> | undefined;
  /** Share pressed (also called where the browser cannot share files). @tr Paylaş'a basıldı (tarayıcı dosya paylaşamasa da çağrılır). */
  onShare?: Handler<[image: Blob]> | undefined;
  /** Shows an Edit button: hands the print to an editor. @tr Düzenle düğmesini gösterir: baskıyı bir düzenleyiciye verir. */
  onEdit?: Handler<[file: Blob, meta: { shots: number; layout: BoothLayout; filter: string }]> | undefined;
  /** Called when the booth goes back to its start (Retake, kiosk timeout, Escape). @tr Kabin başa döndüğünde çağrılır (Yeniden çek, kiosk zaman aşımı, Escape). */
  onReset?: Handler<[]> | undefined;
  /** Gets the booth's controls (start, reset). @tr Kabinin denetimlerini alır (start, reset). */
  api?: ((booth: PhotoBoothApi) => void) | undefined;
  /** false / "none": no flying, developing, popping or flashing (reduced motion does the same). @tr false / "none": uçma, belirme, zıplama ya da flaş yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: PhotoBoothLabels | undefined;
  /** Extra class on the booth. @tr Kabine eklenen sınıf. */
  class?: ClassProp;
}

const OFF: readonly CaptureStatus[] = ["blocked", "denied", "unsupported", "error"];
const defaultPrompts = (): string[] => [t`Pose!`, t`Big smile!`, t`Silly face!`, t`Strike a pose!`, t`Look surprised!`, t`Say HADİ!`];

/** `<PhotoBooth source="demo" shots={4} layout="strip" frame="hadi" title="HADİ Fest" onDone={(img) => save(img)} />` */
export function PhotoBooth(props: PhotoBoothProps): Element {
  const L = (): PhotoBoothLabels => props.labels ?? {};
  const total = (): number => clamp(Math.round(val(props.shots) ?? 4), 1, 6);
  const layout = (): BoothLayout => val(props.layout) ?? "strip";
  const mirror = (): boolean => val(props.mirror) !== false;
  const filters = (): readonly CameraFilter[] => props.filters ?? cameraFilters();
  const filterId = signal<string>(untrack(() => val(props.filter) ?? filters()[0]?.id ?? "none"));
  effect(() => { const f = val(props.filter); if (f != null) filterId.set(f); });
  const filter = (): CameraFilter | null => filters().find((f) => f.id === filterId()) ?? null;
  const phase = signal<"idle" | "shooting" | "done">("idle");
  const count = signal<number | null>(null), index = signal(0), prompt = signal(""), announce = signal("");
  const shots = signal<HTMLCanvasElement[]>([]), landed = signal(0);
  const result = signal<Blob | null>(null), url = signal<string | null>(null);
  const status = signal<CaptureStatus>("idle"), message = signal("");
  const demo = signal(false), stream = signal<MediaStream | null>(null), shown = signal<HTMLElement | null>(null);
  const born = new Date();
  let feed: HTMLVideoElement | HTMLCanvasElement | null = null, cam: CameraStream | null = null;
  let root!: HTMLElement, view!: HTMLElement, video!: HTMLVideoElement, fly!: HTMLElement, slot: HTMLElement | null = null;
  const print = globalThis.document.createElement("canvas");
  print.className = "m-booth-strip";
  let abort: AbortController | null = null, idle: ReturnType<typeof setTimeout> | null = null, sessions = 0;
  const flights: Promise<void>[] = [];
  const type = (): string => props.type ?? "image/jpeg", quality = (): number => props.quality ?? 0.92;

  // the source: camera (not started until a press), demo scene, a stream, a <video> or a <canvas>
  const demoLib = signal<typeof import("../../../capture/demo.ts") | null>(null);
  effect(() => {
    const s: BoothSource = demo() ? "demo" : val(props.source) ?? "camera";
    // the drawn stand-in loads only when it is used (its scenes are march/vfx/demo)
    const lib = s === "demo" ? demoLib() : null;
    if (s === "demo" && !lib) { void import("../../../capture/demo.ts").then((m) => demoLib.set(m)); return; }
    untrack(() => {
      cam = null; feed = null; shown.set(null); stream.set(null);
      if (s === "camera") { cam = cameraStream({ facing: "user" }); feed = video; status.set("idle"); message.set(""); return; }
      status.set("live"); message.set("");
      if (s === "demo") {
        const d = lib!.demoSource({ width: 1280, height: 960 });
        feed = d.canvas; stream.set(d.stream); if (!d.stream) shown.set(d.canvas);
        return;
      }
      if (typeof (s as MediaStream).getTracks === "function") { feed = video; stream.set(s as MediaStream); return; }
      const el = s as HTMLVideoElement | HTMLCanvasElement;
      feed = el;
      const own = (el as HTMLVideoElement).srcObject as MediaStream | null | undefined;
      const cap = (el as HTMLCanvasElement & { captureStream?(fps?: number): MediaStream }).captureStream;
      let st: MediaStream | null = own && typeof own.getTracks === "function" ? own : null;
      try { if (!st && typeof cap === "function") st = cap.call(el, 30); } catch { st = null; }
      stream.set(st); if (!st) shown.set(el);
    });
  });
  effect(() => {
    const s = stream();
    if (!video) return;
    video.srcObject = s;
    if (s) void video.play?.()?.catch?.(() => {});
  });
  // the preview's look: the filter as CSS (GPU, free), mirrored like a mirror
  const look = (): Record<string, string | null> => ({ filter: filter()?.css || null });
  effect(() => { const el = shown(); if (el) { el.classList.add("m-booth-feed"); el.classList.toggle("is-mirrored", mirror()); setStyle(el, look()); } });

  const live = async (): Promise<boolean> => {
    if (status.peek() === "live") return true;
    if (!cam) return false;
    status.set("starting"); message.set(statusMessage("starting"));
    const st = await cam.start();
    status.set(st); message.set(cam.message.peek());
    if (st !== "live") return false;
    stream.set(cam.stream.peek());
    // wait for the first frame (a photo of an empty <video> is 0 × 0)
    for (let i = 0; i < 40 && !video.videoWidth; i++) await new Promise((r) => setTimeout(r, 50));
    return true;
  };

  // the print: redrawn whenever what it shows changes
  const titleText = (): string => { const v = val(props.title); return v === false ? "" : v ?? "HADİ"; };
  const dateText = (): string => {
    const d = val(props.date);
    if (d === false) return "";
    const dt = d == null ? born : new Date(d);
    if (Number.isNaN(dt.getTime())) return String(d);
    try { return new Intl.DateTimeFormat(locale(), props.dateFormat ?? { day: "numeric", month: "long", year: "numeric" }).format(dt); } catch { return dt.toDateString(); }
  };
  const frame = (): BoothFrameName | BoothFrame => val(props.frame) ?? "classic";
  const redraw = (): void => {
    drawStrip(print, shots.peek().slice(0, landed.peek()), { layout: layout(), count: total(), frame: frame(), filter: filter(), title: titleText(), date: dateText(), el: root });
  };
  const setResult = (b: Blob | null): void => {
    const old = url.peek();
    if (old) globalThis.URL?.revokeObjectURL?.(old);
    result.set(b);
    url.set(b && typeof globalThis.URL?.createObjectURL === "function" ? globalThis.URL.createObjectURL(b) : null);
  };
  let made = 0;
  const make = async (): Promise<Blob | null> => { const n = ++made; const b = await toBlob(print, type(), quality()); if (n === made) setResult(b); return b; };
  effect(() => {
    layout(); total(); frame(); filter(); titleText(); dateText(); shots(); landed();
    untrack(() => { redraw(); if (phase.peek() === "done") void make(); });
  });
  onCleanup(() => { abort?.abort(); if (idle) clearTimeout(idle); const u = url.peek(); if (u) globalThis.URL?.revokeObjectURL?.(u); });

  const armIdle = (): void => {
    if (idle) clearTimeout(idle);
    idle = null;
    const s = val(props.resetAfter) ?? 30;
    if (val(props.kiosk) && phase.peek() === "done" && s > 0) idle = later(reset, s * 1000);
  };
  function reset(): void {
    abort?.abort(); abort = null;
    if (idle) clearTimeout(idle);
    idle = null;
    const had = phase.peek() !== "idle";
    count.set(null); prompt.set(""); announce.set("");
    fly?.replaceChildren();
    shots.set([]); landed.set(0); phase.set("idle"); setResult(null);
    if (had) props.onReset?.();
  }

  // the photo flies from the viewfinder into its slot of the strip (transform / opacity only)
  const land = (shot: HTMLCanvasElement, i: number): void => {
    const done = (): void => { if (landed.peek() < i + 1) landed.set(i + 1); };
    const sr = slot ? print.getBoundingClientRect() : null;
    if (props.fly === false || still(props.motion) || !sr?.width || !root) { done(); return; }
    const g = stripGeometry(layout(), total()), cell = g.cells[i]!, rr = root.getBoundingClientRect(), vr = view.getBoundingClientRect();
    const k = sr.width / g.w, to = { x: sr.left - rr.left + cell.x * k, y: sr.top - rr.top + cell.y * k, w: cell.w * k, h: cell.h * k };
    const dx = vr.left - rr.left - to.x, dy = vr.top - rr.top - to.y, sx = vr.width / Math.max(1, to.w), sy = vr.height / Math.max(1, to.h);
    setStyle(shot, { left: `${to.x}px`, top: `${to.y}px`, width: `${to.w}px`, height: `${to.h}px`, ...look() });
    fly.append(shot);
    const p = play(shot, [
      { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 1 },
      { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 24}px) scale(${1 + (sx - 1) * 0.3}, ${1 + (sy - 1) * 0.3}) rotate(-5deg)`, opacity: 1, offset: 0.55 },
      { transform: "none", opacity: 1 },
    ], { duration: 760, easing: "expo", fill: "none" }).finished.then(() => { shot.remove(); done(); });
    flights.push(p);
  };

  const develop = (): void => {
    const kind = props.develop ?? "fade";
    if (kind === false || still(props.motion) || !slot) return;
    if (kind === "print") play(print, [{ transform: "translateY(-102%)" }, { transform: "none" }], { duration: 1700, easing: "out" });
    else play(print, [{ opacity: 0.2, filter: "brightness(1.9) saturate(0) contrast(0.5) blur(2px)" }, { opacity: 0.85, filter: "brightness(1.25) saturate(0.6) contrast(0.85) blur(0px)", offset: 0.45 }, { opacity: 1, filter: "none" }], { duration: 2800, easing: "out" });
  };

  const wait = (ms: number, s: AbortSignal): Promise<void> => new Promise((r) => { const id = setTimeout(r, ms); s.addEventListener("abort", () => { clearTimeout(id); r(); }); });

  async function start(): Promise<void> {
    if (phase.peek() === "shooting") return;
    reset();
    const ctrl = (abort = new AbortController()), sig = ctrl.signal;
    phase.set("shooting");
    if (!(await live()) || sig.aborted) { if (!sig.aborted) phase.set("idle"); return; }
    const n = total(), secs = Math.max(0, Math.round(val(props.countdown) ?? 3)), gap = Math.max(0, val(props.interval) ?? 900);
    const list = props.prompts === false ? [] : props.prompts ?? defaultPrompts();
    const first = sessions++ * n;
    flights.length = 0;
    for (let i = 0; i < n; i++) {
      index.set(i);
      prompt.set(list.length ? list[(first + i) % list.length]! : "");
      announce.set(L().photoOf?.(i + 1, n) ?? t`Photo ${i + 1} of ${n}`);
      if (secs > 0 && !(await countdown(secs, { onTick: (k) => count.set(k), signal: sig }))) return;
      if (sig.aborted) return;
      const shot = feed ? drawFrame(feed, globalThis.document.createElement("canvas"), { mirror: mirror(), aspect: layout() === "polaroid" ? 1 : 4 / 3 }) : null;
      count.set(null);
      if (shot && shot.width && shot.height) {
        shot.className = "m-booth-ghost";
        shots.set([...shots.peek(), shot]);
        props.onShot?.(i, shot);
        land(shot, i);
      }
      if (i < n - 1 && gap) await wait(gap, sig);
      if (sig.aborted) return;
    }
    prompt.set("");
    await Promise.all(flights);
    if (sig.aborted) return;
    landed.set(shots.peek().length);
    phase.set("done");
    announce.set(L().done ?? t`Your photos are ready`);
    redraw(); develop();
    const image = await make();
    const f = filter();
    const each = await Promise.all(shots.peek().map((s) => {
      if (!f?.css && !f?.apply) return toBlob(s, type(), quality());
      const c = globalThis.document.createElement("canvas");
      c.width = s.width; c.height = s.height;
      const ctx = c.getContext?.("2d");
      if (ctx) photo(ctx, s, { x: 0, y: 0, w: s.width, h: s.height }, f);
      return toBlob(c, type(), quality());
    }));
    if (sig.aborted) return;
    props.onDone?.(image, each);
    armIdle();
  }
  props.api?.({ start, reset });

  const share = async (): Promise<void> => {
    const b = result.peek();
    if (!b) return;
    props.onShare?.(b);
    const nav = globalThis.navigator as Navigator & { canShare?(d: unknown): boolean };
    const File_ = (globalThis as { File?: typeof File }).File;
    if (!File_ || typeof nav?.share !== "function") return;
    const file = new File_([b], props.fileName ?? "photo-booth.jpg", { type: b.type || type() });
    if (nav.canShare && !nav.canShare({ files: [file] })) return;
    try { await nav.share({ files: [file], ...(titleText() ? { title: titleText() } : {}) }); } catch { /* cancelled */ }
  };
  const canShare = (): boolean => !!props.onShare || typeof (globalThis.navigator as Navigator | undefined)?.share === "function";

  const key = (e: KeyboardEvent): void => {
    armIdle();
    if (e.key === "Escape" && phase.peek() === "shooting") { e.preventDefault(); reset(); return; }
    if (e.key !== " " || e.repeat) return;
    if ((e.target as Element | null)?.closest?.("button, a, input, textarea, select, [role=radio], [contenteditable]")) return;
    e.preventDefault(); void start();
  };
  // a kiosk listens on the whole page (nobody focuses a booth first)
  if (untrack(() => val(props.kiosk))) on<KeyboardEvent>(globalThis.document, "keydown", key);

  const offline = (): boolean => OFF.includes(status());
  const capture = props.captureButton === false ? null : props.captureButton != null && props.captureButton !== true ? props.captureButton
    : h(CaptureButton, { mode: "photo", size: () => (val(props.kiosk) ? "lg" : "md"), color: props.color, motion: props.motion,
      disabled: () => phase() === "shooting" || status() === "starting", label: () => L().start ?? t`Start photo booth`, onCapture: () => { void start(); } });

  const thumb = (f: CameraFilter, s: MediaStream | null): Element => (s
    ? h("video", { class: cx("m-booth-thumb", mirror() && "is-mirrored"), style: { filter: f.css || null }, "aria-hidden": "true",
      ref: (v: HTMLVideoElement) => { v.muted = true; v.playsInline = true; v.setAttribute("playsinline", ""); v.srcObject = s; void v.play?.()?.catch?.(() => {}); } })
    : h("span", { class: "m-booth-thumb is-swatch", style: { background: f.swatch ?? null }, "aria-hidden": "true" })) as Element;

  const actions = (): unknown => (phase() !== "done" ? null : h("div", { class: "m-booth-actions" },
    props.retakeButton === false ? null : h(Button, { class: "m-booth-retake", icon: refresh, size: () => (val(props.kiosk) ? "lg" : "md"), onClick: () => { void start(); } }, () => L().retake ?? t`Retake`),
    props.downloadButton === false ? null : () => {
      const u = url();
      return u ? h(Button, { class: "m-booth-download", variant: "primary", icon: downloadIcon, size: () => (val(props.kiosk) ? "lg" : "md"), href: u as ButtonHref, download: props.fileName ?? "photo-booth.jpg" }, () => L().download ?? t`Download`) : null;
    },
    props.shareButton === false || !canShare() ? null : h(Button, { class: "m-booth-share", size: () => (val(props.kiosk) ? "lg" : "md"), disabled: () => !result(), onClick: () => { void share(); } }, () => L().share ?? t`Share`),
    props.onEdit ? h(Button, { class: "m-booth-edit", variant: "ghost", icon: editIcon, size: () => (val(props.kiosk) ? "lg" : "md"), disabled: () => !result(),
      onClick: () => { const b = result.peek(); if (b) props.onEdit?.(b, { shots: shots.peek().length, layout: layout(), filter: filterId.peek() }); } }, () => L().edit ?? t`Edit`) : null));

  const ratio = (): Record<string, string> => {
    const g = stripGeometry(layout(), total());
    return { "--m-booth-r": (g.w / g.h).toFixed(4), "--m-booth-va": layout() === "polaroid" ? "1" : "0.75" };
  };

  return h("div", {
    class: () => cx("m-booth", `m-booth-${layout()}`, `is-${phase()}`, val(props.kiosk) && "is-kiosk", props.paper !== false && "is-paper", props.develop === "print" && "is-printer", val(props.class)),
    role: "region", "aria-label": () => L().region ?? t`Photo booth`, style: ratio,
    ref: (x: HTMLElement) => { root = x; },
    onKeyDown: (e: KeyboardEvent) => { if (!untrack(() => val(props.kiosk))) key(e); },
    onPointerDown: armIdle,
  },
  h("div", { class: "m-booth-stage" },
    h("div", { class: "m-booth-view", ref: (x: HTMLElement) => { view = x; } },
      h("video", { class: () => cx("m-booth-feed", mirror() && "is-mirrored"), hidden: () => !stream() || !!shown(), style: look, "aria-hidden": "true",
        ref: (v: HTMLVideoElement) => { video = v; v.muted = true; v.playsInline = true; v.autoplay = true; v.setAttribute("playsinline", ""); } }),
      () => shown(),
      () => (offline() ? h("div", { class: "m-booth-off", role: "status" },
        h("p", { class: "m-booth-off-msg" }, message() || statusMessage(status())),
        h(Button, { class: "m-booth-demo", variant: "primary", onClick: () => demo.set(true) }, () => L().useDemo ?? t`Use demo`)) : null),
      () => (!offline() && phase() === "idle" && (status() === "idle" || status() === "starting") ? h("p", { class: "m-booth-hint" }, status() === "starting" ? message() : L().idle ?? t`Press the button or Space to start`) : null),
      props.counter === false ? null : () => (phase() === "shooting" && status() === "live" ? h("span", { class: "m-booth-badge", "aria-hidden": "true" }, `${index() + 1} / ${total()}`) : null),
      h(CountdownOverlay, { count, label: () => prompt() || false, ring: props.ring !== false, flash: props.flash !== false, animation: props.countdownAnimation, motion: props.motion })),
    props.strip === false ? null : h("div", { class: "m-booth-side" },
      h("div", { class: "m-booth-slot", ref: (x: HTMLElement) => { slot = x; x.append(print); } }))),
  h("div", { class: "m-booth-controls" }, capture, actions),
  props.filterChooser === false ? null : () => {
    const s = stream(), list = filters();
    mirror();
    return h("div", { class: "m-booth-filters" }, untrack(() => h(ChoicePicker, {
      kind: "cards" as const, value: filterId, label: L().filters ?? t`Filter`,
      options: list.map((f) => ({ value: f.id, label: f.label, preview: () => thumb(f, s) })),
      onChange: (v: unknown) => { filterId.set(String(v)); props.onFilterChange?.(String(v)); },
    })));
  },
  h("p", { class: "m-sr-only", "aria-live": "polite" }, announce),
  h("div", { class: "m-booth-fly", "aria-hidden": "true", ref: (x: HTMLElement) => { fly = x; } })) as Element;
}
