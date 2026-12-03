// Video out. encodeVideo(): frame by frame, faster or slower than real time, with WebCodecs (VideoEncoder + an Opus
// AudioEncoder) into a WebM file (webm.ts) — every frame is drawn on purpose, so nothing drops. recordCanvas(): the
// live path, MediaRecorder on canvas.captureStream() (real time; works where WebCodecs does not). supports(): what this
// browser can do, so a UI offers only what works.
import { webmMuxer, type WebmVideoTrack } from "./webm.ts";

/** A picture a frame can be drawn from. @tr Bir karenin çizilebileceği resim. */
export type FrameImage = CanvasImageSource | VideoFrame;
/** Where frames come from: a canvas (drawn by `render` before each frame) or a function returning a picture for a time. @tr Karelerin geldiği yer. */
export type FrameSource = HTMLCanvasElement | OffscreenCanvas | ((t: number, i: number) => FrameImage | Promise<FrameImage>);
/** Video codecs encodeVideo can write. @tr encodeVideo'nun yazabildiği kodekler. */
export type VideoCodecName = "vp9" | "vp8" | "av1";

/** Options of encodeVideo(). @tr encodeVideo() seçenekleri. */
export interface EncodeVideoOptions {
  /** Length in seconds. */
  duration: number;
  /** Frames per second (default 30). */
  fps?: number | undefined;
  /** Bits per second (default: about 0.1 bit per pixel per frame, at least 1 Mbit/s). */
  bitrate?: number | undefined;
  /** Codec, or "auto" (default: vp9, then av1, then vp8 — the first the browser encodes). */
  codec?: VideoCodecName | "auto" | undefined;
  /** Output size (default: the source's size; rounded to even numbers). */
  width?: number | undefined;
  height?: number | undefined;
  /** A key frame every this many seconds (default 2). */
  keyEvery?: number | undefined;
  /** Sound to put under the picture (cut to the duration; Opus). */
  audio?: AudioBuffer | undefined;
  /** Opus bits per second (default 128 000). */
  audioBitrate?: number | undefined;
  /** For a canvas source: draw the frame of time t (s) before it is captured (e.g. step a renderer). */
  render?: ((t: number, i: number) => void | Promise<void>) | undefined;
  /** 0–1 while encoding. */
  onProgress?: ((done: number) => void) | undefined;
  /** Stop early (the promise rejects with an AbortError). */
  signal?: AbortSignal | undefined;
}

const CODECS: Record<VideoCodecName, { id: string; track: WebmVideoTrack["codec"] }> = {
  vp9: { id: "vp09.00.40.08", track: "V_VP9" },
  av1: { id: "av01.0.08M.08", track: "V_AV1" },
  vp8: { id: "vp8", track: "V_VP8" },
};
const even = (n: number): number => Math.max(2, Math.round(n / 2) * 2);
const hasWebCodecs = (): boolean => typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";

async function pickCodec(want: VideoCodecName | "auto", base: Omit<VideoEncoderConfig, "codec">): Promise<VideoCodecName | null> {
  const order: VideoCodecName[] = want === "auto" ? ["vp9", "av1", "vp8"] : [want];
  for (const c of order) {
    try { if ((await VideoEncoder.isConfigSupported({ ...base, codec: CODECS[c].id })).supported) return c; } catch { /* invalid here */ }
  }
  return null;
}
const sizeOf = (s: FrameImage): [number, number] => {
  const x = s as unknown as { displayWidth?: number; displayHeight?: number; videoWidth?: number; videoHeight?: number; width?: number | SVGAnimatedLength; height?: number | SVGAnimatedLength };
  const w = x.displayWidth ?? x.videoWidth ?? (typeof x.width === "number" ? x.width : 0);
  const h = x.displayHeight ?? x.videoHeight ?? (typeof x.height === "number" ? x.height : 0);
  return [w, h];
};
const aborted = (): DOMException => new DOMException("encodeVideo aborted", "AbortError");

