// march/media-lib/share: one picture or video → every size the places it goes to want (story, posts, covers, short and
// long video, messaging, e-mail). Generic names only: a template says what it is ("Story 9:16"), never whose it is.
//   const outs = await renderOutputs(blob, ["story", "post-square", "cover-wide"], { focus: { x: 0.4, y: 0.3 } })
//   await shareFiles(outs, { title: "Trip" })      // the system share sheet with files, else one download per file
// Images are drawn on a canvas (blur-fill: a blurred cover behind the contained picture; JPEG / WebP quality is searched
// to fit `maxBytes`). Videos are drawn frame by frame on a canvas and recorded with MediaRecorder (the element's sound
// joins through Web Audio, or its own captureStream), trimmed to `maxDuration` and, for stories, split into parts. A
// later codec module plugs in through the `encoder` option (WebCodecs); nothing here needs it.
import type { MediaAsset, MediaLibrary } from "./types.ts";
import { clamp } from "../core/util.ts";

/** Where a template belongs in a picker. */
export type ShareGroup = "story" | "post" | "cover" | "video" | "custom";
/** The file type a template asks for. */
export type ShareFormat = "image/jpeg" | "image/webp" | "image/png" | "video/webm" | "video/mp4";
/** Pixels at each edge that an app's own buttons and captions cover (short-video and story apps). */
export interface SafeArea { top: number; bottom: number; left: number; right: number }

/** One output size. */
export interface ShareTemplate {
  id: string;
  /** Generic English name ("Story 9:16"); components translate it. */
  label: string;
  group: ShareGroup;
  /** Pixels. With `keepAspect`, the largest box the output fits inside. */
  width: number;
  height: number;
  /** Seconds a video may last (longer sources are trimmed, or split with `split`). */
  maxDuration?: number | undefined;
  /** Largest file in bytes (images: quality, then size, is lowered until it fits; videos: the bitrate follows). */
  maxBytes?: number | undefined;
  /** Edges covered by the app's own UI, in template pixels. */
  safeArea?: SafeArea | undefined;
  /** Frames per second of a video output (default 30). */
  fps?: number | undefined;
  /** The file type for images, or for videos when it is a video type. */
  format: ShareFormat;
  /** The video type when the source is a video and `format` is an image type (default "video/webm"). */
  videoFormat?: "video/webm" | "video/mp4" | undefined;
  /** Always a still image, even from a video (covers, thumbnails): the frame at the trim start. */
  still?: boolean | undefined;
  /** Split a longer video into `maxDuration` parts instead of trimming it (stories). */
  split?: boolean | undefined;
  /** Keep the source's own aspect, scaled down to fit width × height (messaging, e-mail): no crop. */
  keepAspect?: boolean | undefined;
}

/** A template with the defaults filled in: `defineShareTemplate({ id: "poster", label: "Poster A3", width: 2480, height: 3508 })`. */
export function defineShareTemplate(t: Partial<ShareTemplate> & Pick<ShareTemplate, "id" | "width" | "height">): ShareTemplate {
  if (!(t.width > 0 && t.height > 0)) throw new RangeError(`share template "${t.id}": width and height must be > 0`);
  return { label: t.id, group: "custom", format: "image/jpeg", ...t };
}

