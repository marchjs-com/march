// march/media-tools/compress: make a file fit a size, and editing proxies.
//   const r = await compressTo(file, { targetBytes: 16_000_000, onProgress: (p) => …, signal })
//   r.blob, r.bytes, r.ratio, r.width, r.height, r.quality (images), r.bitrate + r.codec (video / audio), r.passes
//   const proxy = await makeProxy(file, { height: 540 })          a light, seek-friendly copy for editing
// Images: a binary search on the encoder quality (WebP / JPEG, AVIF when the canvas writes it), then downscale steps until
// the file fits. Video / audio: the bitrate comes from the duration, the codec from pickCodec (WebM: AV1 → VP9 → VP8, Opus),
// frames are re-encoded by encoder() (encode.ts: WebCodecs, muxed by march/media-out); without WebCodecs a MediaRecorder records the file playing
// at the bitrate. A pass that misses the target is run again with a corrected bitrate. Nothing is ever upscaled.
import { t } from "../core/i18n.ts";
import { pickCodec, type CodecEnv, type PickedCodec } from "./codecs.ts";
import { encoder, encodeAudioFile } from "./encode.ts";
import { clamp } from "../core/util.ts";

/** Kind of media. */
export type MediaKindOf = "image" | "video" | "audio";

/** A size preset. `bytes: null` is the custom size. */
export interface SizeTargetPreset {
  id: string;
  /** English name (translate with t(label)). */
  label: string;
  bytes: number | null;
  /** Kinds it is meant for (all when missing). */
  kinds?: readonly MediaKindOf[] | undefined;
}

const MB = 1_000_000, KB = 1000;
/** Generic size presets: messaging app attachments, e-mail attachments, chat images, web images, custom. */
export const TARGETS: readonly SizeTargetPreset[] = [
  { id: "messaging", label: "Messaging", bytes: 16 * MB },
  { id: "email", label: "E-mail", bytes: 25 * MB },
  { id: "chat-image", label: "Chat image", bytes: 1 * MB, kinds: ["image"] },
  { id: "web-image", label: "Web image", bytes: 200 * KB, kinds: ["image"] },
  { id: "custom", label: "Custom", bytes: null },
];

/** The bitrates a file of `targetBytes` and `durationS` seconds can have (bits per second). */
export interface BitrateBudget { total: number; video: number; audio: number }

/**
 * Bitrates that make `durationS` seconds fit `targetBytes`: the container's share (`overhead`, default 2 %) is kept
 * back, audio gets `audioKbps` (default 96; `audio: false` none) and the rest is video (never below `minVideo`).
 */
export function estimateBitrate(targetBytes: number, durationS: number, o: { audioKbps?: number | undefined; audio?: boolean | undefined; overhead?: number | undefined; minVideo?: number | undefined } = {}): BitrateBudget {
  const d = Math.max(0.1, durationS || 0);
  const total = Math.max(0, Math.floor((targetBytes * 8 * (1 - (o.overhead ?? 0.02))) / d));
  const audio = o.audio === false ? 0 : Math.min(Math.round((o.audioKbps ?? 96) * 1000), Math.floor(total * 0.5));
  return { total, audio, video: Math.max(o.minVideo ?? 64_000, total - audio) };
}
/** Same as estimateBitrate (the contract's short name). */
export const estimate = estimateBitrate;

// ---- environment pieces (each replaceable, so node tests run with fakes)

/** A decoded image. */
export interface DecodedImage { width: number; height: number; source: unknown; close?: (() => void) | undefined }
/** Image decode / encode. The default uses createImageBitmap and a canvas. */
export interface ImageCodec {
  decode(blob: Blob): Promise<DecodedImage>;
  /** Draws `source` at w × h and encodes it; null when the type cannot be written. */
  encode(source: unknown, w: number, h: number, type: string, quality: number): Promise<Blob | null>;
  /** Pixels of `source` at w × h (for quality checks). */
  pixels?(source: unknown, w: number, h: number): Promise<ImageData | null>;
}

