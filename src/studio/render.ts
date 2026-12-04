// march/studio/render: the frame compositor of a studio project. It turns a project and a time into a picture on a
// canvas: the video tracks' clips, text clips, generators and nested sequences, with their transforms, fades and
// opacity, and the effects of clips, tracks and adjustment layers (run through an injected `effects` function: the
// effect bodies live in march/vfx: march/studio/vfx's vfxEffects(), none here). Three uses:
//
//   const r = renderer(() => s.project(), { canvas, effects: vfxEffects(), proxy: true })
//   await r.drawAt(4.2)            // seek every visible element, wait for its frame, composite
//   r.play(tp)                     // follow a transport: elements play natively, drawn in the engine's render phase
//   const blob = await exportVideo(s.project(), { fps: 30, encoder, audio: renderOffline, onProgress, signal })
//   const s2 = await openInEditor(file, { studio: s })   // add a file to the bin and place it at the playhead
//
// Layer order. The timeline lists tracks top to bottom in project order (tracks[0] is the top row), and the top row is
// in front, as in every editor: the compositor draws the tracks from the LAST to the FIRST (bottom row first), and on
// one track a clip that starts later is drawn over an earlier one (free-mode overlaps). Hidden tracks and audio tracks
// are skipped. Adjustment and effect tracks draw nothing of their own: during a clip's span its `effects` (and the
// track's) are applied to everything composited below it so far.
//
// Coordinates. Composition happens in project pixels (project.width × project.height), letterboxed into the target
// canvas. `clip.style`: { x, y } offset of the clip's centre from the frame centre (project px), scale, rotate
// (degrees), opacity 0–1, fit "contain" (default) | "cover" | "fill" | "none", crop { top, right, bottom, left }
// (fractions of the source). Text clips read { font, size, weight, italic, color, align, lineHeight, maxWidth,
// anchor "top"|"center"|"bottom", shadow, background, padding, radius } from the same style.
//
// Effects: `effects(frame, chain, target, time)` draws `frame` processed by `chain` into `target` (replacing what the
// target holds); time is the timeline time. Clip and text layers are drawn on a transparent full-frame layer first,
// then through the chain, then composited with the layer's opacity; an adjustment layer passes a copy of what is below.
//
// Pure parts (tested without a canvas): layersAt, clipOpacity, fadeValue, placement, letterbox, wrapText, layoutText,
// sourceOf. Everything that needs a canvas, a video element or WebCodecs is feature-checked.
//
// Media elements are muted: the audio engine (march/studio audio) plays the sound of audio and video tracks.
import { merr } from "../core/err.ts";
import { clamp } from "../core/util.ts";
import { createRoot, effect, untrack, onCleanup as effectCleanup, type Accessor } from "../core/reactive.ts";
import { onFrame } from "../motion/engine/clock.ts";
import { sourceTime, clipEnd, clipsAt, projectDuration, newId, type Project, type Clip, type Track, type EffectRef, type FadeCurve, type MediaRef } from "./model.ts";
import type { Studio, Transport } from "./core.ts";

// ── types ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A 2D context of a canvas or an offscreen canvas. @tr Bir tuvalin ya da ekran dışı tuvalin 2B bağlamı. */
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** A canvas the compositor can draw on. @tr Birleştiricinin çizebildiği bir tuval. */
export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
/** Where an effect chain draws: a canvas, its context and its size. @tr Bir efekt zincirinin çizdiği yer. */
export interface EffectTarget { canvas: AnyCanvas; ctx: Ctx2D; width: number; height: number }
/** The effect runner (march/studio/vfx's vfxEffects()): draws `frame` processed by `chain` into `target`. @tr Efekt çalıştırıcı: `frame`'i `chain` ile işleyip `target`'a çizer. */
export type EffectsFn = (frame: CanvasImageSource, chain: readonly EffectRef[], target: EffectTarget, time: number) => void;

/** What a source's `frameAt` gets besides the source and the time. @tr Bir kaynağın `frameAt`'inin aldığı bağlam. */
export interface SourceContext {
  /** Frame size in project px. */
  width: number;
  height: number;
  project: Project;
  /** Timeline time of the frame being drawn, s. */
  time: number;
  /** The clip being drawn. */
  clip: Clip;
  /** Playing (elements play natively, return what they show) or seeking (seek and wait for the frame). */
  playing: boolean;
  /** Transport rate × clip speed while playing. */
  rate: number;
  /** Use proxies (editing) instead of originals (export). */
  proxy: boolean;
  /** The renderer's media pool (video elements, decoded images, scratch canvases). */
  pool: MediaPool;
  /** Draw a nested project at a time into a canvas (sequences use it). */
  renderNested(p: Project, t: number, canvas: AnyCanvas): void | Promise<void>;
}
/** A frame or nothing, now or later. */
export type FrameResult = CanvasImageSource | null | Promise<CanvasImageSource | null>;
/** A kind of clip source: how long it is and the picture it shows at a source time. @tr Bir klip kaynağı türü. */
export interface SourceDef<S = Record<string, unknown>> {
  /** Length of the source, s (unknown: undefined). */
  duration?(source: S, project: Project): number | undefined;
  /** The picture at source time `t`. */
  frameAt(source: S, t: number, ctx: SourceContext): FrameResult;
  /** Its sound (read by the audio engine; free shape). */
  audioAt?(source: S, t: number, ctx: SourceContext): unknown;
}

// ── pure math ─────────────────────────────────────────────────────────────────────────────────────────────────────

const clamp01 = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const EPS = 1e-6;

/** A fade's gain at progress x (0 → 1) for a curve (the same curves as the audio fades). @tr Bir geçişin x ilerlemesindeki değeri. */
export function fadeValue(x: number, curve: FadeCurve = "linear"): number {
  const v = clamp01(x);
  return curve === "equal-power" ? Math.sin((v * Math.PI) / 2)
    : curve === "log" ? Math.log10(1 + 9 * v)
    : curve === "exp" ? (Math.exp(4 * v) - 1) / (Math.exp(4) - 1)
    : curve === "s-curve" ? 0.5 - 0.5 * Math.cos(Math.PI * v)
    : v;
}

