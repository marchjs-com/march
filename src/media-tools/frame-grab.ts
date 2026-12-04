// Frames out of a video for the media tools (quality, flash): open a source as a hidden video, seek it exactly, draw a
// frame at a small size and read its pixels. Shared by march/media-tools/quality and march/media-tools/flash.

/** A video to read frames from: an element, a Blob / File, or a URL (same origin, data: or blob:). */
export type VideoSource = HTMLVideoElement | Blob | string;

/** An opened video: the element to seek, its duration in seconds and its natural size. */
export interface OpenedVideo {
  video: HTMLVideoElement;
  duration: number;
  width: number;
  height: number;
  close(): void;
}

/** An ImageData-like value: RGBA bytes, width and height (node tests pass plain objects). */
export interface Pixels {
  readonly data: Uint8ClampedArray | Uint8Array;
  readonly width: number;
  readonly height: number;
}

/** Throws the signal's reason (an AbortError) when it is aborted. */
export function checkAbort(signal?: AbortSignal | null): void {
  if (signal?.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
}

/** An ImageData (a plain object where the constructor is missing, e.g. in node). */
export function makeImageData(data: Uint8ClampedArray, width: number, height: number): ImageData {
  const C = globalThis.ImageData;
  return typeof C === "function" ? new C(data as Uint8ClampedArray<ArrayBuffer>, width, height) : ({ data, width, height, colorSpace: "srgb" } as unknown as ImageData);
}

/** A canvas with a 2D context that is read often. */
export function readCanvas(width: number, height: number): CanvasRenderingContext2D {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No 2D canvas");
  return ctx;
}

/** Wait for one of the events (or reject on "error" / abort / timeout). */
function when(el: EventTarget, types: string[], ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((res, rej) => {
    const done = (fn: () => void): void => { clearTimeout(timer); for (const t of types) el.removeEventListener(t, ok); el.removeEventListener("error", bad); signal?.removeEventListener("abort", stop); fn(); };
    const ok = (): void => done(res);
    const bad = (): void => done(() => rej(new Error("The media could not be read")));
    const stop = (): void => done(() => rej(signal?.reason ?? new DOMException("Aborted", "AbortError")));
    const timer = setTimeout(() => done(res), ms);
    for (const t of types) el.addEventListener(t, ok);
    el.addEventListener("error", bad);
    signal?.addEventListener("abort", stop);
  });
}

/**
 * Open a video for reading frames. An element with a URL is copied into a hidden element (the visible one is not
 * moved); a recorded clip without a duration (MediaRecorder WebM) is measured by seeking to its end once.
 */
export async function openVideo(src: VideoSource, signal?: AbortSignal | null): Promise<OpenedVideo> {
  checkAbort(signal);
  let url: string | null = null, own = true, video: HTMLVideoElement;
  if (typeof src === "string") video = document.createElement("video"), video.src = src;
  else if (src instanceof Blob) { url = URL.createObjectURL(src); video = document.createElement("video"); video.src = url; }
  else if (src.currentSrc || src.src) { video = document.createElement("video"); video.crossOrigin = src.crossOrigin; video.src = src.currentSrc || src.src; }
  else { video = src; own = false; }
  const keep = own ? null : { time: video.currentTime, paused: video.paused };
  if (own) { video.muted = true; video.preload = "auto"; video.playsInline = true; }
  if (!keep?.paused) video.pause();
  if (video.readyState < 1) await when(video, ["loadedmetadata"], 15000, signal);
  let duration = video.duration;
  if (!Number.isFinite(duration)) {
    video.currentTime = 1e7;
    await when(video, ["durationchange", "seeked"], 4000, signal);
    duration = Number.isFinite(video.duration) ? video.duration : video.currentTime;
    video.currentTime = 0;
    await when(video, ["seeked"], 4000, signal);
  }
  return {
    video, duration: duration || 0, width: video.videoWidth || 1, height: video.videoHeight || 1,
    close() {
      if (keep) { video.currentTime = keep.time; if (!keep.paused) void video.play().catch(() => {}); return; }
      video.removeAttribute("src"); video.load();
      if (url) URL.revokeObjectURL(url);
    },
  };
}

/** Seek to a time (seconds) and wait until that frame can be drawn. */
export async function seekTo(video: HTMLVideoElement, time: number, signal?: AbortSignal | null): Promise<void> {
  checkAbort(signal);
  if (Math.abs(video.currentTime - time) < 1e-4 && video.readyState >= 2) return;
  const p = when(video, ["seeked"], 5000, signal);
  video.currentTime = time;
  await p;
  if (video.readyState < 2) await when(video, ["loadeddata", "canplay"], 2000, signal);
}

/** Draw a source into the context's canvas (stretched to it) and read the pixels. */
export function grab(ctx: CanvasRenderingContext2D, src: CanvasImageSource): ImageData {
  const { width, height } = ctx.canvas;
  ctx.drawImage(src, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height);
}

/** Size that fits `size` across, keeping the aspect (at least 1 px). */
export function fitSize(w: number, h: number, size: number): [number, number] {
  const k = size / Math.max(1, w);
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Yield to the event loop (long analyses stay responsive). */
export const breathe = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