/** Duration and size of a video / audio file. */
export interface MediaProbe { duration: number; width: number; height: number; hasVideo: boolean }

/** What a re-encode is asked to do. */
export interface ReencodePlan {
  kind: "video" | "audio";
  width: number;
  height: number;
  framerate: number;
  /** Video bits per second. */
  videoBitrate: number;
  /** Audio bits per second (0: drop the audio). */
  audioBitrate: number;
  /** The WebCodecs video codec (WebM), or null to record with MediaRecorder. */
  video: PickedCodec | null;
  /** MediaRecorder type when recording. */
  recordMime: string | null;
  /** A keyframe every N frames. */
  keyInterval: number;
  latency: "quality" | "realtime";
  /** Playback rate while frames are read (WebCodecs path). */
  speed: number;
  duration: number;
}
/** Turns a file into a new one following a plan. The default is reencode() (WebCodecs + webm.ts, else MediaRecorder). */
export type Transcoder = (blob: Blob, plan: ReencodePlan, ctx: { onProgress: (p: number) => void; signal?: AbortSignal | undefined }) => Promise<Blob>;

const g = globalThis as Record<string, unknown>;
const abortError = (): Error => { const DE = g["DOMException"] as (new (m: string, n: string) => Error) | undefined; return DE ? new DE("Aborted", "AbortError") : Object.assign(new Error("Aborted"), { name: "AbortError" }); };
const check = (signal?: AbortSignal | undefined): void => { if (signal?.aborted) throw abortError(); };
const even = (n: number): number => Math.max(2, Math.floor(n / 2) * 2);

function makeCanvas(w: number, h: number): HTMLCanvasElement | OffscreenCanvas {
  const OC = g["OffscreenCanvas"] as (new (w: number, h: number) => OffscreenCanvas) | undefined;
  if (OC) return new OC(w, h);
  const c = (g["document"] as Document).createElement("canvas");
  c.width = w; c.height = h;
  return c;
}
const draw = (source: unknown, w: number, h: number): HTMLCanvasElement | OffscreenCanvas => {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error("No 2D canvas");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source as CanvasImageSource, 0, 0, w, h);
  return c;
};

/** The browser's image codec: createImageBitmap + canvas. */
export const browserImageCodec: ImageCodec = {
  async decode(blob) {
    const create = g["createImageBitmap"] as ((b: Blob) => Promise<ImageBitmap>) | undefined;
    if (!create) throw new Error("createImageBitmap is not available");
    const bmp = await create(blob);
    return { width: bmp.width, height: bmp.height, source: bmp, close: () => bmp.close() };
  },
  async encode(source, w, h, type, quality) {
    const c = draw(source, w, h);
    const out = "convertToBlob" in c ? await c.convertToBlob({ type, quality }) : await new Promise<Blob | null>((res) => (c as HTMLCanvasElement).toBlob(res, type, quality));
    return out && out.type === type ? out : null;
  },
  async pixels(source, w, h) {
    const c = draw(source, w, h);
    const ctx = c.getContext("2d") as CanvasRenderingContext2D | null;
    return ctx ? ctx.getImageData(0, 0, w, h) : null;
  },
};

const once = (el: EventTarget, ok: string, signal?: AbortSignal): Promise<Event> => new Promise((res, rej) => {
  const done = (e: Event): void => { el.removeEventListener(ok, done); el.removeEventListener("error", fail); signal?.removeEventListener("abort", stop); res(e); };
  const fail = (): void => { el.removeEventListener(ok, done); el.removeEventListener("error", fail); signal?.removeEventListener("abort", stop); rej(new Error("The media could not be read")); };
  const stop = (): void => { el.removeEventListener(ok, done); el.removeEventListener("error", fail); rej(abortError()); };
  el.addEventListener(ok, done); el.addEventListener("error", fail); signal?.addEventListener("abort", stop);
});