/** A clip's opacity at timeline time t: style.opacity × its fade-in and fade-out ramps (0–1). @tr Bir klibin t anındaki opaklığı. */
export function clipOpacity(c: Clip, t: number): number {
  let k = clamp01(num(c.style?.["opacity"], 1));
  const a = t - c.start, b = clipEnd(c) - t;
  if (c.fadeIn && c.fadeIn.length > 0 && a < c.fadeIn.length) k *= fadeValue(a / c.fadeIn.length, c.fadeIn.curve);
  if (c.fadeOut && c.fadeOut.length > 0 && b < c.fadeOut.length) k *= fadeValue(b / c.fadeOut.length, c.fadeOut.curve);
  return clamp01(k);
}

/** What a layer is: a picture (media, generator, sequence), a text, or an adjustment (effects on what is below). */
export type LayerKind = "picture" | "text" | "adjust";
/** One layer of a frame, bottom first. @tr Bir karenin bir katmanı (alttan üste). */
export interface Layer { clip: Clip; track: Track; kind: LayerKind; time: number; opacity: number; effects: EffectRef[] }

const VISUAL = new Set(["video", "text", "effect", "adjustment"]);
const active = (list: readonly EffectRef[] | undefined): EffectRef[] => (list ?? []).filter((e) => !e.bypass);

/**
 * The layers of the frame at timeline time t, bottom first: tracks from the last to the first (tracks[0], the top row
 * of the timeline, is in front), later-starting clips over earlier ones; hidden, audio and other non-visual tracks
 * skipped, fully transparent layers dropped. @tr t anındaki karenin katmanları, alttan üste.
 */
export function layersAt(p: Project, t: number): Layer[] {
  const out: Layer[] = [];
  for (let i = p.tracks.length - 1; i >= 0; i--) {
    const tr = p.tracks[i]!;
    if (tr.hidden || !VISUAL.has(tr.kind)) continue;
    const clips = clipsAt(p, t, tr.id).sort((a, b) => a.start - b.start);
    for (const c of clips) {
      const opacity = clipOpacity(c, t);
      if (opacity <= 0) continue;
      const adjust = tr.kind === "adjustment" || tr.kind === "effect";
      const kind: LayerKind = adjust ? "adjust" : tr.kind === "text" || (c.text != null && !c.src && !c.source) ? "text" : "picture";
      const effects = [...active(c.effects), ...active(tr.effects)];
      if (kind === "adjust" && !effects.length) continue;
      out.push({ clip: c, track: tr, kind, time: sourceTime(c, t), opacity, effects });
    }
  }
  return out;
}

/** Where a box of `aspect` (w / h) sits centred in a box of bw × bh (letterbox / pillarbox). @tr Bir en-boy oranının bir kutuda ortalanmış yeri. */
export function letterbox(bw: number, bh: number, aspect: number): { x: number; y: number; width: number; height: number } {
  if (!(bw > 0) || !(bh > 0) || !(aspect > 0)) return { x: 0, y: 0, width: Math.max(0, bw), height: Math.max(0, bh) };
  const width = Math.min(bw, bh * aspect), height = width / aspect;
  return { x: (bw - width) / 2, y: (bh - height) / 2, width, height };
}

/** Parse an aspect: 1.777, "16:9", "9/16" → width / height (undefined when not one). @tr Bir en-boy oranını çözer. */
export function parseAspect(a: unknown): number | undefined {
  if (typeof a === "number") return a > 0 ? a : undefined;
  if (typeof a !== "string") return undefined;
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*$/.exec(a);
  if (m) { const v = Number(m[1]) / Number(m[2]); return v > 0 && Number.isFinite(v) ? v : undefined; }
  const v = Number(a);
  return v > 0 ? v : undefined;
}

/** Where a visual clip's source goes in the frame: the source rectangle (after crop), the centre, size and rotation. */
export interface Placement { sx: number; sy: number; sw: number; sh: number; cx: number; cy: number; w: number; h: number; rotate: number }
/**
 * The placement of a source of sw × sh in a W × H frame for a clip style: crop (fractions), fit (contain | cover | fill
 * | none), scale, rotate (degrees → radians), x / y offset of the centre. @tr Bir kaynağın karedeki yeri.
 */
export function placement(style: Record<string, unknown> | undefined, srcW: number, srcH: number, W: number, H: number): Placement {
  const s = style ?? {};
  const cr = (s["crop"] ?? {}) as Record<string, unknown>;
  const l = clamp01(num(cr["left"], 0)), r = clamp01(num(cr["right"], 0)), tp = clamp01(num(cr["top"], 0)), b = clamp01(num(cr["bottom"], 0));
  const sx = srcW * l, sy = srcH * tp, sw = Math.max(0, srcW * (1 - l - r)), sh = Math.max(0, srcH * (1 - tp - b));
  const fit = s["fit"] ?? "contain";
  let w = sw, h = sh;
  if (sw > 0 && sh > 0) {
    if (fit === "fill") { w = W; h = H; }
    else if (fit !== "none") { const k = fit === "cover" ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh); w = sw * k; h = sh * k; }
  }
  const scale = num(s["scale"], 1);
  return { sx, sy, sw, sh, cx: W / 2 + num(s["x"], 0), cy: H / 2 + num(s["y"], 0), w: w * scale, h: h * scale, rotate: (num(s["rotate"], 0) * Math.PI) / 180 };
}

/**
 * Break a text into lines no wider than maxWidth (hard breaks at "\n"; words; a word wider than a line is cut by
 * characters). `measure(text)` → width. @tr Bir metni maxWidth'ten geniş olmayan satırlara böler.
 */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const para of String(text).split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(""); continue; }
    let line = "";
    for (let w of words) {
      const next = line ? `${line} ${w}` : w;
      if (measure(next) <= maxWidth || (!line && measure(w) <= maxWidth)) { line = next; continue; }
      if (line) { out.push(line); line = ""; }
      // a word longer than a line: cut it by characters
      while (measure(w) > maxWidth && w.length > 1) {
        let n = w.length - 1;
        while (n > 1 && measure(w.slice(0, n)) > maxWidth) n--;
        out.push(w.slice(0, n));
        w = w.slice(n);
      }
      line = w;
    }
    out.push(line);
  }
  return out;
}

