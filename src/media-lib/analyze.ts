// Reading media files: what a blob is (kind, size in pixels, length), a thumbnail, audio peaks, a perceptual hash and
// the distance between two. Browser APIs are feature-detected: without them (node, a worker without a DOM) probe()
// still reads PNG / JPEG / GIF / WebP sizes and WAV lengths from the bytes, and thumbnail() resolves null.
import type { MediaKind } from "./types.ts";
import { clamp } from "../core/util.ts";

/** What probe() found. */
export interface ProbeResult { kind: MediaKind | null; type: string; width?: number | undefined; height?: number | undefined; duration?: number | undefined }

const G = globalThis as {
  createImageBitmap?: (b: Blob) => Promise<ImageBitmap>;
  document?: Document;
  OffscreenCanvas?: typeof OffscreenCanvas;
  URL: typeof URL;
  AudioContext?: typeof AudioContext;
  OfflineAudioContext?: typeof OfflineAudioContext;
  webkitAudioContext?: typeof AudioContext;
};

/** The kind of a MIME type ("image/png" → "image"); null for anything else. */
export const kindOfType = (type: string): MediaKind | null => (/^(image|video|audio)\//.exec(type ?? "")?.[1] as MediaKind | undefined) ?? null;

const head = async (blob: Blob, n: number): Promise<Uint8Array> => new Uint8Array(await blob.slice(0, n).arrayBuffer());
const str = (b: Uint8Array, at: number, n: number): string => String.fromCharCode(...b.subarray(at, at + n));

/** The MIME type from the first bytes (PNG, JPEG, GIF, WebP, AVIF, WAV, MP3, OGG, FLAC, MP4, WebM); "" when unknown. */
export async function sniffType(blob: Blob): Promise<string> {
  const b = await head(blob, 32);
  if (b[0] === 0x89 && str(b, 1, 3) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (str(b, 0, 3) === "GIF") return "image/gif";
  if (str(b, 0, 4) === "RIFF" && str(b, 8, 4) === "WEBP") return "image/webp";
  if (str(b, 0, 4) === "RIFF" && str(b, 8, 4) === "WAVE") return "audio/wav";
  if (str(b, 4, 4) === "ftyp") { const brand = str(b, 8, 4); return brand.startsWith("avi") ? "image/avif" : brand === "M4A " ? "audio/mp4" : "video/mp4"; }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "video/webm";
  if (str(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0)) return "audio/mpeg";
  if (str(b, 0, 4) === "OggS") return "audio/ogg";
  if (str(b, 0, 4) === "fLaC") return "audio/flac";
  return "";
}

/** Width and height from the header bytes of a PNG, GIF, WebP or JPEG (no decoding). */
async function headerSize(blob: Blob, type: string): Promise<{ width: number; height: number } | null> {
  const b = await head(blob, type === "image/jpeg" ? 65536 : 64);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (type === "image/png") return { width: v.getUint32(16), height: v.getUint32(20) };
    if (type === "image/gif") return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
    if (type === "image/webp") {
      const f = str(b, 12, 4);
      if (f === "VP8X") return { width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)), height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)) };
      if (f === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
      if (f === "VP8L") { const x = v.getUint32(21, true); return { width: (x & 0x3fff) + 1, height: ((x >> 14) & 0x3fff) + 1 }; }
    }
    if (type === "image/jpeg") {
      for (let i = 2; i + 9 < b.length;) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1]!;
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
        i += 2 + v.getUint16(i + 2);
      }
    }
  } catch { /* a short or odd header */ }
  return null;
}

/** Length of a PCM WAV from its header (seconds). */
async function wavDuration(blob: Blob): Promise<number | undefined> {
  const b = await head(blob, 4096);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let rate = 0;
  for (let i = 12; i + 8 <= b.length;) {
    const id = str(b, i, 4), size = v.getUint32(i + 4, true);
    if (id === "fmt ") rate = v.getUint32(i + 16, true);
    if (id === "data") return rate ? Math.min(size, blob.size - i - 8) / rate : undefined;
    i += 8 + size + (size & 1);
  }
  return undefined;
}

/** Resolves with `p`, or with `fallback` after `ms`. */
const timeout = <T>(p: Promise<T>, ms: number, fallback: T): Promise<T> => new Promise((res) => {
  const id = setTimeout(() => res(fallback), ms);
  p.then((v) => { clearTimeout(id); res(v); }, () => { clearTimeout(id); res(fallback); });
});