function mediaElement(blob: Blob, kind: "video" | "audio"): { el: HTMLMediaElement; done: () => void } {
  const doc = g["document"] as Document | undefined;
  if (!doc) throw new Error("No document to read media with");
  const el = doc.createElement(kind);
  const url = URL.createObjectURL(blob);
  el.preload = "auto";
  if (el instanceof HTMLVideoElement) el.playsInline = true;
  el.src = url;
  return { el, done: () => { el.pause(); el.removeAttribute("src"); el.load(); URL.revokeObjectURL(url); } };
}

/** Duration and video size of a file (a media element reads its metadata; a recorder's file without a duration is seeked to the end once). */
export async function probeMedia(blob: Blob, signal?: AbortSignal): Promise<MediaProbe> {
  const { el, done } = mediaElement(blob, blob.type.startsWith("audio/") ? "audio" : "video");
  try {
    el.muted = true;
    await once(el, "loadedmetadata", signal);
    let d = el.duration;
    if (!Number.isFinite(d)) { el.currentTime = 1e9; await once(el, "seeked", signal); d = el.duration; }
    const v = el as HTMLVideoElement;
    return { duration: Number.isFinite(d) ? d : 0, width: v.videoWidth || 0, height: v.videoHeight || 0, hasVideo: (v.videoWidth || 0) > 0 };
  } finally { done(); }
}

// ---- the re-encode path (compressTo and makeProxy share it)

async function decodeAudio(blob: Blob): Promise<AudioBuffer | null> {
  const OAC = g["OfflineAudioContext"] as (new (c: number, l: number, r: number) => OfflineAudioContext) | undefined;
  if (!OAC) return null;
  try { return await new OAC(2, 1, 48000).decodeAudioData(await blob.arrayBuffer()); } catch { return null; }
}

// frames of a <video> (requestVideoFrameCallback), drawn at the plan's size, into encoder() from encode.ts
async function encodeVideo(blob: Blob, plan: ReencodePlan, audio: AudioBuffer | null, ctx: { onProgress: (p: number) => void; signal?: AbortSignal | undefined }): Promise<Blob> {
  const VF = g["VideoFrame"] as typeof VideoFrame;
  const { el, done } = mediaElement(blob, "video");
  const v = el as HTMLVideoElement;
  const enc = encoder({
    width: plan.width, height: plan.height, fps: plan.framerate, codec: plan.video!.codec, strict: true, audio,
    videoBitsPerSecond: plan.videoBitrate, audioBitsPerSecond: plan.audioBitrate, keyframeEvery: plan.keyInterval, latencyMode: plan.latency,
  });
  try {
    v.muted = true;
    await once(v, "loadedmetadata", ctx.signal);
    const canvas = makeCanvas(plan.width, plan.height);
    const c2d = canvas.getContext("2d") as CanvasRenderingContext2D | null;
    if (!c2d) throw new Error("No 2D canvas");
    let last = -1, pending = 0, held = false, busy: Promise<void> = Promise.resolve();
    const duration = plan.duration || v.duration || 1;
    await new Promise<void>((resolve, reject) => {
      const stop = (): void => { v.pause(); reject(abortError()); };
      ctx.signal?.addEventListener("abort", stop, { once: true });
      const step = (_now: number, md: VideoFrameCallbackMetadata): void => {
        const t = md.mediaTime;
        if (t > last) {
          last = t;
          c2d.drawImage(v, 0, 0, plan.width, plan.height);
          const frame = new VF(canvas as HTMLCanvasElement, { timestamp: Math.round(t * 1e6) });
          // back-pressure: frames queue behind add(); the video pauses while more than 4 wait
          pending++;
          if (pending > 4 && !v.paused) { held = true; v.pause(); }
          busy = busy.then(() => enc.add(frame, t)).then(() => {
            frame.close();
            pending--;
            ctx.onProgress(Math.min(0.99, t / duration));
            if (held && pending === 0 && !v.ended && !ctx.signal?.aborted) { held = false; void v.play().catch(reject); }
          }, (e) => { frame.close(); reject(e); });
        }
        if (!v.ended) v.requestVideoFrameCallback(step);
      };
      v.requestVideoFrameCallback(step);
      v.addEventListener("ended", () => { ctx.signal?.removeEventListener("abort", stop); void busy.then(() => resolve(), reject); }, { once: true });
      v.playbackRate = plan.speed;
      v.play().catch(reject);
    });
    check(ctx.signal);
    return await enc.finish();
  } catch (e) { enc.cancel(); throw e; } finally { done(); }
}