const MB = 1024 * 1024;
/** The built-in templates, generic names only. */
export const SHARE_TEMPLATES: readonly ShareTemplate[] = [
  { id: "story", label: "Story 9:16", group: "story", width: 1080, height: 1920, format: "image/jpeg", maxDuration: 15, split: true, fps: 30, safeArea: { top: 250, bottom: 340, left: 0, right: 0 } },
  { id: "post-square", label: "Square post", group: "post", width: 1080, height: 1080, format: "image/jpeg", maxDuration: 60 },
  { id: "post-portrait", label: "Portrait post 4:5", group: "post", width: 1080, height: 1350, format: "image/jpeg", maxDuration: 60 },
  { id: "post-landscape", label: "Landscape post", group: "post", width: 1080, height: 566, format: "image/jpeg", maxDuration: 60 },
  { id: "pin", label: "Pin 2:3", group: "post", width: 1000, height: 1500, format: "image/jpeg" },
  { id: "cover-wide", label: "Wide cover 16:9", group: "cover", width: 1920, height: 1080, format: "image/jpeg", still: true },
  { id: "video-thumbnail", label: "Video thumbnail", group: "cover", width: 1280, height: 720, format: "image/jpeg", maxBytes: 2 * MB, still: true },
  { id: "profile-banner", label: "Profile banner 3:1", group: "cover", width: 1500, height: 500, format: "image/jpeg", still: true },
  { id: "page-cover", label: "Page cover", group: "cover", width: 820, height: 312, format: "image/jpeg", still: true },
  { id: "short-video", label: "Short video 9:16", group: "video", width: 1080, height: 1920, format: "video/webm", maxDuration: 60, fps: 30, safeArea: { top: 160, bottom: 480, left: 0, right: 140 } },
  { id: "long-video", label: "Long video 16:9", group: "video", width: 1920, height: 1080, format: "video/webm", fps: 30 },
  { id: "messaging", label: "Messaging (≤16 MB)", group: "custom", width: 1600, height: 1600, format: "image/jpeg", maxBytes: 16 * MB, keepAspect: true },
  { id: "email", label: "E-mail (≤25 MB)", group: "custom", width: 2048, height: 2048, format: "image/jpeg", maxBytes: 25 * MB, keepAspect: true },
];

/** Looks templates up by id (unknown ids are skipped); templates pass through. */
export function resolveTemplates(list: readonly (string | ShareTemplate)[] | undefined, from: readonly ShareTemplate[] = SHARE_TEMPLATES): ShareTemplate[] {
  if (!list) return [...from];
  return list.flatMap((x) => (typeof x === "string" ? from.filter((t) => t.id === x) : [x]));
}

// ------------------------------------------------------------------ geometry
export interface Size { w: number; h: number }
/** A rectangle in source pixels (it may reach outside the source: contain letterboxes). */
export interface CropRect { x: number; y: number; w: number; h: number }
export type FitMode = "cover" | "contain" | "blur-fill";
export interface FitOptions {
  /** The point to keep in view, 0–1 of the source (default the center). */
  focus?: { x: number; y: number } | undefined;
  mode?: FitMode | undefined;
}


/**
 * The part of the source that fills the destination. cover: the largest rect of the destination's aspect inside the
 * source, centered on the focus as far as the edges allow; contain / blur-fill: the whole source, centered, the rect
 * reaching past it on one axis (the bars). Draw it with `drawImage(src, 0, 0, sw, sh, …placeRect(rect, src, dst))`.
 */
export function fitCrop(src: Size, dst: Size, o: FitOptions = {}): CropRect {
  const fx = clamp(o.focus?.x ?? 0.5, 0, 1), fy = clamp(o.focus?.y ?? 0.5, 0, 1);
  if (!(src.w > 0 && src.h > 0 && dst.w > 0 && dst.h > 0)) return { x: 0, y: 0, w: src.w, h: src.h };
  const cover = (o.mode ?? "cover") === "cover";
  const s = cover ? Math.max(dst.w / src.w, dst.h / src.h) : Math.min(dst.w / src.w, dst.h / src.h);
  const w = dst.w / s, h = dst.h / s;
  if (!cover) return { x: (src.w - w) / 2, y: (src.h - h) / 2, w, h };
  return { x: clamp(fx * src.w - w / 2, 0, src.w - w), y: clamp(fy * src.h - h / 2, 0, src.h - h), w, h };
}

/** Where the whole source lands in the destination for a crop rect: `[dx, dy, dw, dh]`. */
export function placeRect(rect: CropRect, src: Size, dst: Size): [number, number, number, number] {
  const sx = dst.w / rect.w, sy = dst.h / rect.h;
  return [-rect.x * sx, -rect.y * sy, src.w * sx, src.h * sy];
}