/** The CSS font of a text style at a frame height (size default 6 % of the height). @tr Bir metin stilinin CSS yazı tipi. */
export function textFont(style: Record<string, unknown> | undefined, H: number): string {
  const s = style ?? {};
  const size = num(s["size"], Math.round(H * 0.06));
  const family = typeof s["font"] === "string" ? s["font"] : "system-ui, sans-serif";
  return `${s["italic"] ? "italic " : ""}${s["weight"] ?? 700} ${size}px ${family}`;
}

/** A laid-out text clip: its lines (left x, middle y, width), line height, the background box and the look. */
export interface TextLayout {
  font: string; size: number; lineHeight: number; color: string;
  lines: { text: string; x: number; y: number; width: number }[];
  box: { x: number; y: number; w: number; h: number; color: string; radius: number } | null;
  shadow: { color: string; blur: number; x: number; y: number } | null;
}
/**
 * Lay out a text clip in a W × H frame: wrap to maxWidth (fraction of W, default .86), align (start | center | end,
 * also left / right), anchor the block (top | center | bottom, 8 % margin) and offset it by x / y; a background box
 * with padding when `background` is set. `measure` must use `font`. @tr Bir metin klibini karede yerleştirir.
 */
export function layoutText(text: string, style: Record<string, unknown> | undefined, W: number, H: number, measure: (s: string, font: string) => number): TextLayout {
  const s = style ?? {};
  const font = textFont(s, H);
  const size = num(s["size"], Math.round(H * 0.06));
  const lineHeight = size * num(s["lineHeight"], 1.25);
  const maxW = W * clamp01(num(s["maxWidth"], 0.86));
  const m = (x: string): number => measure(x, font);
  const raw = wrapText(text, maxW, m);
  const widths = raw.map(m);
  const blockW = Math.max(0, ...widths), blockH = raw.length * lineHeight;
  const anchor = s["anchor"] ?? "center";
  const cx = W / 2 + num(s["x"], 0);
  const top = (anchor === "top" ? H * 0.08 : anchor === "bottom" ? H * 0.92 - blockH : (H - blockH) / 2) + num(s["y"], 0);
  const align = s["align"] ?? "center";
  const left = cx - blockW / 2;
  const lines = raw.map((tx, i) => {
    const w = widths[i]!;
    const x = align === "start" || align === "left" ? left : align === "end" || align === "right" ? left + blockW - w : cx - w / 2;
    return { text: tx, x, y: top + i * lineHeight + lineHeight / 2, width: w };
  });
  const pad = num(s["padding"], size * 0.35);
  const bg = typeof s["background"] === "string" ? s["background"] : null;
  const sh = s["shadow"];
  const shadow = sh === true ? { color: "rgba(0,0,0,.6)", blur: size * 0.15, x: 0, y: size * 0.04 }
    : sh && typeof sh === "object" ? { color: String((sh as Record<string, unknown>)["color"] ?? "rgba(0,0,0,.6)"), blur: num((sh as Record<string, unknown>)["blur"], size * 0.15), x: num((sh as Record<string, unknown>)["x"], 0), y: num((sh as Record<string, unknown>)["y"], size * 0.04) }
    : null;
  return {
    font, size, lineHeight, color: typeof s["color"] === "string" ? s["color"] : "#fff", lines, shadow,
    box: bg ? { x: left - pad, y: top - pad, w: blockW + pad * 2, h: blockH + pad * 2, color: bg, radius: num(s["radius"], size * 0.2) } : null,
  };
}

/** Which registered source kind a clip uses and its source object (null: nothing to draw). @tr Bir klibin kaynak türü. */
export function sourceOf(c: Clip): { kind: string; source: Record<string, unknown> } | null {
  const s = c.source as Record<string, unknown> | undefined;
  if (s && typeof s["media"] === "string") return { kind: "media", source: s };
  if (s && typeof s["sequence"] === "string") return { kind: "sequence", source: s };
  if (s && typeof s["kind"] === "string") return { kind: s["kind"], source: s };
  if (c.src || c.proxy) return { kind: "src", source: { src: c.src, proxy: c.proxy } };
  return null;
}

// ── sources ───────────────────────────────────────────────────────────────────────────────────────────────────────

const sources = new Map<string, SourceDef>();
/**
 * Register a kind of clip source (`clip.source = { kind, … }`): its duration and the frame at a source time. Built in:
 * `media` (an item of project.media), `sequence` (a nested project), `src` (a plain clip.src), `color`, `gradient`.
 * Returns a remover. @tr Bir klip kaynağı türü kaydeder; kaldırıcı döndürür.
 */
export function registerSource<S = Record<string, unknown>>(kind: string, def: SourceDef<S>): () => void {
  sources.set(kind, def as unknown as SourceDef);
  return () => { if (sources.get(kind) === (def as unknown)) sources.delete(kind); };
}
/** A registered source kind. @tr Kayıtlı bir kaynak türü. */
export const sourceKind = (kind: string): SourceDef | undefined => sources.get(kind);
/** The length of a clip's source, s, when its kind knows it. @tr Bir klibin kaynağının uzunluğu. */
export function sourceDuration(c: Clip, p: Project): number | undefined {
  const s = sourceOf(c);
  return s ? sources.get(s.kind)?.duration?.(s.source, p) : undefined;
}