async function recordReencode(blob: Blob, plan: ReencodePlan, ctx: { onProgress: (p: number) => void; signal?: AbortSignal | undefined }): Promise<Blob> {
  const MR = g["MediaRecorder"] as typeof MediaRecorder | undefined;
  if (!MR || !plan.recordMime) throw new Error("This browser cannot re-encode media");
  const { el, done } = mediaElement(blob, plan.kind);
  try {
    el.volume = 0; // heard by the recorder, not by the person
    await once(el, "loadedmetadata", ctx.signal);
    const cap = el as HTMLMediaElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream };
    const stream = cap.captureStream?.() ?? cap.mozCaptureStream?.();
    if (!stream) throw new Error("This browser cannot capture media");
    const rec = new MR(stream, { mimeType: plan.recordMime, ...(plan.kind === "video" ? { videoBitsPerSecond: plan.videoBitrate } : {}), ...(plan.audioBitrate ? { audioBitsPerSecond: plan.audioBitrate } : {}) });
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const stopped = once(rec, "stop");
    const duration = plan.duration || el.duration || 1;
    const tick = (): void => ctx.onProgress(Math.min(0.99, el.currentTime / duration));
    el.addEventListener("timeupdate", tick);
    const abort = (): void => { if (rec.state !== "inactive") rec.stop(); };
    ctx.signal?.addEventListener("abort", abort, { once: true });
    rec.start(1000);
    await el.play();
    await once(el, "ended", ctx.signal).catch((e) => { abort(); throw e; });
    if (rec.state !== "inactive") rec.stop();
    await stopped;
    el.removeEventListener("timeupdate", tick);
    check(ctx.signal);
    return new Blob(parts, { type: plan.recordMime.split(";")[0] ?? "" });
  } finally { done(); }
}

/** The default transcoder: WebCodecs into WebM (video: VideoEncoder + frames read with requestVideoFrameCallback; audio: decoded, then AudioEncoder Opus), MediaRecorder otherwise. */
export const reencode: Transcoder = async (blob, plan, ctx) => {
  const hasVE = !!g["VideoEncoder"] && !!g["VideoFrame"], hasAE = !!g["AudioEncoder"] && !!g["AudioData"];
  const rvfc = typeof (g["HTMLVideoElement"] as { prototype?: object } | undefined)?.prototype === "object" && "requestVideoFrameCallback" in (g["HTMLVideoElement"] as { prototype: object }).prototype;
  const canVideo = plan.kind === "video" && !!plan.video && hasVE && rvfc;
  const canAudio = plan.kind === "audio" && hasAE;
  if (!canVideo && !canAudio) return recordReencode(blob, plan, ctx);
  const audio = plan.audioBitrate > 0 && hasAE ? await decodeAudio(blob) : null;
  check(ctx.signal);
  if (plan.kind === "audio") {
    if (!audio) return recordReencode(blob, plan, ctx);
    const out = await encodeAudioFile(audio, { bitsPerSecond: plan.audioBitrate, signal: ctx.signal });
    ctx.onProgress(1);
    return out;
  }
  const out = await encodeVideo(blob, plan, audio, ctx);
  ctx.onProgress(1);
  return out;
};

// ---- compressTo