/** The pixel size of a template's output for a source (keepAspect fits inside, never enlarging). */
export function outputSize(t: ShareTemplate, src: Size): Size {
  if (!t.keepAspect || !(src.w > 0 && src.h > 0)) return { w: t.width, h: t.height };
  const s = Math.min(1, t.width / src.w, t.height / src.h);
  return { w: Math.max(1, Math.round(src.w * s)), h: Math.max(1, Math.round(src.h * s)) };
}

/** The time ranges a template takes from `[start, end]`: trimmed to maxDuration, or split into parts with `split`. */
export function segmentsOf(t: ShareTemplate, start: number, end: number): [number, number][] {
  const max = t.maxDuration;
  if (!max || end - start <= max + 0.05) return [[start, end]];
  if (!t.split) return [[start, start + max]];
  const out: [number, number][] = [];
  for (let a = start; a < end - 0.05; a += max) out.push([a, Math.min(end, a + max)]);
  return out;
}

// ------------------------------------------------------------------ sources
/** What renderOutputs accepts: a file, an element, or an asset of a library. */
export type ShareSource = Blob | HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | { asset: MediaAsset; library: MediaLibrary };

interface Loaded {
  kind: "image" | "video";
  el: CanvasImageSource;
  size: Size;
  video?: HTMLVideoElement;
  duration?: number;
  dispose(): void;
}

const doc = (): Document => globalThis.document;
const isVideoEl = (x: unknown): x is HTMLVideoElement => typeof HTMLVideoElement !== "undefined" && x instanceof HTMLVideoElement;
const isImageEl = (x: unknown): x is HTMLImageElement => typeof HTMLImageElement !== "undefined" && x instanceof HTMLImageElement;
const isCanvasEl = (x: unknown): x is HTMLCanvasElement => typeof HTMLCanvasElement !== "undefined" && x instanceof HTMLCanvasElement;
const isLibSource = (x: unknown): x is { asset: MediaAsset; library: MediaLibrary } => !!x && typeof x === "object" && "asset" in x && "library" in x;

function once(el: EventTarget, ok: string, signal?: AbortSignal): Promise<void> {
  return new Promise((res, rej) => {
    const done = (): void => { off(); res(); };
    const fail = (): void => { off(); rej(new Error("media could not be loaded")); };
    const abort = (): void => { off(); rej(abortError()); };
    const off = (): void => { el.removeEventListener(ok, done); el.removeEventListener("error", fail); signal?.removeEventListener("abort", abort); };
    el.addEventListener(ok, done); el.addEventListener("error", fail); signal?.addEventListener("abort", abort);
  });
}
const abortError = (): Error => { const e = new Error("aborted"); e.name = "AbortError"; return e; };

async function videoFrom(src: string, cross: string | null, signal?: AbortSignal): Promise<HTMLVideoElement> {
  const v = doc().createElement("video");
  v.preload = "auto"; v.playsInline = true; v.crossOrigin = cross;
  const meta = once(v, "loadeddata", signal);
  v.src = src;
  await meta;
  return v;
}
async function imageFrom(src: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  const img = doc().createElement("img");
  img.decoding = "async";
  const ready = once(img, "load", signal);
  img.src = src;
  await ready;
  return img;
}

async function load(source: ShareSource, signal?: AbortSignal): Promise<Loaded> {
  if (isLibSource(source)) {
    const blob = await source.library.blob(source.asset.id);
    if (!blob) throw new Error(`asset ${source.asset.id} has no file`);
    return load(blob, signal);
  }
  if (isCanvasEl(source)) return { kind: "image", el: source, size: { w: source.width, h: source.height }, dispose() {} };
  if (isImageEl(source)) {
    if (!source.complete || !source.naturalWidth) await once(source, "load", signal);
    return { kind: "image", el: source, size: { w: source.naturalWidth, h: source.naturalHeight }, dispose() {} };
  }
  if (isVideoEl(source)) {
    // an own element: the page's player keeps playing (or not) and keeps its sound routing
    const src = source.currentSrc || source.src;
    if (!src) throw new Error("the video element has no src (a MediaStream cannot be rendered)");
    const v = await videoFrom(src, source.crossOrigin, signal);
    return { kind: "video", el: v, video: v, size: { w: v.videoWidth, h: v.videoHeight }, duration: v.duration, dispose: () => { v.removeAttribute("src"); v.load(); } };
  }
  const blob = source as Blob;
  const url = URL.createObjectURL(blob);
  try {
    if (blob.type.startsWith("video/")) {
      const v = await videoFrom(url, null, signal);
      return { kind: "video", el: v, video: v, size: { w: v.videoWidth, h: v.videoHeight }, duration: v.duration, dispose: () => { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); } };
    }
    const img = await imageFrom(url, signal);
    return { kind: "image", el: img, size: { w: img.naturalWidth, h: img.naturalHeight }, dispose: () => URL.revokeObjectURL(url) };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}