const IMAGE_RE = /^data:image\/|\.(png|jpe?g|gif|webp|avif|svg|bmp|ico)(?:[?#]|$)/i;
const isImageUrl = (u: string): boolean => IMAGE_RE.test(u);

registerSource<{ media: string }>("media", {
  duration: (s, p) => p.media?.find((m) => m.id === s.media)?.duration,
  frameAt(s, t, ctx) {
    const m: MediaRef | undefined = ctx.project.media?.find((x) => x.id === s.media);
    if (!m) return null;
    const url = (ctx.proxy && (ctx.clip.proxy || m.proxy)) || m.src;
    return m.kind === "image" ? ctx.pool.image(url) : m.kind === "audio" ? null : ctx.pool.videoFrame(url, t, ctx);
  },
});
registerSource<{ src?: string; proxy?: string }>("src", {
  frameAt(s, t, ctx) {
    const url = (ctx.proxy && s.proxy) || s.src || s.proxy;
    if (!url) return null;
    return isImageUrl(url) ? ctx.pool.image(url) : ctx.pool.videoFrame(url, t, ctx);
  },
});
registerSource<{ sequence: string }>("sequence", {
  duration: (s, p) => { const q = p.sequences?.find((x) => x.id === s.sequence); return q ? projectDuration(q) : undefined; },
  frameAt(s, t, ctx) {
    const q = ctx.project.sequences?.find((x) => x.id === s.sequence);
    if (!q) return null;
    const cv = ctx.pool.canvas(`seq:${ctx.clip.id}`, q.width, q.height);
    if (!cv) return null;
    const r = ctx.renderNested(q, t, cv);
    return r ? r.then(() => cv) : cv;
  },
});
registerSource<{ color?: string }>("color", {
  frameAt(s, _t, ctx) {
    const cv = ctx.pool.canvas(`color:${s.color}:${ctx.width}x${ctx.height}`, ctx.width, ctx.height, (g) => { g.fillStyle = s.color ?? "#000"; g.fillRect(0, 0, ctx.width, ctx.height); });
    return cv;
  },
});
registerSource<{ colors?: string[]; angle?: number; type?: "linear" | "radial" }>("gradient", {
  frameAt(s, _t, ctx) {
    const W = ctx.width, H = ctx.height, colors = s.colors?.length ? s.colors : ["#000", "#fff"];
    return ctx.pool.canvas(`grad:${colors.join(",")}:${s.angle ?? 90}:${s.type ?? "linear"}:${W}x${H}`, W, H, (g) => {
      const a = ((s.angle ?? 90) * Math.PI) / 180, r = Math.hypot(W, H) / 2;
      const gr = s.type === "radial" ? g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, r)
        : g.createLinearGradient(W / 2 - Math.sin(a) * r, H / 2 + Math.cos(a) * r, W / 2 + Math.sin(a) * r, H / 2 - Math.cos(a) * r);
      colors.forEach((c, i) => gr.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, c));
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    });
  },
});

// ── canvases and the media pool ───────────────────────────────────────────────────────────────────────────────────

/** A canvas of w × h: an OffscreenCanvas where there is one, else a canvas element; null without either. @tr Bir tuval. */
export function makeCanvas(w: number, h: number, offscreen = true): AnyCanvas | null {
  const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h));
  if (offscreen && typeof OffscreenCanvas === "function") return new OffscreenCanvas(W, H);
  const d = globalThis.document;
  if (!d) return null;
  const c = d.createElement("canvas");
  c.width = W; c.height = H;
  return c;
}
const ctxOf = (c: AnyCanvas): Ctx2D | null => { try { return (c.getContext?.("2d") as Ctx2D | null) ?? null; } catch { return null; } };
const sizeOf = (s: CanvasImageSource): [number, number] => {
  const o = s as { videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number; width?: number | { baseVal?: { value: number } }; height?: number | { baseVal?: { value: number } }; displayWidth?: number; displayHeight?: number };
  if (o.videoWidth) return [o.videoWidth, o.videoHeight ?? 0];
  if (o.naturalWidth) return [o.naturalWidth, o.naturalHeight ?? 0];
  if (o.displayWidth) return [o.displayWidth, o.displayHeight ?? 0];
  const w = typeof o.width === "number" ? o.width : o.width?.baseVal?.value ?? 0;
  const h = typeof o.height === "number" ? o.height : o.height?.baseVal?.value ?? 0;
  return [w, h];
};

/** The media a renderer keeps: video elements (at most `size`, least recently used go), decoded images, scratch canvases. */
export interface MediaPool {
  /** The video element of a URL showing source time `t` (seeking: a promise of it once the frame is there). */
  videoFrame(url: string, t: number, ctx: Pick<SourceContext, "playing" | "rate" | "project">): FrameResult;
  /** A decoded image (a promise the first time). */
  image(url: string): FrameResult;
  /** A scratch canvas by key (made once at its size; `paint` runs when it is made). */
  canvas(key: string, w: number, h: number, paint?: (g: Ctx2D) => void): AnyCanvas | null;
  /** Start a frame: elements not used by the end of it pause (`endFrame`). */
  beginFrame(): void;
  endFrame(): void;
  /** Pause every element. */
  pauseAll(): void;
  dispose(): void;
}

type VideoEl = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
const wait = (ms: number): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
function once(el: EventTarget, types: string[], ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const off = (): void => { for (const ty of types) el.removeEventListener(ty, ok); };
    const ok = (): void => { if (!done) { done = true; off(); resolve(true); } };
    for (const ty of types) el.addEventListener(ty, ok);
    void wait(ms).then(() => { if (!done) { done = true; off(); resolve(false); } });
  });
}