/** Options of compressTo(). */
export interface CompressOptions {
  /** The size to fit, in bytes. */
  targetBytes: number;
  /** image / video / audio (default: from the file's type). */
  kind?: MediaKindOf | undefined;
  /** Largest width / height of the result (never upscaled). */
  maxWidth?: number | undefined;
  maxHeight?: number | undefined;
  /** "quality" (default: finer search, AVIF tried, a second pass when far under) or "speed". */
  prefer?: "quality" | "speed" | undefined;
  /** Image type to write (default: the best the canvas writes: AVIF, WebP, JPEG). */
  type?: string | undefined;
  /** Audio bitrate of a video, kbps (default 96; 0 drops the sound). */
  audioKbps?: number | undefined;
  /** Video codecs to try first ("vp9", "av1"…); WebM codecs only. */
  codecs?: readonly string[] | undefined;
  /** 0…1 while it works. */
  onProgress?: ((p: number) => void) | undefined;
  signal?: AbortSignal | undefined;
  /** Replaceable pieces (tests, or your own pipeline). */
  image?: ImageCodec | undefined;
  transcoder?: Transcoder | undefined;
  probe?: ((blob: Blob) => Promise<MediaProbe>) | undefined;
  env?: CodecEnv | undefined;
}

/** What compressTo() resolves with. */
export interface CompressResult {
  blob: Blob;
  bytes: number;
  /** The original size. */
  original: number;
  width: number;
  height: number;
  /** Encoder quality (images; 1 when the file was kept). */
  quality: number;
  /** Video (or audio) bits per second. */
  bitrate?: number | undefined;
  /** Codec label ("VP9 Profile 0 8-bit"). */
  codec?: string | undefined;
  /** bytes / original. */
  ratio: number;
  /** Encodes run. */
  passes: number;
  /** True when it fits the target. */
  fits: boolean;
  type: string;
}

/** Kind of a file from its type (or name). */
export function kindOf(blob: Blob): MediaKindOf {
  const type = blob.type || "";
  if (type.startsWith("image/")) return "image";
  if (type.startsWith("audio/")) return "audio";
  if (type.startsWith("video/")) return "video";
  const name = (blob as File).name ?? "";
  return /\.(png|jpe?g|webp|avif|gif|bmp)$/i.test(name) ? "image" : /\.(mp3|wav|ogg|opus|m4a|aac|flac)$/i.test(name) ? "audio" : "video";
}

/** w × h scaled down to fit maxW × maxH (never up). */
export function fitSize(w: number, h: number, maxW = Infinity, maxH = Infinity): { width: number; height: number; scale: number } {
  const scale = Math.min(1, maxW / w, maxH / h);
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)), scale };
}

const imageTypes = new Map<string, boolean>();
async function writable(codec: ImageCodec, img: DecodedImage, type: string): Promise<boolean> {
  if (codec === browserImageCodec && imageTypes.has(type)) return imageTypes.get(type)!;
  const ok = !!(await codec.encode(img.source, 2, 2, type, 0.8).catch(() => null));
  if (codec === browserImageCodec) imageTypes.set(type, ok);
  return ok;
}

async function compressImage(blob: Blob, o: CompressOptions): Promise<CompressResult> {
  const codec = o.image ?? browserImageCodec;
  const img = await codec.decode(blob);
  const target = o.targetBytes;
  try {
    const fit = fitSize(img.width, img.height, o.maxWidth, o.maxHeight);
    const base = { original: blob.size, passes: 0 };
    if (blob.size <= target && fit.scale === 1) return { ...base, blob, bytes: blob.size, width: img.width, height: img.height, quality: 1, ratio: 1, fits: true, type: blob.type };
    const speed = o.prefer === "speed";
    const order = o.type ? [o.type] : speed ? ["image/webp", "image/jpeg"] : ["image/avif", "image/webp", "image/jpeg"];
    let type = "";
    for (const ty of order) if (await writable(codec, img, ty)) { type = ty; break; }
    if (!type) throw new Error("This browser cannot encode images");
    const qMin = 0.4, qMax = speed ? 0.85 : 0.92, steps = speed ? 3 : 6;
    let scale = fit.scale, passes = 0;
    type Try = { blob: Blob; q: number; w: number; h: number };
    let best: Try | null = null, smallest: Try | null = null;
    const enc = async (q: number, w: number, h: number): Promise<Blob> => {
      check(o.signal);
      const b = await codec.encode(img.source, w, h, type, q);
      passes++;
      o.onProgress?.(Math.min(0.95, passes / (steps + 4)));
      if (!b) throw new Error(`Could not encode ${type}`);
      if (!smallest || b.size < smallest.blob.size) smallest = { blob: b, q, w, h };
      return b;
    };
    for (let round = 0; round < 12 && !best; round++) {
      const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
      const top = await enc(qMax, w, h);
      if (top.size <= target) { best = { blob: top, q: qMax, w, h }; break; }
      const low = await enc(qMin, w, h);
      if (low.size > target) {
        if (w <= 16 || h <= 16) break;
        scale *= Math.max(0.5, Math.min(0.9, Math.sqrt(target / low.size) * 0.95));
        continue;
      }
      best = { blob: low, q: qMin, w, h };
      let lo = qMin, hi = qMax;
      for (let i = 0; i < steps; i++) {
        const q = (lo + hi) / 2;
        const b = await enc(q, w, h);
        if (b.size <= target) { best = { blob: b, q, w, h }; lo = q; } else hi = q;
      }
    }
    const r = (best ?? smallest) as Try;
    o.onProgress?.(1);
    return { ...base, blob: r.blob, bytes: r.blob.size, width: r.w, height: r.h, quality: Math.round(r.q * 100) / 100, ratio: r.blob.size / blob.size, passes, fits: r.blob.size <= target, type };
  } finally { img.close?.(); }
}