/** A still of the source to show in pickers: `{ url, kind, width, height, duration, revoke }` (a video gives its first frame). */
export async function sourcePreview(source: ShareSource, opts: { at?: number; signal?: AbortSignal } = {}): Promise<{ url: string; kind: "image" | "video"; width: number; height: number; duration?: number | undefined; revoke(): void }> {
  if (isLibSource(source) && source.asset.kind === "image") {
    const url = await source.library.url(source.asset.id);
    if (url) return { url, kind: "image", width: source.asset.width ?? 0, height: source.asset.height ?? 0, revoke() {} };
  }
  if (!isLibSource(source) && !isVideoEl(source) && !isCanvasEl(source) && !isImageEl(source) && !(source as Blob).type.startsWith("video/")) {
    const url = URL.createObjectURL(source as Blob);
    const img = await imageFrom(url, opts.signal).catch((e) => { URL.revokeObjectURL(url); throw e; });
    return { url, kind: "image", width: img.naturalWidth, height: img.naturalHeight, revoke: () => URL.revokeObjectURL(url) };
  }
  if (isImageEl(source)) { const l = await load(source, opts.signal); return { url: source.currentSrc || source.src, kind: "image", width: l.size.w, height: l.size.h, revoke() {} }; }
  const l = await load(source, opts.signal);
  try {
    if (l.video) await seek(l.video, Math.min(opts.at ?? 0.05, Math.max(0, (l.duration ?? 0) - 0.05)), opts.signal);
    const cv = canvas(l.size.w, l.size.h);
    cv.getContext("2d")?.drawImage(l.el, 0, 0);
    const blob = await toBlob(cv, "image/jpeg", 0.85);
    if (!blob) throw new Error("could not read a frame");
    const url = URL.createObjectURL(blob);
    return { url, kind: l.kind, width: l.size.w, height: l.size.h, duration: l.duration, revoke: () => URL.revokeObjectURL(url) };
  } finally { l.dispose(); }
}

function seek(v: HTMLVideoElement, t: number, signal?: AbortSignal): Promise<void> {
  if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) return Promise.resolve();
  const p = once(v, "seeked", signal);
  v.currentTime = t;
  return p;
}

// ------------------------------------------------------------------ drawing
function canvas(w: number, h: number): HTMLCanvasElement {
  const c = doc().createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
function toBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((res) => c.toBlob((b) => res(b), type, quality));
}

/** Draws one frame of the source on a canvas for a template (cover, contain with a background, or blur-fill). */
export function drawFit(ctx: CanvasRenderingContext2D, el: CanvasImageSource, src: Size, dst: Size, o: FitOptions & { background?: string | undefined; blur?: HTMLCanvasElement | undefined } = {}): void {
  const mode = o.mode ?? "cover";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (mode !== "cover") {
    ctx.fillStyle = o.background ?? "#000";
    ctx.fillRect(0, 0, dst.w, dst.h);
  }
  if (mode === "blur-fill") {
    // a blurred cover: the cover drawn tiny, then stretched back (smoothing blurs it, in every browser, no ctx.filter)
    const r = fitCrop(src, dst, { focus: o.focus, mode: "cover" });
    const tiny = o.blur ?? canvas(Math.max(4, Math.round(dst.w / 24)), Math.max(4, Math.round(dst.h / 24)));
    const tc = tiny.getContext("2d");
    if (tc) {
      tc.imageSmoothingEnabled = true;
      tc.drawImage(el, r.x, r.y, r.w, r.h, 0, 0, tiny.width, tiny.height);
      ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, 0, 0, dst.w, dst.h);
      ctx.fillStyle = "rgba(0,0,0,.18)";
      ctx.fillRect(0, 0, dst.w, dst.h);
    }
  }
  const rect = fitCrop(src, dst, { focus: o.focus, mode: mode === "cover" ? "cover" : "contain" });
  const [dx, dy, dw, dh] = placeRect(rect, src, dst);
  ctx.drawImage(el, 0, 0, src.w, src.h, dx, dy, dw, dh);
}