/** A media pool for a renderer (`size`: most video elements kept, default 8). @tr Bir işleyici için medya havuzu. */
export function mediaPool(size = 8): MediaPool {
  const videos = new Map<string, { el: VideoEl; used: number; busy: Promise<unknown> | null }>();
  const images = new Map<string, CanvasImageSource | Promise<CanvasImageSource | null> | null>();
  const canvases = new Map<string, AnyCanvas | null>();
  let frame = 0;
  const frameDur = (p: Project): number => 1 / Math.max(1, p.fps || 30);

  const get = (url: string): { el: VideoEl; used: number; busy: Promise<unknown> | null } | null => {
    let v = videos.get(url);
    if (v) { v.used = frame; return v; }
    const d = globalThis.document;
    if (!d) return null;
    // over the limit: the least recently used element (not used this frame) is let go
    if (videos.size >= size) {
      let old: string | null = null, at = Infinity;
      for (const [k, x] of videos) if (x.used < frame && x.used < at) { at = x.used; old = k; }
      if (old) { const x = videos.get(old)!; x.el.pause(); x.el.removeAttribute("src"); x.el.load?.(); videos.delete(old); }
    }
    const el = d.createElement("video") as VideoEl;
    el.muted = true; el.playsInline = true; el.preload = "auto";
    if (!/^(blob|data):/.test(url)) el.crossOrigin = "anonymous";
    el.src = url;
    v = { el, used: frame, busy: null };
    videos.set(url, v);
    return v;
  };

  const seek = async (el: VideoEl, t: number, fd: number): Promise<CanvasImageSource | null> => {
    if (el.readyState < 1) await once(el, ["loadedmetadata", "error"], 6000);
    const end = Number.isFinite(el.duration) ? Math.max(0, el.duration - 1e-3) : Infinity;
    const at = clamp(t, 0, end);
    if (Math.abs(el.currentTime - at) < fd / 2 && el.readyState >= 2) return el;
    if (!el.paused) el.pause();
    const shown = new Promise<boolean>((resolve) => {
      if (typeof el.requestVideoFrameCallback === "function") el.requestVideoFrameCallback(() => resolve(true));
      void once(el, ["seeked", "error"], 3000).then(resolve);
    });
    el.currentTime = at;
    await shown;
    return el.readyState >= 2 ? el : null;
  };

  const pool: MediaPool = {
    videoFrame(url, t, ctx) {
      const v = get(url);
      if (!v) return null;
      const el = v.el, fd = frameDur(ctx.project);
      if (!ctx.playing) {
        // seeks run one after another per element: the last asked time wins
        const run = (v.busy ?? Promise.resolve()).then(() => seek(el, t, fd));
        v.busy = run.then(() => null, () => null);
        return run;
      }
      const rate = ctx.rate;
      if (rate > 0 && rate <= 16) {
        if (Math.abs(el.playbackRate - rate) > 1e-3) el.playbackRate = Math.max(0.0625, rate);
        const drift = Math.abs(el.currentTime - t);
        if (el.paused || drift > Math.max(0.25, fd * 4)) { if (drift > fd) el.currentTime = t; if (el.paused) void el.play?.()?.catch?.(() => {}); }
      } else {
        // backwards or too fast: the element cannot play it, it is placed frame by frame
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - t) > fd / 2) el.currentTime = Math.max(0, t);
      }
      return el.readyState >= 2 ? el : null;
    },
    image(url) {
      if (images.has(url)) return images.get(url)!;
      const d = globalThis.document;
      if (!d || typeof Image !== "function") { images.set(url, null); return null; }
      const img = new Image();
      if (!/^(blob|data):/.test(url)) img.crossOrigin = "anonymous";
      img.src = url;
      const p: Promise<CanvasImageSource | null> = (typeof img.decode === "function" ? img.decode() : once(img, ["load"], 8000).then(() => undefined))
        .then(async () => (typeof createImageBitmap === "function" ? await createImageBitmap(img).catch(() => img) : img) as CanvasImageSource)
        .catch(() => null)
        .then((r) => { images.set(url, r); return r; });
      images.set(url, p);
      return p;
    },
    canvas(key, w, h, paint) {
      if (canvases.has(key)) {
        const c = canvases.get(key)!;
        if (!c || (c.width === Math.round(w) && c.height === Math.round(h))) return c;
      }
      const c = makeCanvas(w, h);
      const g = c && ctxOf(c);
      if (c && g && paint) paint(g);
      canvases.set(key, c && (g || !paint) ? c : null);
      return canvases.get(key)!;
    },
    beginFrame() { frame++; },
    endFrame() { for (const v of videos.values()) if (v.used < frame && !v.el.paused) v.el.pause(); },
    pauseAll() { for (const v of videos.values()) if (!v.el.paused) v.el.pause(); },
    dispose() {
      for (const v of videos.values()) { v.el.pause(); v.el.removeAttribute("src"); v.el.load?.(); }
      for (const i of images.values()) (i as { close?: () => void } | null)?.close?.();
      videos.clear(); images.clear(); canvases.clear();
    },
  };
  return pool;
}

// ── compositing ───────────────────────────────────────────────────────────────────────────────────────────────────

interface Env {
  pool: MediaPool;
  effects: EffectsFn | undefined;
  proxy: boolean;
  playing: boolean;
  rate: number;
  /** Last good frame of a clip (playing: a frame that is not ready yet shows the previous one). */
  last: Map<string, CanvasImageSource>;
  /** A newer draw started: this one does not composite. */
  stale(): boolean;
  background: string;
}
const isPromise = (x: unknown): x is Promise<unknown> => !!x && typeof (x as Promise<unknown>).then === "function";

function frameOf(l: Layer, p: Project, t: number, env: Env): FrameResult {
  const s = sourceOf(l.clip);
  const def = s && sources.get(s.kind);
  if (!s || !def) return null;
  const ctx: SourceContext = {
    width: p.width, height: p.height, project: p, time: t, clip: l.clip, playing: env.playing, rate: env.rate * (l.clip.speed || 1), proxy: env.proxy, pool: env.pool,
    renderNested: (q, nt, cv) => { const g = ctxOf(cv); return g ? drawProject(q, nt, { canvas: cv, ctx: g, width: cv.width, height: cv.height }, env) : undefined; },
  };
  try { return def.frameAt(s.source, l.time, ctx); } catch { return null; }
}

/** Draw a project at timeline time t into a target (seeking: a promise; playing: at once with the frames ready). */
function drawProject(p: Project, t: number, target: EffectTarget, env: Env): void | Promise<void> {
  const layers = layersAt(p, t);
  const frames: (CanvasImageSource | null)[] = new Array(layers.length).fill(null);
  const waits: Promise<unknown>[] = [];
  layers.forEach((l, i) => {
    if (l.kind !== "picture") return;
    const key = `${p.id}:${l.clip.id}`;
    const r = frameOf(l, p, t, env);
    if (isPromise(r)) {
      if (env.playing) { frames[i] = env.last.get(key) ?? null; void r.then((f) => { if (f) env.last.set(key, f); }, () => {}); }
      else waits.push(r.then((f) => { frames[i] = f; if (f) env.last.set(key, f); }, () => {}));
    } else { frames[i] = r; if (r) env.last.set(key, r); }
  });
  const finish = (): void => { if (!env.stale()) composite(p, t, layers, frames, target, env); };
  return waits.length ? Promise.all(waits).then(finish) : finish();
}

const measurer = (g: Ctx2D) => (s: string, font: string): number => { g.font = font; return g.measureText(s).width; };

function drawText(g: Ctx2D, lay: TextLayout): void {
  if (lay.box) {
    g.fillStyle = lay.box.color;
    g.beginPath();
    if (typeof g.roundRect === "function") g.roundRect(lay.box.x, lay.box.y, lay.box.w, lay.box.h, lay.box.radius); else g.rect(lay.box.x, lay.box.y, lay.box.w, lay.box.h);
    g.fill();
  }
  g.font = lay.font; g.textBaseline = "middle"; g.textAlign = "left"; g.fillStyle = lay.color;
  if (lay.shadow) { g.shadowColor = lay.shadow.color; g.shadowBlur = lay.shadow.blur; g.shadowOffsetX = lay.shadow.x; g.shadowOffsetY = lay.shadow.y; }
  for (const ln of lay.lines) g.fillText(ln.text, ln.x, ln.y);
}