/** A detached <video> / <audio> on an object URL; `use` runs once its metadata is there; always cleaned up. */
async function withElement<T>(blob: Blob, tag: "video" | "audio", use: (el: HTMLMediaElement) => Promise<T>, ms: number, fallback: T): Promise<T> {
  const doc = G.document;
  if (!doc || !G.URL?.createObjectURL) return fallback;
  const el = doc.createElement(tag) as HTMLMediaElement;
  // a DOM without media playback (tests, a server DOM) would never load metadata
  if (typeof el.canPlayType !== "function" || !el.canPlayType(blob.type || `${tag}/mp4`)) return fallback;
  const url = G.URL.createObjectURL(blob);
  el.preload = "metadata";
  el.muted = true;
  (el as HTMLVideoElement).playsInline = true;
  try {
    const ready = new Promise<void>((res, rej) => { el.onloadedmetadata = () => res(); el.onerror = () => rej(new Error("unreadable media")); });
    el.src = url;
    return await timeout(ready.then(() => use(el)), ms, fallback);
  } finally {
    el.onloadedmetadata = el.onerror = el.onseeked = null;
    el.removeAttribute("src");
    try { el.load(); } catch { /* nothing loaded */ }
    G.URL.revokeObjectURL(url);
  }
}

/** Decodes an image to something a canvas draws (ImageBitmap, or an <img> where createImageBitmap is missing). */
async function decodeImage(blob: Blob, ms: number): Promise<{ src: CanvasImageSource; width: number; height: number; close(): void } | null> {
  if (G.createImageBitmap) {
    const bmp = await timeout(G.createImageBitmap(blob).catch(() => null), ms, null);
    if (bmp) return { src: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
  }
  const doc = G.document;
  if (!doc || !G.URL?.createObjectURL) return null;
  const img = doc.createElement("img"), url = G.URL.createObjectURL(blob);
  const ok = await timeout(new Promise<boolean>((res) => { img.onload = () => res(true); img.onerror = () => res(false); img.src = url; }), ms, false);
  G.URL.revokeObjectURL(url);
  return ok && img.naturalWidth ? { src: img, width: img.naturalWidth, height: img.naturalHeight, close() { img.removeAttribute("src"); } } : null;
}

/** What a blob is: kind, MIME type, pixel size (images, videos) and length in seconds (videos, sounds). */
export async function probe(blob: Blob, opts: { timeout?: number } = {}): Promise<ProbeResult> {
  const ms = opts.timeout ?? 8000;
  const type = blob.type || (await sniffType(blob));
  const kind = kindOfType(type);
  const out: ProbeResult = { kind, type };
  if (kind === "image") {
    const size = await headerSize(blob, type);
    if (size?.width) Object.assign(out, size);
    else {
      const img = await decodeImage(blob, ms);
      if (img) { out.width = img.width; out.height = img.height; img.close(); }
    }
  } else if (kind === "video" || kind === "audio") {
    const meta = await withElement(blob, kind, async (el) => ({
      duration: isFinite(el.duration) ? el.duration : undefined,
      width: (el as HTMLVideoElement).videoWidth || undefined, height: (el as HTMLVideoElement).videoHeight || undefined,
    }), ms, null);
    if (meta) { out.duration = meta.duration; if (kind === "video") { out.width = meta.width; out.height = meta.height; } }
    if (out.duration == null && /wav/.test(type)) out.duration = await wavDuration(blob);
  }
  return out;
}

/** A 2D canvas: OffscreenCanvas in a worker, a detached <canvas> on a page; null without either. */
export function canvas2d(w: number, h: number): { canvas: OffscreenCanvas | HTMLCanvasElement; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D } | null {
  let canvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  if (G.OffscreenCanvas) canvas = new G.OffscreenCanvas(w, h);
  else if (G.document) { const c = G.document.createElement("canvas"); c.width = w; c.height = h; canvas = c; }
  const ctx = canvas?.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null | undefined;
  return canvas && ctx && typeof ctx.drawImage === "function" ? { canvas, ctx } : null;
}

const toBlob = (c: OffscreenCanvas | HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> =>
  "convertToBlob" in c ? c.convertToBlob({ type, quality }).catch(() => null)
    : new Promise((res) => (c as HTMLCanvasElement).toBlob((b) => res(b), type, quality));

/** Draws `src` to cover a w × h box (centered crop). */
const cover = (ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, w: number, h: number): void => {
  const s = Math.max(w / sw, h / sh), dw = sw * s, dh = sh * s;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
};

export interface ThumbnailOptions {
  /** Edge of the square thumbnail in px (default 320). */
  size?: number | undefined;
  /** Image type (default "image/webp"; browsers without it give PNG). */
  type?: string | undefined;
  /** 0..1 (default 0.8). */
  quality?: number | undefined;
  /** Video: where the frame is taken, 0..1 of the length (default 0.1). */
  at?: number | undefined;
  /** Audio: the waveform's colour and the background (defaults: a violet wave on a dark ground). */
  color?: string | undefined;
  background?: string | undefined;
  timeout?: number | undefined;
}

/** A square thumbnail: an image cover-cropped, a video's frame at 10 %, a sound's waveform. Null without a canvas. */
export async function thumbnail(blob: Blob, opts: ThumbnailOptions = {}): Promise<Blob | null> {
  const size = Math.max(16, Math.round(opts.size ?? 320)), type = opts.type ?? "image/webp", q = opts.quality ?? 0.8, ms = opts.timeout ?? 8000;
  const kind = kindOfType(blob.type || (await sniffType(blob)));
  if (!kind) return null;
  const c = canvas2d(size, size);
  if (!c) return null;
  if (kind === "image") {
    const img = await decodeImage(blob, ms);
    if (!img) return null;
    cover(c.ctx, img.src, img.width, img.height, size, size);
    img.close();
    return toBlob(c.canvas, type, q);
  }
  if (kind === "video") {
    const drawn = await withElement(blob, "video", async (el) => {
      const v = el as HTMLVideoElement;
      const at = isFinite(v.duration) ? v.duration * (opts.at ?? 0.1) : 0;
      await new Promise<void>((res) => { v.onseeked = () => res(); v.currentTime = at; if (!at) res(); });
      if (!v.videoWidth) return false;
      cover(c.ctx, v, v.videoWidth, v.videoHeight, size, size);
      return true;
    }, ms, false);
    return drawn ? toBlob(c.canvas, type, q) : null;
  }
  const peaks = await audioPeaks(blob, 48);
  if (!peaks) return null;
  drawWave(c.ctx, peaks, size, size, opts.color ?? "#8b7cf6", opts.background ?? "#16141f");
  return toBlob(c.canvas, type, q);
}

/** Draws peaks (0..1) as rounded bars mirrored around the middle line. */
export function drawWave(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, peaks: ArrayLike<number>, w: number, h: number, color: string, background?: string): void {
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, w, h); }
  const n = peaks.length, gap = w / n, bw = Math.max(1, gap * 0.6), mid = h / 2;
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = clamp(peaks[i]!, 0.04, 1) * h * 0.38;
    const x = i * gap + (gap - bw) / 2;
    if (typeof ctx.roundRect === "function") { ctx.beginPath(); ctx.roundRect(x, mid - a, bw, a * 2, bw / 2); ctx.fill(); }
    else ctx.fillRect(x, mid - a, bw, a * 2);
  }
}