const imageType = (t: ShareTemplate): string => (t.format.startsWith("image/") ? t.format : "image/jpeg");

/** Encodes a canvas, lowering quality (JPEG / WebP) and then size until the file fits `maxBytes`. */
async function encodeImage(c: HTMLCanvasElement, type: string, maxBytes: number | undefined, redraw: (w: number, h: number) => HTMLCanvasElement): Promise<{ blob: Blob; width: number; height: number }> {
  const lossy = type !== "image/png";
  let cv = c;
  for (let round = 0; round < 4; round++) {
    const best = await toBlob(cv, type, lossy ? 0.92 : undefined);
    if (!best) throw new Error(`${type} is not supported here`);
    if (!maxBytes || best.size <= maxBytes) return { blob: best, width: cv.width, height: cv.height };
    if (lossy) {
      // quality search: the highest quality that fits
      let lo = 0.4, hi = 0.92, fit: Blob | null = null;
      for (let i = 0; i < 6; i++) {
        const q = (lo + hi) / 2, b = await toBlob(cv, type, q);
        if (b && b.size <= maxBytes) { fit = b; lo = q; } else hi = q;
      }
      if (fit) return { blob: fit, width: cv.width, height: cv.height };
    }
    // still too large: smaller pixels, then search again
    const s = Math.max(0.5, Math.sqrt(maxBytes / best.size) * 0.95);
    cv = redraw(Math.max(1, Math.round(cv.width * s)), Math.max(1, Math.round(cv.height * s)));
  }
  const last = await toBlob(cv, type, lossy ? 0.4 : undefined);
  if (!last) throw new Error(`${type} is not supported here`);
  return { blob: last, width: cv.width, height: cv.height };
}

// ------------------------------------------------------------------ video
/** A recorder for one output: the default uses MediaRecorder; the codec module gives a WebCodecs one. */
export interface ShareRecorder {
  /** Called after each frame is drawn on the canvas (a WebCodecs encoder grabs it here). */
  frame?(time: number): void;
  /** Ends the recording and gives the file. */
  stop(): Promise<Blob>;
}
/** Starts recording a canvas: `(canvas, { audio, mimeType, fps, bitrate, template }) => ShareRecorder`. */
export type ShareEncoder = (canvas: HTMLCanvasElement, o: { audio: readonly MediaStreamTrack[]; mimeType: string; fps: number; bitrate: number | undefined; template: ShareTemplate }) => ShareRecorder;

const VIDEO_TYPES: Record<string, string[]> = {
  "video/webm": ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"],
  "video/mp4": ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/mp4"],
};
/** The best MediaRecorder type for a wished format (the other container when that one cannot be recorded); null: none. */
export function recorderType(want: "video/webm" | "video/mp4" = "video/webm"): string | null {
  const MR = (globalThis as { MediaRecorder?: { isTypeSupported?(t: string): boolean } }).MediaRecorder;
  if (!MR) return null;
  const other = want === "video/webm" ? "video/mp4" : "video/webm";
  for (const t of [...VIDEO_TYPES[want]!, ...VIDEO_TYPES[other]!]) if (MR.isTypeSupported?.(t)) return t;
  return null;
}