function composite(p: Project, t: number, layers: readonly Layer[], frames: readonly (CanvasImageSource | null)[], target: EffectTarget, env: Env): void {
  const g = target.ctx, W = target.width, H = target.height;
  const box = letterbox(W, H, p.width / p.height), k = box.width / p.width;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.fillStyle = env.background;
  g.fillRect(0, 0, W, H);
  const base = (c: Ctx2D): void => { c.setTransform(k, 0, 0, k, box.x, box.y); };
  // the scratch layers effects need, made on first use at the target's size
  const scratch = (name: string): EffectTarget | null => {
    const cv = env.pool.canvas(`${name}:${W}x${H}`, W, H);
    const c = cv && ctxOf(cv);
    if (!cv || !c) return null;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.shadowColor = "transparent"; c.clearRect(0, 0, W, H);
    return { canvas: cv, ctx: c, width: W, height: H };
  };
  const paint = (c: Ctx2D, l: Layer, f: CanvasImageSource | null): void => {
    c.save();
    base(c);
    if (l.kind === "text") drawText(c, layoutText(l.clip.text ?? "", l.clip.style, p.width, p.height, measurer(c)));
    else if (f) {
      const [sw0, sh0] = sizeOf(f);
      const pl = placement(l.clip.style, sw0, sh0, p.width, p.height);
      if (pl.sw > 0 && pl.sh > 0) {
        c.translate(pl.cx, pl.cy);
        if (pl.rotate) c.rotate(pl.rotate);
        c.drawImage(f, pl.sx, pl.sy, pl.sw, pl.sh, -pl.w / 2, -pl.h / 2, pl.w, pl.h);
      }
    }
    c.restore();
  };
  layers.forEach((l, i) => {
    const f = frames[i] ?? null;
    if (l.kind === "picture" && !f) return;
    const fx = env.effects && l.effects.length ? env.effects : null;
    if (l.kind === "adjust") {
      if (!fx) return;
      const copy = scratch("adj"), out = scratch("fx");
      if (!copy || !out) return;
      copy.ctx.drawImage(target.canvas, 0, 0);
      try { fx(copy.canvas, l.effects, out, t); } catch { return; }
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = l.opacity; g.drawImage(out.canvas, 0, 0); g.restore();
      return;
    }
    if (fx) {
      const layer = scratch("layer"), out = scratch("fx");
      if (layer && out) {
        paint(layer.ctx, l, f);
        try { fx(layer.canvas, l.effects, out, t); } catch { return; }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = l.opacity; g.drawImage(out.canvas, 0, 0); g.restore();
        return;
      }
    }
    g.save(); g.globalAlpha = l.opacity; paint(g, l, f); g.restore();
  });
}

// ── renderer ──────────────────────────────────────────────────────────────────────────────────────────────────────

export interface RendererOptions {
  /** The canvas drawn on (its pixel size is the output size; the project is letterboxed into it). */
  canvas: AnyCanvas;
  /** The effect runner (march/studio/vfx's vfxEffects()); absent: effects are skipped. */
  effects?: EffectsFn | undefined;
  /** Proxies while editing (true), originals (false, export). Default true. */
  proxy?: boolean | Accessor<boolean> | (() => boolean) | undefined;
  /** Most video elements kept (default 8). */
  pool?: number | undefined;
  /** Colour behind the picture (letterbox bars, empty frames). Default black. */
  background?: string | undefined;
}
export interface Renderer {
  /** Seek every visible element to t, wait for its frame, composite. */
  drawAt(t: number): Promise<void>;
  /** Follow a transport: while it plays, elements play natively and each frame is drawn in the engine's render phase; paused, every seek or edit redraws. */
  play(transport: Transport): void;
  /** Stop following (elements pause). */
  stop(): void;
  /** Stop and let every element go. */
  dispose(): void;
  readonly canvas: AnyCanvas;
  readonly pool: MediaPool;
}

/** A frame compositor of a project on a canvas. @tr Bir projenin bir tuvaldeki kare birleştiricisi. */
export function renderer(project: Accessor<Project> | (() => Project), o: RendererOptions): Renderer {
  const pool = mediaPool(o.pool ?? 8);
  const last = new Map<string, CanvasImageSource>();
  const proxy = (): boolean => (typeof o.proxy === "function" ? o.proxy() : o.proxy ?? true);
  let token = 0, follow: (() => void) | null = null;
  const target = (): EffectTarget | null => {
    const g = ctxOf(o.canvas);
    return g ? { canvas: o.canvas, ctx: g, width: o.canvas.width, height: o.canvas.height } : null;
  };
  const env = (playing: boolean, rate: number, my: number): Env => ({
    pool, effects: o.effects, proxy: untrack(proxy), playing, rate, last, stale: () => my !== token, background: o.background ?? "#000",
  });
  const drawAt = async (t: number): Promise<void> => {
    const my = ++token, tg = target();
    if (!tg) return;
    pool.beginFrame();
    await drawProject(untrack(project), t, tg, env(false, 1, my));
  };
  const live = (t: number, rate: number): void => {
    const my = ++token, tg = target();
    if (!tg) return;
    pool.beginFrame();
    void drawProject(untrack(project), t, tg, env(true, rate, my));
    pool.endFrame();
  };
  const r: Renderer = {
    canvas: o.canvas, pool, drawAt,
    play(tp) {
      r.stop();
      follow = createRoot((dispose) => {
        effect(() => {
          if (tp.playing()) {
            const off = onFrame(() => live(untrack(tp.time), untrack(tp.rate)), { phase: "render", essential: true });
            return void effectCleanup(() => { off(); pool.pauseAll(); });
          }
          const t = tp.time(); project(); proxy();
          untrack(() => { void drawAt(t); });
        });
        return dispose;
      });
    },
    stop() { follow?.(); follow = null; pool.pauseAll(); },
    dispose() { r.stop(); token++; pool.dispose(); last.clear(); },
  };
  return r;
}