/** The loudest sample of `bars` equal slices of a sound (0..1), decoded with Web Audio; null where it cannot decode. */
export async function audioPeaks(blob: Blob, bars = 64): Promise<Float32Array | null> {
  const Off = G.OfflineAudioContext, Ctx = G.AudioContext ?? G.webkitAudioContext;
  if (!Off && !Ctx) return null;
  const ctx: BaseAudioContext = Off ? new Off(1, 1, 44100) : new Ctx!();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    return peaksOf(buf, bars);
  } catch { return null; }
  finally { if ("close" in ctx && typeof (ctx as AudioContext).close === "function") void (ctx as AudioContext).close().catch(() => undefined); }
}

/** Peaks of decoded audio (every channel, loudest wins), normalised so the loudest bar is 1. */
export function peaksOf(buf: { numberOfChannels: number; length: number; getChannelData(c: number): Float32Array }, bars: number): Float32Array {
  const out = new Float32Array(bars), step = buf.length / bars;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < bars; i++) {
      let m = 0;
      for (let j = Math.floor(i * step), e = Math.min(d.length, Math.floor((i + 1) * step)); j < e; j++) { const x = Math.abs(d[j]!); if (x > m) m = x; }
      if (m > out[i]!) out[i] = m;
    }
  }
  let top = 0;
  for (const x of out) top = Math.max(top, x);
  if (top > 0) for (let i = 0; i < bars; i++) out[i]! /= top;
  return out;
}