/** Encode frames (and sound) into a WebM video with WebCodecs. @tr Kareleri (ve sesi) WebCodecs ile WebM videoya kodla. */
export async function encodeVideo(source: FrameSource, o: EncodeVideoOptions): Promise<Blob> {
  if (!hasWebCodecs()) throw new Error("encodeVideo: this browser has no WebCodecs (use recordCanvas)");
  const fps = o.fps ?? 30;
  const count = Math.max(1, Math.round(o.duration * fps));
  const pull = async (i: number): Promise<FrameImage> => {
    const t = i / fps;
    if (typeof source === "function") return source(t, i);
    await o.render?.(t, i);
    return source;
  };
  const first = await pull(0);
  const [sw, sh] = sizeOf(first);
  const width = even(o.width ?? sw), height = even(o.height ?? sh);
  const bitrate = o.bitrate ?? Math.max(1e6, Math.round(width * height * fps * 0.1));
  const base = { width, height, bitrate, framerate: fps, latencyMode: "quality" as const };
  const codec = await pickCodec(o.codec ?? "auto", base);
  if (!codec) throw new Error(`encodeVideo: the browser cannot encode ${o.codec ?? "vp9/av1/vp8"} at ${width}×${height}`);

  const audio = o.audio;
  const channels = audio ? Math.min(2, audio.numberOfChannels) : 0;
  const audioCfg: AudioEncoderConfig | null = audio ? { codec: "opus", sampleRate: 48000, numberOfChannels: channels, bitrate: o.audioBitrate ?? 128000 } : null;
  if (audioCfg && (typeof AudioEncoder === "undefined" || !(await AudioEncoder.isConfigSupported(audioCfg)).supported)) throw new Error("encodeVideo: the browser cannot encode Opus audio");

  const mux = webmMuxer({
    video: { codec: CODECS[codec].track, width, height, frameRate: fps },
    audio: audioCfg ? { codec: "A_OPUS", sampleRate: 48000, channels } : undefined,
  });
  let failure: unknown = null;
  const copy = (c: EncodedVideoChunk | EncodedAudioChunk): Uint8Array => { const b = new Uint8Array(c.byteLength); c.copyTo(b); return b; };
  const desc = (d: AllowSharedBufferSource | undefined): Uint8Array | null =>
    !d ? null : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d).slice();

  const venc = new VideoEncoder({
    output: (chunk, meta) => {
      const d = desc(meta?.decoderConfig?.description);
      if (d) mux.setCodecPrivate("video", d);
      mux.addVideo({ data: copy(chunk), timestamp: chunk.timestamp, key: chunk.type === "key", duration: chunk.duration ?? undefined });
    },
    error: (e) => { failure = e; },
  });
  venc.configure({ ...base, codec: CODECS[codec].id });

  // the frame is drawn into a work canvas of the output size: any source size, odd sizes, and sources that are not canvases
  const work = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
  const g = (work as OffscreenCanvas).getContext("2d", { alpha: false }) as OffscreenCanvasRenderingContext2D | null; // same drawing API on either canvas
  const wait = (): Promise<void> => new Promise((r) => {
    if ("ondequeue" in venc) venc.addEventListener("dequeue", () => r(), { once: true });
    else setTimeout(r, 1);
  });
  const keyEvery = Math.max(1, Math.round((o.keyEvery ?? 2) * fps));
  const parts = count + (audio ? Math.ceil(count / 4) : 0);
  try {
    for (let i = 0; i < count; i++) {
      if (o.signal?.aborted) throw aborted();
      if (failure) throw failure;
      const img = i === 0 ? first : await pull(i);
      const timestamp = Math.round((i * 1e6) / fps), duration = Math.round(1e6 / fps);
      let frame: VideoFrame;
      if (g) {
        g.drawImage(img as CanvasImageSource, 0, 0, width, height);
        frame = new VideoFrame(work, { timestamp, duration });
      } else frame = new VideoFrame(img as CanvasImageSource, { timestamp, duration });
      venc.encode(frame, { keyFrame: i % keyEvery === 0 });
      frame.close();
      if (img instanceof VideoFrame && typeof source === "function") img.close();
      while (venc.encodeQueueSize > 4) await wait();
      o.onProgress?.((i + 1) / parts);
    }
    await venc.flush();
    if (failure) throw failure;

    if (audio && audioCfg) {
      const pcm = await at48k(audio, channels, count / fps);
      const aenc = new AudioEncoder({
        output: (chunk, meta) => {
          const d = desc(meta?.decoderConfig?.description);
          if (d) mux.setCodecPrivate("audio", d);
          mux.addAudio({ data: copy(chunk), timestamp: chunk.timestamp, key: true, duration: chunk.duration ?? undefined });
        },
        error: (e) => { failure = e; },
      });
      aenc.configure(audioCfg);
      const block = 4800; // 100 ms
      const len = pcm[0]!.length;
      for (let s = 0; s < len; s += block) {
        if (o.signal?.aborted) throw aborted();
        const n = Math.min(block, len - s);
        const data = new Float32Array(n * channels);
        for (let c = 0; c < channels; c++) data.set(pcm[c]!.subarray(s, s + n), c * n);
        const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round((s * 1e6) / 48000), data });
        aenc.encode(ad);
        ad.close();
        o.onProgress?.((count + (s / len) * (parts - count)) / parts);
      }
      await aenc.flush();
      aenc.close();
      if (failure) throw failure;
    }
  } finally {
    if (venc.state !== "closed") venc.close();
  }
  o.onProgress?.(1);
  return new Blob([mux.finish()], { type: "video/webm" });
}