// ── export ────────────────────────────────────────────────────────────────────────────────────────────────────────

/** A frame handed to an encoder: a WebCodecs VideoFrame (close it when done). */
export interface VideoFrameLike { readonly timestamp: number; close(): void }
/** An encoder (WebCodecs + a muxer, e.g. from march/media-tools): takes frames, gives the file. It may run its codec in a Worker (VideoFrames are transferable). */
export type VideoEncoderFactory = (o: { width: number; height: number; fps: number; mimeType?: string | undefined; audio?: AudioBuffer | null | undefined }) => Promise<{ add(frame: VideoFrameLike, time: number): void | Promise<void>; finish(): Promise<Blob> }> | { add(frame: VideoFrameLike, time: number): void | Promise<void>; finish(): Promise<Blob> };
/** A stream recorder with the shape of march/capture/record's `recorder`. */
export type StreamRecorder = (stream: MediaStream, o: { mimeType?: string | undefined; videoBitsPerSecond?: number | undefined }) => { start(): void; stop(): Promise<Blob | null> };

export interface ExportOptions {
  /** Output size, px (default the project's). */
  width?: number | undefined;
  height?: number | undefined;
  /** Frames per second (default the project's). */
  fps?: number | undefined;
  /** Range, s (default the whole project). */
  from?: number | undefined;
  to?: number | undefined;
  mimeType?: string | undefined;
  videoBitsPerSecond?: number | undefined;
  /** Progress 0–1 with the frame number and the frame count. */
  onProgress?: ((fraction: number, frame: number, frames: number) => void) | undefined;
  /** Cancels the export (the promise rejects with an AbortError). */
  signal?: AbortSignal | undefined;
  /** Frame-by-frame path (preferred): a WebCodecs encoder + muxer. */
  encoder?: VideoEncoderFactory | undefined;
  /** Real-time fallback: canvas.captureStream + this recorder (march/capture/record). */
  recorder?: StreamRecorder | undefined;
  /** The mixed sound of the range (the audio engine's renderOffline). */
  audio?: ((project: Project, from: number, to: number) => Promise<AudioBuffer>) | undefined;
  /** The effect runner (march/studio/vfx's vfxEffects()). */
  effects?: EffectsFn | undefined;
  /** A notification when done (true, or your own title / body): useful when the export runs in the background. */
  notify?: boolean | { title?: string | undefined; body?: string | undefined } | undefined;
  background?: string | undefined;
}

const abortError = (): Error => (typeof DOMException === "function" ? new DOMException("Export cancelled", "AbortError") : Object.assign(new Error("Export cancelled"), { name: "AbortError" }));

/** Which export path a browser can take: "encoder" (frame by frame, WebCodecs), "recorder" (real time), or null. @tr Tarayıcının alabileceği dışa aktarma yolu. */
export function exportPath(o: Pick<ExportOptions, "encoder" | "recorder">): "encoder" | "recorder" | null {
  if (o.encoder && typeof (globalThis as { VideoFrame?: unknown }).VideoFrame === "function") return "encoder";
  const d = globalThis.document;
  const canStream = !!d && typeof (d.createElement("canvas") as { captureStream?: unknown }).captureStream === "function";
  return o.recorder && canStream ? "recorder" : null;
}

/**
 * Render a project to a video file. Frame by frame through an injected `encoder` (WebCodecs VideoFrames of an
 * OffscreenCanvas) when the browser has VideoFrame; otherwise in real time: the frames are drawn on a canvas paced at
 * `fps`, captured with canvas.captureStream and recorded by the injected `recorder` (march/capture/record), with the
 * audio played into the stream. Frames are drawn on the main thread because video elements decode only there; the
 * encoder may run its codec in a Worker. Progress and cancel (AbortSignal); originals, never proxies.
 * @tr Bir projeyi video dosyasına işler.
 */
export async function exportVideo(project: Project, o: ExportOptions = {}): Promise<Blob> {
  const W = Math.round(o.width ?? project.width), H = Math.round(o.height ?? project.height), fps = o.fps ?? project.fps ?? 30;
  const from = Math.max(0, o.from ?? 0), to = Math.max(from, o.to ?? projectDuration(project));
  const frames = Math.max(1, Math.round((to - from) * fps));
  const path = exportPath(o);
  if (!path) throw merr("M3124", globalThis.__MARCH_DEV__ !== false && "the video export has neither an encoder (WebCodecs) nor a recorder (canvas.captureStream). Fix: pass { encoder } or { recorder }, or export in a browser that has one of them");
  const check = (): void => { if (o.signal?.aborted) throw abortError(); };
  check();
  const canvas = makeCanvas(W, H, path === "encoder");
  const g = canvas && ctxOf(canvas);
  if (!canvas || !g) throw merr("M3125", globalThis.__MARCH_DEV__ !== false && "there is no 2D canvas to render the video on. Fix: export in a browser (or pass an OffscreenCanvas-capable environment)");
  const target: EffectTarget = { canvas, ctx: g, width: W, height: H };
  const pool = mediaPool(8), last = new Map<string, CanvasImageSource>();
  const env: Env = { pool, effects: o.effects, proxy: false, playing: false, rate: 1, last, stale: () => false, background: o.background ?? "#000" };
  const sound = o.audio ? await o.audio(project, from, to) : null;
  check();
  let blob: Blob | null = null;
  try {
    if (path === "encoder") {
      const VF = (globalThis as unknown as { VideoFrame: new (src: AnyCanvas, init: { timestamp: number; duration: number }) => VideoFrameLike }).VideoFrame;
      const enc = await o.encoder!({ width: W, height: H, fps, mimeType: o.mimeType, audio: sound });
      for (let i = 0; i < frames; i++) {
        check();
        pool.beginFrame();
        await drawProject(project, from + i / fps, target, env);
        await enc.add(new VF(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }), i / fps);
        o.onProgress?.((i + 1) / frames, i + 1, frames);
      }
      check();
      blob = await enc.finish();
    } else {
      const cv = canvas as HTMLCanvasElement & { captureStream(fps?: number): MediaStream };
      const stream = cv.captureStream(0);
      const track = stream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
      let actx: AudioContext | null = null, src: AudioBufferSourceNode | null = null;
      if (sound && typeof AudioContext === "function") {
        actx = new AudioContext({ sampleRate: sound.sampleRate });
        const dest = actx.createMediaStreamDestination();
        src = actx.createBufferSource(); src.buffer = sound; src.connect(dest);
        for (const at of dest.stream.getAudioTracks()) stream.addTrack(at);
      }
      const rec = o.recorder!(stream, { mimeType: o.mimeType, videoBitsPerSecond: o.videoBitsPerSecond });
      // the first frame is ready before recording starts; then frames are paced at real time
      pool.beginFrame();
      await drawProject(project, from, target, env);
      rec.start(); src?.start();
      const t0 = performance.now();
      try {
        for (let i = 0; i < frames; i++) {
          check();
          if (i) { pool.beginFrame(); await drawProject(project, from + i / fps, target, env); }
          track?.requestFrame?.();
          o.onProgress?.((i + 1) / frames, i + 1, frames);
          const due = t0 + ((i + 1) * 1000) / fps - performance.now();
          if (due > 0) await wait(due);
        }
      } finally {
        blob = await rec.stop();
        try { src?.stop(); } catch { /* not started */ }
        void actx?.close();
        for (const tr of stream.getTracks()) tr.stop();
      }
      check();
      if (!blob) throw merr("M3126", globalThis.__MARCH_DEV__ !== false && "the recorder gave no file. Fix: check that the browser can record the chosen type (MediaRecorder.isTypeSupported), or use the encoder");
    }
  } finally {
    pool.dispose();
  }
  if (o.notify) {
    const own = typeof o.notify === "object" ? o.notify : {};
    void import("../managers/notification/index.ts").then((m) => m.notifications().notify({ title: own.title ?? "Export finished", body: own.body ?? `${project.name ?? "Video"} · ${Math.round(blob!.size / 1024)} KB`, kind: "success" })).catch(() => {});
  }
  return blob;
}