/** The default encoder: MediaRecorder over the canvas stream plus the source's sound. */
export const mediaRecorderEncoder: ShareEncoder = (cv, o) => {
  const stream = (cv as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(o.fps);
  for (const tr of o.audio) stream.addTrack(tr.clone());
  const chunks: Blob[] = [];
  const rec = new MediaRecorder(stream, { mimeType: o.mimeType, ...(o.bitrate ? { videoBitsPerSecond: o.bitrate } : {}) });
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.start(1000);
  return {
    stop: () => new Promise<Blob>((res) => {
      rec.onstop = () => { for (const tr of stream.getTracks()) tr.stop(); res(new Blob(chunks, { type: o.mimeType.split(";")[0] ?? o.mimeType })); };
      if (rec.state === "inactive") rec.onstop(new Event("stop")); else rec.stop();
    }),
  };
};

/** The sound of a playing video as tracks, without playing it aloud (Web Audio), or through captureStream. */
function audioOf(v: HTMLVideoElement): { tracks: MediaStreamTrack[]; close(): void } {
  const Ctx = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  try {
    if (Ctx) {
      const ctx = new Ctx();
      const node = ctx.createMediaElementSource(v);
      const out = ctx.createMediaStreamDestination();
      node.connect(out);
      void ctx.resume?.();
      return { tracks: out.stream.getAudioTracks(), close: () => void ctx.close() };
    }
  } catch { /* fall through */ }
  const cap = (v as HTMLVideoElement & { captureStream?(): MediaStream; mozCaptureStream?(): MediaStream });
  const s = cap.captureStream?.() ?? cap.mozCaptureStream?.();
  return { tracks: s?.getAudioTracks() ?? [], close() {} };
}

/** Calls `fn(time)` for every new video frame (requestVideoFrameCallback, else the motion engine's clock). */
async function eachFrame(v: HTMLVideoElement, fn: (t: number) => void): Promise<() => void> {
  const rvfc = (v as HTMLVideoElement & { requestVideoFrameCallback?(cb: (now: number, m: { mediaTime: number }) => void): number; cancelVideoFrameCallback?(id: number): void });
  if (rvfc.requestVideoFrameCallback) {
    let id = 0, live = true;
    const step = (_: number, m: { mediaTime: number }): void => { if (!live) return; fn(m.mediaTime); id = rvfc.requestVideoFrameCallback!(step); };
    id = rvfc.requestVideoFrameCallback(step);
    return () => { live = false; rvfc.cancelVideoFrameCallback?.(id); };
  }
  const { onFrame } = await import("../motion/engine/clock.ts");
  let last = -1;
  // essential: a recording must not stop when the user pauses animations
  return onFrame(() => { if (v.currentTime !== last) { last = v.currentTime; fn(last); } }, { essential: true });
}

// ------------------------------------------------------------------ render
/** One rendered file. */
export interface ShareOutput {
  template: ShareTemplate;
  blob: Blob;
  width: number;
  height: number;
  /** Seconds (videos). */
  duration?: number | undefined;
  /** 1-based part number when a video was split (stories). */
  part?: number | undefined;
  /** Number of parts the template's video was split into. */
  parts?: number | undefined;
}
/** Progress of one template: 0–1. */
export interface ShareProgress { index: number; template: ShareTemplate; progress: number }
export interface RenderOptions extends FitOptions {
  /** Bars of contain mode (default black). */
  background?: string | undefined;
  onProgress?: ((p: ShareProgress) => void) | undefined;
  signal?: AbortSignal | undefined;
  /** Seconds of a video to use: [start, end]. */
  trim?: readonly [number, number] | undefined;
  /** Records video outputs (default MediaRecorder); the codec module passes a WebCodecs one. */
  encoder?: ShareEncoder | undefined;
}

/**
 * Renders the source for every template. Images: one canvas each. Videos: played once in real time, every template
 * drawn on its own canvas per frame and recorded (stories split into parts); still templates take the trim start.
 */
export async function renderOutputs(source: ShareSource, templates: readonly (string | ShareTemplate)[], o: RenderOptions = {}): Promise<ShareOutput[]> {
  const list = resolveTemplates(templates);
  const signal = o.signal;
  if (signal?.aborted) throw abortError();
  const src = await load(source, signal);
  const report = (index: number, progress: number): void => o.onProgress?.({ index, template: list[index]!, progress: clamp(progress, 0, 1) });
  const fit = { focus: o.focus, mode: o.mode, background: o.background };
  const still = async (t: ShareTemplate): Promise<ShareOutput> => {
    const size = outputSize(t, src.size);
    const draw = (w: number, h: number): HTMLCanvasElement => {
      const cv = canvas(w, h), ctx = cv.getContext("2d");
      if (!ctx) throw new Error("no 2D canvas here");
      drawFit(ctx, src.el, src.size, { w, h }, fit);
      return cv;
    };
    const r = await encodeImage(draw(size.w, size.h), imageType(t), t.maxBytes, draw);
    return { template: t, blob: r.blob, width: r.width, height: r.height };
  };
  try {
    const out: (ShareOutput[] | undefined)[] = new Array(list.length);
    const videoJobs: number[] = [];
    if (src.video) {
      const [a] = o.trim ?? [0];
      await seek(src.video, clamp(a, 0, src.duration ?? 0), signal);
    }
    for (let i = 0; i < list.length; i++) {
      const t = list[i]!;
      if (src.kind === "video" && !t.still) { videoJobs.push(i); continue; }
      if (signal?.aborted) throw abortError();
      report(i, 0);
      out[i] = [await still(t)];
      report(i, 1);
    }
    if (videoJobs.length && src.video) {
      const recs = await recordVideo(src as Loaded & { video: HTMLVideoElement }, videoJobs.map((i) => list[i]!), o, (j, p) => report(videoJobs[j]!, p));
      videoJobs.forEach((i, j) => { out[i] = recs[j]; });
    }
    return out.flatMap((x) => x ?? []);
  } finally { src.dispose(); }
}

async function recordVideo(src: Loaded & { video: HTMLVideoElement }, list: ShareTemplate[], o: RenderOptions, report: (j: number, p: number) => void): Promise<ShareOutput[][]> {
  const v = src.video, dur = src.duration && Number.isFinite(src.duration) ? src.duration : 0;
  const start = clamp(o.trim?.[0] ?? 0, 0, dur), stop = clamp(o.trim?.[1] ?? dur, start, dur);
  const encoder = o.encoder ?? mediaRecorderEncoder;
  if (!o.encoder && typeof MediaRecorder === "undefined") throw new Error("video recording is not supported here (no MediaRecorder)");
  const jobs = list.map((t) => {
    const size = outputSize(t, src.size);
    const want = t.format.startsWith("video/") ? (t.format as "video/webm" | "video/mp4") : t.videoFormat ?? "video/webm";
    const mimeType = o.encoder ? want : recorderType(want);
    if (!mimeType) throw new Error(`${want} cannot be recorded here`);
    const segs = segmentsOf(t, start, stop);
    const cv = canvas(size.w, size.h);
    const longest = Math.max(...segs.map(([a, b]) => b - a));
    const bitrate = t.maxBytes && longest > 0 ? Math.max(250_000, Math.min(8_000_000, (t.maxBytes * 8 * 0.9) / longest - 128_000)) : undefined;
    return { t, size, mimeType, segs, cv, ctx: cv.getContext("2d")!, blur: canvas(Math.max(4, Math.round(size.w / 24)), Math.max(4, Math.round(size.h / 24))), bitrate, seg: -1, rec: null as ShareRecorder | null, done: [] as Promise<ShareOutput>[], end: segs[segs.length - 1]![1] };
  });
  const passEnd = Math.max(...jobs.map((j) => j.end));
  const audio = audioOf(v);
  let stopFrames: (() => void) | null = null;
  const draw = (j: (typeof jobs)[number]): void => drawFit(j.ctx, v, src.size, { w: j.size.w, h: j.size.h }, { focus: o.focus, mode: o.mode, background: o.background, blur: j.blur });
  const startSeg = (j: (typeof jobs)[number], k: number): void => {
    j.seg = k;
    draw(j);
    j.rec = encoder(j.cv, { audio: audio.tracks, mimeType: j.mimeType, fps: j.t.fps ?? 30, bitrate: j.bitrate, template: j.t });
  };
  const endSeg = (j: (typeof jobs)[number]): void => {
    const rec = j.rec, k = j.seg, [a, b] = j.segs[k]!;
    j.rec = null;
    if (rec) j.done.push(rec.stop().then((blob) => ({ template: j.t, blob, width: j.size.w, height: j.size.h, duration: b - a, ...(j.segs.length > 1 ? { part: k + 1, parts: j.segs.length } : {}) })));
  };
  try {
    await new Promise<void>((resolve, reject) => {
      const abort = (): void => reject(abortError());
      o.signal?.addEventListener("abort", abort, { once: true });
      const tick = (time: number): void => {
        for (let n = 0; n < jobs.length; n++) {
          const j = jobs[n]!;
          // move to the segment this time belongs to (stop the finished one, start the next)
          while (j.seg < j.segs.length && (j.seg < 0 || time >= j.segs[j.seg]![1])) {
            if (j.seg >= 0) endSeg(j);
            if (j.seg + 1 >= j.segs.length) { j.seg = j.segs.length; break; }
            startSeg(j, j.seg + 1);
          }
          if (j.rec) { draw(j); j.rec.frame?.(time); }
          report(n, (Math.min(time, j.end) - start) / Math.max(0.001, j.end - start));
        }
        if (time >= passEnd - 0.02) resolve();
      };
      v.addEventListener("ended", () => resolve(), { once: true });
      void eachFrame(v, tick).then((off) => { stopFrames = off; tick(v.currentTime); });
      v.play().catch(() => { v.muted = true; return v.play(); }).catch(reject);
    });
  } finally {
    (stopFrames as (() => void) | null)?.();
    v.pause();
    for (const j of jobs) if (j.rec) { if (o.signal?.aborted) void j.rec.stop(); else endSeg(j); }
    audio.close();
  }
  const res = await Promise.all(jobs.map((j) => Promise.all(j.done)));
  jobs.forEach((_, n) => report(n, 1));
  return res;
}

// ------------------------------------------------------------------ share / download
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/webp": "webp", "image/png": "png", "video/webm": "webm", "video/mp4": "mp4" };
/** A file name for an output: "story-1080x1920-part2.mp4" (with an optional prefix). */
export function outputName(out: ShareOutput, prefix = ""): string {
  const type = out.blob.type.split(";")[0] ?? "";
  return `${prefix ? `${prefix}-` : ""}${out.template.id}-${out.width}x${out.height}${out.part ? `-part${out.part}` : ""}.${EXT[type] ?? type.split("/")[1] ?? "bin"}`;
}

/** Saves one output as a download. */
export function downloadOutput(out: ShareOutput, name = outputName(out)): void {
  const url = URL.createObjectURL(out.blob);
  const a = doc().createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/**
 * Shares the files through the system share sheet when it takes files (Web Share level 2), else downloads them one by
 * one. Resolves "shared", "canceled" (the sheet was closed) or "downloaded".
 */
export async function shareFiles(outputs: readonly ShareOutput[], o: { title?: string | undefined; text?: string | undefined; prefix?: string | undefined } = {}): Promise<"shared" | "canceled" | "downloaded"> {
  const files = typeof File === "undefined" ? [] : outputs.map((x) => new File([x.blob], outputName(x, o.prefix), { type: x.blob.type.split(";")[0] ?? "" }));
  const nav = globalThis.navigator as Navigator & { canShare?(d: ShareData): boolean };
  if (files.length && nav?.share && nav.canShare?.({ files })) {
    try {
      await nav.share({ files, ...(o.title ? { title: o.title } : {}), ...(o.text ? { text: o.text } : {}) });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "canceled";
      // not allowed (no user activation, a policy): fall back to downloads
    }
  }
  for (const x of outputs) downloadOutput(x, outputName(x, o.prefix));
  return "downloaded";
}