/** Pixels in RGBA order (ImageData or the same shape). */
export interface PixelData { data: ArrayLike<number>; width: number; height: number }

/** 72 grey values: the source shrunk to 9 × 8 by box averaging. */
function grey9x8(p: PixelData): Float64Array {
  const out = new Float64Array(72), cnt = new Float64Array(72);
  for (let y = 0; y < p.height; y++) {
    const gy = Math.min(7, Math.floor((y * 8) / p.height));
    for (let x = 0; x < p.width; x++) {
      const gx = Math.min(8, Math.floor((x * 9) / p.width)), i = (y * p.width + x) * 4, k = gy * 9 + gx;
      out[k]! += 0.299 * p.data[i]! + 0.587 * p.data[i + 1]! + 0.114 * p.data[i + 2]!;
      cnt[k]!++;
    }
  }
  for (let k = 0; k < 72; k++) out[k] = cnt[k] ? out[k]! / cnt[k]! : 0;
  return out;
}

/**
 * A 64-bit perceptual hash (difference hash) as 16 hex characters: each bit says whether a cell of a 9 × 8 grey copy is
 * brighter than its right neighbour. Near-identical pictures (resized, recompressed) differ in a few bits; see hamming().
 * Takes pixels (ImageData), an image / video / canvas, or a Blob (decoded first); null when it cannot read it.
 */
export async function dhash(source: PixelData | CanvasImageSource | Blob): Promise<string | null> {
  let px: PixelData | null = null;
  if ((source as PixelData).data && typeof (source as PixelData).width === "number") px = source as PixelData;
  else {
    let img: { src: CanvasImageSource; width: number; height: number; close(): void } | null = null;
    if (typeof Blob !== "undefined" && source instanceof Blob) img = await decodeImage(source, 8000);
    else { const s = source as HTMLImageElement & HTMLVideoElement; img = { src: s, width: s.videoWidth || s.naturalWidth || s.width, height: s.videoHeight || s.naturalHeight || s.height, close() {} }; }
    if (!img) return null;
    const c = canvas2d(9, 8);
    if (!c) { img.close(); return null; }
    c.ctx.drawImage(img.src, 0, 0, 9, 8);
    img.close();
    px = c.ctx.getImageData(0, 0, 9, 8);
  }
  const g = grey9x8(px);
  let hex = "";
  for (let y = 0; y < 8; y++) {
    let byte = 0;
    for (let x = 0; x < 8; x++) byte = (byte << 1) | (g[y * 9 + x]! > g[y * 9 + x + 1]! ? 1 : 0);
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

const POP = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
/** Bits that differ between two hex hashes (64 for hashes of different length). */
export function hamming(a: string, b: string): number {
  if (a.length !== b.length) return 64;
  let n = 0;
  for (let i = 0; i < a.length; i++) n += POP[(parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16)) & 15]!;
  return n;
}

/** A content hash: the first 16 hex characters of SHA-256 (FNV-1a over the bytes where SubtleCrypto is missing). */
export async function contentHash(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (subtle) {
    const d = new Uint8Array(await subtle.digest("SHA-256", bytes));
    return [...d.subarray(0, 8)].map((x) => x.toString(16).padStart(2, "0")).join("");
  }
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (const x of bytes) { h1 = Math.imul(h1 ^ x, 16777619) >>> 0; h2 = Math.imul(h2 ^ x, 2246822519) >>> 0; }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

/** Groups items whose hashes are within `threshold` bits (perceptual) or equal (`exact(item)` true: content hashes). */
export function groupDuplicates<T extends { hash?: string | undefined }>(items: readonly T[], threshold = 6, exact: (x: T) => boolean = () => false): T[][] {
  const xs = items.filter((x) => x.hash);
  const parent = xs.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]!]!; i = parent[i]!; } return i; };
  for (let i = 0; i < xs.length; i++) {
    for (let j = i + 1; j < xs.length; j++) {
      const a = xs[i]!, b = xs[j]!, ex = exact(a) || exact(b);
      if (ex ? a.hash === b.hash && exact(a) && exact(b) : hamming(a.hash!, b.hash!) <= threshold) parent[find(j)] = find(i);
    }
  }
  const groups = new Map<number, T[]>();
  xs.forEach((x, i) => { const r = find(i); const g = groups.get(r); if (g) g.push(x); else groups.set(r, [x]); });
  return [...groups.values()].filter((g) => g.length > 1);
}