// Opus runs at 48 kHz: resample (OfflineAudioContext) when the sound is at another rate; cut or pad to the duration
async function at48k(buf: AudioBuffer, channels: number, seconds: number): Promise<Float32Array[]> {
  const len = Math.round(seconds * 48000);
  let src: AudioBuffer = buf;
  if (buf.sampleRate !== 48000) {
    const ctx = new OfflineAudioContext({ numberOfChannels: channels, length: Math.max(1, Math.ceil(buf.duration * 48000)), sampleRate: 48000 });
    const n = ctx.createBufferSource();
    n.buffer = buf; n.connect(ctx.destination); n.start(0);
    src = await ctx.startRendering();
  }
  return Array.from({ length: channels }, (_, c) => {
    const out = new Float32Array(len);
    const d = src.getChannelData(Math.min(c, src.numberOfChannels - 1));
    out.set(d.subarray(0, Math.min(len, d.length)));
    return out;
  });
}

/** Options of recordCanvas(). @tr recordCanvas() seçenekleri. */
export interface RecordCanvasOptions {
  /** Capture rate (default 30). */
  fps?: number | undefined;
  /** Sound to record with the picture (e.g. an AudioContext MediaStreamDestination's stream, or a microphone). */
  audio?: MediaStream | undefined;
  /** Container / codecs (default: the first WebM type the browser records). */
  mimeType?: string | undefined;
  /** Bits per second for the video. */
  bitrate?: number | undefined;
}
/** A running canvas recording. @tr Süren bir tuval kaydı. */
export interface CanvasRecording {
  readonly mimeType: string;
  readonly recorder: MediaRecorder;
  stop(): Promise<Blob>;
  pause(): void;
  resume(): void;
}

const RECORD_TYPES = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm;codecs=av1,opus", "video/webm", "video/mp4;codecs=avc1,mp4a", "video/mp4"];
/** The first recording type this browser supports (video only drops the audio codec). @tr Tarayıcının kaydedebildiği ilk tür. */
export function recordType(withAudio = true): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of RECORD_TYPES) {
    const tt = withAudio ? t : t.replace(/,(opus|mp4a)/, "");
    if (MediaRecorder.isTypeSupported(tt)) return tt;
  }
  return null;
}

/** Record a canvas live with MediaRecorder (real time). @tr Bir tuvali MediaRecorder ile canlı kaydet. */
export function recordCanvas(canvas: HTMLCanvasElement, o: RecordCanvasOptions = {}): CanvasRecording {
  if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") throw new Error("recordCanvas: this browser cannot record a canvas");
  const stream = canvas.captureStream(o.fps ?? 30);
  for (const t of o.audio?.getAudioTracks() ?? []) stream.addTrack(t);
  const mimeType = o.mimeType ?? recordType(!!o.audio?.getAudioTracks().length) ?? "";
  const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), ...(o.bitrate ? { videoBitsPerSecond: o.bitrate } : {}) });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  rec.start(1000);
  let stopped: Promise<Blob> | null = null;
  return {
    mimeType: rec.mimeType || mimeType, recorder: rec,
    stop: () => stopped ??= new Promise<Blob>((resolve, reject) => {
      const end = (): void => {
        for (const t of stream.getVideoTracks()) t.stop(); // the canvas track only: the audio stream belongs to the caller
        resolve(new Blob(parts, { type: rec.mimeType || mimeType || "video/webm" }));
      };
      rec.onstop = end;
      rec.onerror = (e) => reject((e as unknown as { error?: unknown }).error ?? new Error("recordCanvas: recorder error"));
      if (rec.state === "inactive") end(); else rec.stop();
    }),
    pause: () => { if (rec.state === "recording") rec.pause(); },
    resume: () => { if (rec.state === "paused") rec.resume(); },
  };
}

/** What this browser can do for video out. @tr Bu tarayıcının video çıkışında yapabildikleri. */
export interface MediaOutSupport {
  /** WebCodecs encoders exist (encodeVideo). */
  webcodecs: boolean;
  /** Video codecs encodeVideo can use (at 1280×720 30 fps). */
  video: Record<VideoCodecName, boolean>;
  /** Opus AudioEncoder. */
  opus: boolean;
  /** MediaRecorder type recordCanvas would use (null: cannot record). */
  record: string | null;
  /** OfflineAudioContext (renderOffline). */
  offlineAudio: boolean;
}
/** Report what this browser can encode and record. @tr Tarayıcının neyi kodlayıp kaydedebildiğini bildir. */
export async function supports(): Promise<MediaOutSupport> {
  const video: Record<VideoCodecName, boolean> = { vp9: false, vp8: false, av1: false };
  const webcodecs = hasWebCodecs();
  if (webcodecs) {
    await Promise.all((Object.keys(CODECS) as VideoCodecName[]).map(async (c) => {
      try { video[c] = !!(await VideoEncoder.isConfigSupported({ codec: CODECS[c].id, width: 1280, height: 720, bitrate: 4e6, framerate: 30 })).supported; } catch { /* no */ }
    }));
  }
  let opus = false;
  if (typeof AudioEncoder !== "undefined") {
    try { opus = !!(await AudioEncoder.isConfigSupported({ codec: "opus", sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 })).supported; } catch { /* no */ }
  }
  return { webcodecs, video, opus, record: recordType(), offlineAudio: typeof OfflineAudioContext !== "undefined" };
}