// the pixel budget a bitrate carries: below ~0.05 bits per pixel per frame the picture is lost in blocks, so the
// size steps down (never below 240 px high) until each pixel gets enough
function sizeForBitrate(w: number, h: number, bitrate: number, fps: number): { width: number; height: number } {
  let width = w, height = h;
  while (height * 0.8 >= 240 && bitrate / (width * height * fps) < 0.05) { width *= 0.8; height *= 0.8; }
  return { width: even(width), height: even(height) };
}

interface PlanInput { kind: "video" | "audio"; probe: MediaProbe; width: number; height: number; framerate: number; videoBitrate: number; audioBitrate: number; keyInterval: number; latency: "quality" | "realtime"; speed: number; prefer?: readonly string[] | undefined; env?: CodecEnv | undefined }
async function makePlan(p: PlanInput): Promise<ReencodePlan> {
  const video = p.kind === "video"
    ? await pickCodec({ kind: "video", use: "encode", container: "webm", prefer: p.prefer, width: p.width, height: p.height, bitrate: p.videoBitrate, framerate: p.framerate, env: p.env })
    : null;
  const rec = video ? null : await pickCodec({ kind: p.kind, use: "record", prefer: p.prefer, bitrate: p.kind === "video" ? p.videoBitrate : p.audioBitrate, env: p.env });
  return {
    kind: p.kind, width: p.width, height: p.height, framerate: p.framerate, videoBitrate: Math.round(p.videoBitrate), audioBitrate: Math.round(p.audioBitrate),
    video, recordMime: rec?.mime ?? null, keyInterval: p.keyInterval, latency: p.latency, speed: p.speed, duration: p.probe.duration,
  };
}