// ── open a file in the editor ─────────────────────────────────────────────────────────────────────────────────────

/** The media kind of a file from its type (or name). @tr Bir dosyanın medya türü. */
export function mediaKindOf(type: string, name = ""): "video" | "audio" | "image" {
  if (type.startsWith("image/") || isImageUrl(name)) return "image";
  if (type.startsWith("audio/") || /\.(mp3|wav|ogg|oga|m4a|aac|flac|opus|weba)$/i.test(name)) return "audio";
  return "video";
}

/** Duration and size of a media URL (a media element reads its metadata; undefined where none can). @tr Bir medya adresinin süresi ve boyutu. */
export function probeMedia(url: string, kind: "video" | "audio" | "image", timeout = 8000): Promise<{ duration?: number; width?: number; height?: number }> {
  const d = globalThis.document;
  if (!d) return Promise.resolve({});
  if (kind === "image") {
    if (typeof Image !== "function") return Promise.resolve({});
    const img = new Image();
    img.src = url;
    return once(img, ["load", "error"], timeout).then(() => (img.naturalWidth ? { width: img.naturalWidth, height: img.naturalHeight } : {}));
  }
  const el = d.createElement(kind === "audio" ? "audio" : "video") as HTMLVideoElement;
  el.preload = "metadata"; el.muted = true;
  el.src = url;
  return once(el, ["loadedmetadata", "error"], timeout).then(() => {
    const out: { duration?: number; width?: number; height?: number } = {};
    if (Number.isFinite(el.duration) && el.duration > 0) out.duration = el.duration;
    if (el.videoWidth) { out.width = el.videoWidth; out.height = el.videoHeight; }
    el.removeAttribute("src"); el.load?.();
    return out;
  });
}

export interface OpenOptions {
  /** The studio to add to (default: a new one with an empty project). */
  studio?: Studio | undefined;
  /** Where the clip goes: a time, "playhead" (default) or "end". */
  at?: number | "playhead" | "end" | undefined;
  /** The media kind (default from the file's type). */
  kind?: "video" | "audio" | "image" | undefined;
  /** Its length, s (default probed; images 5 s). */
  duration?: number | undefined;
  name?: string | undefined;
  /** How the clip lands: "insert" (default, later clips move right), "overwrite" or "free". */
  mode?: "insert" | "overwrite" | "free" | undefined;
  /** Stored as-is in the MediaRef's `meta` (camera sessions: { kind, duration, filter, facing, segments, track, clicks, keys … }); meta.kind "photo" makes an image clip (default 3 s), meta.duration is used instead of probing. */
  meta?: Record<string, unknown> | undefined;
}

/**
 * Open a file or a Blob in an editor: it joins project.media (src = an object URL, duration probed) and a clip of it
 * lands at the playhead (or `at`) on the first track of its kind (video for video and images, audio for sound; made
 * when there is none). One undo step. @tr Bir dosyayı düzenleyicide açar.
 */
export async function openInEditor(file: Blob, o: OpenOptions = {}): Promise<Studio> {
  const name = o.name ?? (file as File).name ?? undefined;
  const photo = o.meta?.["kind"] === "photo";
  const kind = photo ? "image" : o.kind ?? mediaKindOf(file.type || "", name ?? "");
  const url = URL.createObjectURL(file);
  const given = o.duration ?? (typeof o.meta?.["duration"] === "number" && !photo ? (o.meta["duration"] as number) : undefined);
  const meta = given != null || photo ? {} : await probeMedia(url, kind);
  const duration = given ?? meta.duration ?? (photo ? 3 : 5);
  const s = o.studio ?? (await import("./core.ts")).studio();
  const trackKind = kind === "audio" ? "audio" : "video";
  const id = newId("media");
  s.group("open", () => {
    s.do("addMedia", { id, src: url, kind, duration, width: meta.width, height: meta.height, name, ...(o.meta ? { meta: o.meta } : null) });
    if (!s.project().tracks.some((t) => t.kind === trackKind)) s.do("addTrack", { kind: trackKind });
    const track = s.project().tracks.find((t) => t.kind === trackKind)!;
    const p = s.project();
    const start = typeof o.at === "number" ? Math.max(0, o.at) : o.at === "end" ? Math.max(0, ...p.clips.filter((c) => c.track === track.id).map(clipEnd)) : s.playhead();
    s.do("addClip", { track: track.id, start, in: 0, out: duration, sourceDuration: kind === "image" ? undefined : duration, source: { media: id }, name }, o.mode ?? "insert");
  });
  return s;
}