async function compressMedia(blob: Blob, kind: "video" | "audio", o: CompressOptions): Promise<CompressResult> {
  const target = o.targetBytes;
  const probe = await (o.probe ?? ((b: Blob) => probeMedia(b, o.signal)))(blob);
  check(o.signal);
  const fit = kind === "video" && probe.width ? fitSize(probe.width, probe.height, o.maxWidth, o.maxHeight) : { width: probe.width, height: probe.height, scale: 1 };
  if (blob.size <= target && fit.scale === 1) return { blob, bytes: blob.size, original: blob.size, width: probe.width, height: probe.height, quality: 1, ratio: 1, passes: 0, fits: true, type: blob.type };
  const speed = o.prefer === "speed";
  const fps = 30;
  const budget = estimateBitrate(target, probe.duration, { audioKbps: kind === "audio" ? undefined : o.audioKbps, audio: kind === "video" && o.audioKbps === 0 ? false : true });
  // audio only: the whole budget is sound (Opus stays within 6–256 kbps)
  let videoBitrate = kind === "video" ? budget.video : 0;
  let audioBitrate = kind === "audio" ? clamp(budget.total, 6000, 256_000) : budget.audio;
  const dims = kind === "video" ? sizeForBitrate(fit.width, fit.height, videoBitrate, fps) : { width: 0, height: 0 };
  const plan = await makePlan({ kind, probe, ...dims, framerate: fps, videoBitrate, audioBitrate, keyInterval: fps * 2, latency: "quality", speed: speed ? 2 : 1, prefer: o.codecs, env: o.env });
  if (kind === "video" && !plan.video && !plan.recordMime) throw new Error("This browser cannot encode video");
  const run = o.transcoder ?? reencode;
  const maxPasses = speed ? 2 : 3;
  let best: Blob | null = null, smallest: Blob | null = null, passes = 0, bestRate = 0;
  for (; passes < maxPasses;) {
    check(o.signal);
    const pass = passes;
    const out = await run(blob, plan, { signal: o.signal, onProgress: (p) => o.onProgress?.(Math.min(0.99, (pass + p) / maxPasses)) });
    passes++;
    if (!smallest || out.size < smallest.size) smallest = out;
    if (out.size <= target && (!best || out.size > best.size)) { best = out; bestRate = kind === "video" ? plan.videoBitrate : plan.audioBitrate; }
    // a second pass when the result misses the target by more than 5 % (over it at all, or far under it)
    const over = out.size > target, under = out.size < target * 0.95;
    if (!over && (!under || speed)) break;
    const k = (target * 0.97) / Math.max(1, out.size);
    if (kind === "video") {
      const audioBytes = (plan.audioBitrate / 8) * probe.duration;
      const videoBytes = Math.max(1, out.size - audioBytes);
      plan.videoBitrate = Math.max(32_000, Math.round(plan.videoBitrate * Math.max(0.2, (target * 0.97 - audioBytes) / videoBytes)));
      if (plan.video) plan.video = { ...plan.video, config: { ...plan.video.config, bitrate: plan.videoBitrate } };
    } else {
      plan.audioBitrate = Math.max(6000, Math.min(256_000, Math.round(plan.audioBitrate * k)));
    }
    if (!over && passes >= 2) break;
  }
  o.onProgress?.(1);
  const r = best ?? smallest!;
  return {
    blob: r, bytes: r.size, original: blob.size, width: plan.width || probe.width, height: plan.height || probe.height, quality: 1,
    bitrate: best ? bestRate : kind === "video" ? plan.videoBitrate : plan.audioBitrate, codec: plan.video?.label ?? (plan.recordMime ?? undefined),
    ratio: r.size / blob.size, passes, fits: r.size <= target, type: r.type,
  };
}

/** Makes `blob` fit `targetBytes`: images by quality then size, video / audio by bitrate (see the module comment). */
export async function compressTo(blob: Blob, o: CompressOptions): Promise<CompressResult> {
  if (!(o.targetBytes > 0)) throw new Error("compressTo: targetBytes must be above 0");
  check(o.signal);
  const kind = o.kind ?? kindOf(blob);
  return kind === "image" ? compressImage(blob, o) : compressMedia(blob, kind, o);
}

// ---- makeProxy

/** Options of makeProxy(). */
export interface ProxyOptions {
  /** Height of the proxy (default 540; never upscaled, the aspect kept, even sizes). */
  height?: number | undefined;
  /** Frames per second (default 30). */
  fps?: number | undefined;
  /** Video codec to try first ("vp8", "vp9", "av1"); default VP9 then VP8. */
  codec?: string | undefined;
  /** Keyframe every N frames (default 15: cheap seeking while editing). */
  keyInterval?: number | undefined;
  onProgress?: ((p: number) => void) | undefined;
  signal?: AbortSignal | undefined;
  transcoder?: Transcoder | undefined;
  probe?: ((blob: Blob) => Promise<MediaProbe>) | undefined;
  env?: CodecEnv | undefined;
}

/** The plan of an editing proxy (exported for tests and tools that show it before running). */
export async function proxyPlan(probe: MediaProbe, o: ProxyOptions = {}): Promise<ReencodePlan> {
  const h = Math.min(o.height ?? 540, probe.height || 540);
  const height = even(h), width = even(((probe.width || 960) * h) / (probe.height || 540));
  const fps = o.fps ?? 30;
  // ~2 Mbps at 960 × 540, scaled by the pixel count
  const videoBitrate = Math.round(2_000_000 * ((width * height) / (960 * 540)) * (fps / 30));
  return makePlan({ kind: "video", probe, width, height, framerate: fps, videoBitrate, audioBitrate: 128_000, keyInterval: o.keyInterval ?? 15, latency: "realtime", speed: 1, prefer: o.codec ? [o.codec] : ["vp9", "vp8"], env: o.env });
}

/** An editing proxy: a smaller copy with short keyframe intervals (fast seeking and scrubbing), sound kept (Opus), WebM. */
export async function makeProxy(file: Blob, o: ProxyOptions = {}): Promise<Blob> {
  check(o.signal);
  const probe = await (o.probe ?? ((b: Blob) => probeMedia(b, o.signal)))(file);
  const plan = await proxyPlan(probe, o);
  if (!plan.video && !plan.recordMime) throw new Error("This browser cannot encode video");
  const out = await (o.transcoder ?? reencode)(file, plan, { signal: o.signal, onProgress: (p) => o.onProgress?.(Math.min(0.99, p)) });
  o.onProgress?.(1);
  return out;
}

// ---- suggest

/** What suggest() resolves with. */
export interface CompressSuggestion {
  targetBytes: number;
  /** Share saved, 0…1. */
  saving: number;
  /** "Same quality, 40% smaller". */
  note: string;
  /** Quality score of the checked result (when a check ran). */
  score?: number | undefined;
}

/** Options of suggest(). */
export interface SuggestOptions {
  /** Saving to suggest (default 0.4). */
  saving?: number | undefined;
  /** A quality score of two images, 1 = equal (pass `ssim` from march/media-tools/quality). Images only. */
  quality?: ((a: ImageData, b: ImageData) => number) | undefined;
  /** Score that still counts as "same quality" (default 0.95). */
  minScore?: number | undefined;
  image?: ImageCodec | undefined;
  signal?: AbortSignal | undefined;
}

/**
 * A size worth aiming for: by default 40 % smaller ("Same quality, 40% smaller"). With a `quality` function an image is
 * really compressed and compared at 256 px; when the score falls under `minScore` smaller savings are tried (25 %, 10 %).
 */
export async function suggest(blob: Blob, o: SuggestOptions = {}): Promise<CompressSuggestion> {
  const saving = o.saving ?? 0.4;
  const make = (s: number, same: boolean, score?: number): CompressSuggestion => {
    const pct = Math.round(s * 100);
    return { targetBytes: Math.round(blob.size * (1 - s)), saving: s, note: same ? t`Same quality, ${pct}% smaller` : t`About ${pct}% smaller`, ...(score != null ? { score } : {}) };
  };
  if (!o.quality || kindOf(blob) !== "image") return make(saving, true);
  const codec = o.image ?? browserImageCodec;
  if (!codec.pixels) return make(saving, true);
  const orig = await codec.decode(blob);
  try {
    const box = fitSize(orig.width, orig.height, 256, 256);
    const a = await codec.pixels(orig.source, box.width, box.height);
    if (!a) return make(saving, true);
    let last: CompressSuggestion | null = null;
    for (const s of [saving, saving * 0.6, saving * 0.25]) {
      check(o.signal);
      const r = await compressTo(blob, { targetBytes: Math.round(blob.size * (1 - s)), kind: "image", image: codec, signal: o.signal, prefer: "speed" });
      const dec = await codec.decode(r.blob);
      const b = await codec.pixels(dec.source, box.width, box.height);
      dec.close?.();
      if (!b) break;
      const score = o.quality(a, b);
      last = make(s, score >= (o.minScore ?? 0.95), score);
      if (score >= (o.minScore ?? 0.95)) return last;
    }
    return last ?? make(saving, true);
  } finally { orig.close?.(); }
}
