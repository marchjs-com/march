// Export pipeline (march/video/pro/deliver/encode): WebCodecs encoding of a rendered sequence into MP4 or WebM
// (browser only, feature-detected; the encoder classes are injectable so Node tests run it with fakes). Backpressure
// on encodeQueueSize, a keyframe every `keyframeSec`, audio in one-second blocks, and multi-threaded export: the
// frame range split on keyframe boundaries into segments that workers encode, concatenated in order by the muxer.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop frames|audio|preset|signal|hardware|workers|workerFactory
//   CHECK support (VideoEncoder / AudioEncoder present)
//   DERIVE segments (frame range split on keyframe-interval multiples, one per worker)
//   GUARD aborted (each frame; encoders closed, workers terminated)
//   TIMER delay (wait for the encoder's dequeue when encodeQueueSize is full)
//   EMIT progress (frames + audio seconds done)
//   DERIVE file (mp4 for H.264/AAC/AV1+AAC; webm for VP8/VP9/Opus) → bytes, mime, size
// The muxers are march/media-out's (one per format): /mp4 and /webm.
import { type Preset, type VideoConfig, type AudioConfig, videoEncoderConfig, audioEncoderConfig, mimeFor } from "./presets.ts";
import { muxMp4, av1ConfigRecord, type EncodedChunk, type Mp4Input } from "../../../media-out/mp4.ts";
import { webmMuxer, opusHead, type WebmOptions } from "../../../media-out/webm.ts";
import { clamp } from "../../../core/util.ts";

// ---------------------------------------------------------------------------------------------------------------
// Structural WebCodecs types (so fakes can stand in)

export interface ChunkLike {
  type: "key" | "delta";
  timestamp: number;
  duration: number | null;
  byteLength: number;
  copyTo(dest: Uint8Array): void;
}
export interface OutputMeta { decoderConfig?: { description?: ArrayBuffer | ArrayBufferView | undefined } | undefined }
interface EncoderInit { output: (chunk: ChunkLike, meta?: OutputMeta) => void; error: (e: unknown) => void }
export interface EncoderLike {
  configure(config: unknown): void;
  encode(input: unknown, options?: { keyFrame?: boolean }): void;
  flush(): Promise<void>;
  close(): void;
  readonly encodeQueueSize: number;
  addEventListener?(type: "dequeue", fn: () => void, opts?: { once?: boolean }): void;
}
export type EncoderCtor = new (init: EncoderInit) => EncoderLike;
export interface Closable { close(): void }
export type FrameCtor = new (src: unknown, init: { timestamp: number; duration: number }) => Closable;
export type AudioDataCtor = new (init: {
  format: "f32-planar"; sampleRate: number; numberOfFrames: number; numberOfChannels: number; timestamp: number; data: Float32Array;
}) => Closable;

/** The WebCodecs classes used (default: globalThis). */
export interface CodecEnv {
  VideoEncoder?: EncoderCtor | undefined;
  AudioEncoder?: EncoderCtor | undefined;
  VideoFrame?: FrameCtor | undefined;
  AudioData?: AudioDataCtor | undefined;
}

/** A rendered frame: VideoFrame, ImageBitmap, OffscreenCanvas (anything `new VideoFrame(src)` takes). */
export type FrameSource = object;
/** Planar float audio for a time range. */
export interface AudioBlock { sampleRate: number; numberOfChannels: number; planar: readonly Float32Array[] }

export interface ExportProgress { fraction: number; frames: number; totalFrames: number; audioSec: number }

export interface ExportOptions {
  frames: (index: number) => Promise<FrameSource>;
  audio?: ((fromSec: number, toSec: number) => Promise<AudioBlock>) | undefined;
  preset: Preset;
  durationSec: number;
  signal?: AbortSignal | undefined;
  onProgress?: ((p: ExportProgress) => void) | undefined;
  hardware?: "prefer-hardware" | "no-preference" | undefined;
  /** Encode in N parallel segments (needs `workerFactory`). */
  workers?: number | undefined;
  workerFactory?: ((index: number) => SegmentWorker) | undefined;
  env?: CodecEnv | undefined;
  /** Encoder queue depth before waiting (default 8). */
  maxQueue?: number | undefined;
}

export interface ExportResult {
  bytes: Uint8Array[];
  mime: string;
  size: number;
  durationSec: number;
  container: "mp4" | "webm";
}

// ---------------------------------------------------------------------------------------------------------------
// Segments

export interface SegmentJob {
  index: number;
  /** First frame (inclusive). */
  from: number;
  /** Last frame (exclusive). */
  to: number;
  fps: number;
  /** Frames between keyframes. */
  keyEvery: number;
  config: VideoConfig;
  maxQueue?: number | undefined;
}

export interface SegmentResult {
  index: number;
  chunks: EncodedChunk[];
  description?: Uint8Array | undefined;
}

/** A worker that encodes one segment (a Web Worker behind `postMessageWorker`, or a fake in tests). */
export interface SegmentWorker {
  encode(job: SegmentJob, onProgress: (framesDone: number) => void, signal: AbortSignal): Promise<SegmentResult>;
  terminate?(): void;
}

/** Splits [0, total) into at most `n` segments that each start on a keyframe (a multiple of keyEvery). */
export function splitSegments(total: number, n: number, keyEvery: number): { from: number; to: number }[] {
  const k = Math.max(1, Math.floor(keyEvery));
  const t = Math.max(0, Math.floor(total));
  const gops = Math.ceil(t / k);
  const per = Math.max(1, Math.ceil(gops / Math.max(1, Math.floor(n)))) * k;
  const out: { from: number; to: number }[] = [];
  for (let from = 0; from < t; from += per) out.push({ from, to: Math.min(t, from + per) });
  return out;
}

export function abortError(): Error {
  const e = new Error("Export aborted");
  e.name = "AbortError";
  return e;
}

const notSupported = (what: string): Error => { const e = new Error(`${what} is not available (WebCodecs)`); e.name = "NotSupportedError"; return e; };

const toBytes = (d: ArrayBuffer | ArrayBufferView): Uint8Array =>
  d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength));

function copyChunk(c: ChunkLike): EncodedChunk {
  const data = new Uint8Array(c.byteLength);
  c.copyTo(data);
  return { type: c.type, timestamp: c.timestamp, duration: c.duration ?? 0, data };
}

/** Waits until the encoder's queue has room (its dequeue event, or a short timer where there is none). */
async function room(enc: EncoderLike, max: number): Promise<void> {
  while (enc.encodeQueueSize > max) {
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 4);
      enc.addEventListener?.("dequeue", () => { clearTimeout(t); resolve(); }, { once: true });
    });
  }
}

const isVideoFrame = (s: object): s is Closable => "codedWidth" in s && typeof (s as Partial<Closable>).close === "function";

/** Encodes frames [job.from, job.to) with one VideoEncoder. Used on the main thread and inside segment workers. */
export async function encodeSegment(
  job: SegmentJob, frames: (index: number) => Promise<FrameSource>, env: CodecEnv,
  signal?: AbortSignal | undefined, onProgress?: ((framesDone: number) => void) | undefined,
): Promise<SegmentResult> {
  const VE = env.VideoEncoder, VF = env.VideoFrame;
  if (!VE || !VF) throw notSupported("VideoEncoder");
  const chunks: EncodedChunk[] = [];
  let description: Uint8Array | undefined;
  let failure: unknown = null;
  const enc = new VE({
    output: (c, meta) => {
      chunks.push(copyChunk(c));
      const d = meta?.decoderConfig?.description;
      if (d && !description) description = toBytes(d);
    },
    error: (e) => { failure = e ?? new Error("encoder error"); },
  });
  try {
    enc.configure(job.config);
    const frameUs = 1e6 / job.fps;
    const max = job.maxQueue ?? 8;
    for (let i = job.from; i < job.to; i++) {
      if (signal?.aborted) throw abortError();
      if (failure) throw failure;
      await room(enc, max);
      const src = await frames(i);
      if (signal?.aborted) { if (isVideoFrame(src)) src.close(); throw abortError(); }
      const frame = new VF(src, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
      if (isVideoFrame(src) && src !== frame) src.close();
      try { enc.encode(frame, { keyFrame: (i - job.from) % job.keyEvery === 0 }); } finally { frame.close(); }
      onProgress?.(i - job.from + 1);
    }
    await enc.flush();
    if (failure) throw failure;
  } finally {
    try { enc.close(); } catch { /* already closed */ }
  }
  if (chunks[0] && chunks[0].type !== "key") throw new Error(`segment ${job.index} does not start on a keyframe`);
  return { index: job.index, chunks, description };
}

/** Encodes the audio in one-second blocks. */
async function encodeAudio(
  audio: (fromSec: number, toSec: number) => Promise<AudioBlock>, config: AudioConfig, durationSec: number, env: CodecEnv,
  signal: AbortSignal | undefined, onSec: (sec: number) => void, maxQueue: number,
): Promise<{ chunks: EncodedChunk[]; description?: Uint8Array | undefined }> {
  const AE = env.AudioEncoder, AD = env.AudioData;
  if (!AE || !AD) throw notSupported("AudioEncoder");
  const chunks: EncodedChunk[] = [];
  let description: Uint8Array | undefined;
  let failure: unknown = null;
  const enc = new AE({
    output: (c, meta) => { chunks.push(copyChunk(c)); const d = meta?.decoderConfig?.description; if (d && !description) description = toBytes(d); },
    error: (e) => { failure = e ?? new Error("encoder error"); },
  });
  try {
    enc.configure(config);
    let samples = 0;
    for (let from = 0; from < durationSec; from += 1) {
      if (signal?.aborted) throw abortError();
      if (failure) throw failure;
      await room(enc, maxQueue);
      const to = Math.min(durationSec, from + 1);
      const b = await audio(from, to);
      const ch = clamp(b.planar.length, 1, b.numberOfChannels);
      const n = b.planar[0]?.length ?? 0;
      if (n > 0) {
        const data = new Float32Array(n * ch);
        for (let c = 0; c < ch; c++) data.set((b.planar[c] as Float32Array).subarray(0, n), c * n);
        const ad = new AD({ format: "f32-planar", sampleRate: b.sampleRate, numberOfFrames: n, numberOfChannels: ch, timestamp: Math.round((samples * 1e6) / b.sampleRate), data });
        try { enc.encode(ad); } finally { ad.close(); }
        samples += n;
      }
      onSec(to);
    }
    await enc.flush();
    if (failure) throw failure;
  } finally {
    try { enc.close(); } catch { /* already closed */ }
  }
  return { chunks, description };
}

/** Runs segments on workers in parallel; any failure or abort terminates them all. Results come back in order. */
export async function runSegments(
  jobs: readonly SegmentJob[], factory: (index: number) => SegmentWorker, signal: AbortSignal | undefined,
  onProgress: (framesDone: number) => void,
): Promise<SegmentResult[]> {
  const inner = new AbortController();
  const stop = () => inner.abort();
  signal?.addEventListener("abort", stop, { once: true });
  const done = jobs.map(() => 0);
  const workers = jobs.map((_j, i) => factory(i));
  try {
    if (signal?.aborted) throw abortError();
    const results = await Promise.all(jobs.map((job, i) =>
      (workers[i] as SegmentWorker).encode(job, (n) => { done[i] = n; onProgress(done.reduce((a, b) => a + b, 0)); }, inner.signal)
        .catch((e: unknown) => { inner.abort(); throw e; })));
    if (signal?.aborted) throw abortError();
    return results.sort((a, b) => a.index - b.index);
  } catch (e) {
    throw signal?.aborted ? abortError() : e;
  } finally {
    signal?.removeEventListener("abort", stop);
    for (const w of workers) { try { w.terminate?.(); } catch { /* gone */ } }
  }
}

/** Joins segment results into one chunk list (segment order; each segment starts on a keyframe). */
export function joinSegments(results: readonly SegmentResult[]): { chunks: EncodedChunk[]; description?: Uint8Array | undefined } {
  const sorted = [...results].sort((a, b) => a.index - b.index);
  const chunks: EncodedChunk[] = [];
  for (const r of sorted) for (const c of r.chunks) chunks.push(c);
  return { chunks, description: sorted.find((r) => r.description)?.description };
}

/** Exports a sequence with WebCodecs into the preset's container. */
export async function exportSequence(o: ExportOptions): Promise<ExportResult> {
  const env: CodecEnv = o.env ?? (globalThis as unknown as CodecEnv);
  const p = o.preset;
  const dur = Number.isFinite(o.durationSec) && o.durationSec > 0 ? o.durationSec : 0;
  if (o.signal?.aborted) throw abortError();
  const vcfg = videoEncoderConfig(p, o.hardware);
  const acfg = o.audio ? audioEncoderConfig(p) : null;
  if (vcfg && (!env.VideoEncoder || !env.VideoFrame)) throw notSupported("VideoEncoder");
  if (acfg && (!env.AudioEncoder || !env.AudioData)) throw notSupported("AudioEncoder");
  const fps = p.video?.fps ?? 30;
  const total = vcfg ? Math.max(1, Math.round(dur * fps)) : 0;
  const keyEvery = Math.max(1, Math.round((p.video?.keyframeSec ?? 2) * fps));
  const maxQueue = o.maxQueue ?? 8;
  let frames = 0, audioSec = 0;
  const report = () => {
    const v = total ? frames / total : 1;
    const a = acfg && dur ? audioSec / dur : 1;
    const fraction = vcfg && acfg ? v * 0.9 + a * 0.1 : vcfg ? v : a;
    o.onProgress?.({ fraction: Math.min(1, fraction), frames, totalFrames: total, audioSec });
  };

  const videoPart = async (): Promise<{ chunks: EncodedChunk[]; description?: Uint8Array | undefined } | null> => {
    if (!vcfg) return null;
    const n = Math.max(1, Math.floor(o.workers ?? 1));
    if (n > 1 && o.workerFactory) {
      const jobs = splitSegments(total, n, keyEvery).map((s, index) => ({ index, ...s, fps, keyEvery, config: vcfg, maxQueue }));
      return joinSegments(await runSegments(jobs, o.workerFactory, o.signal, (d) => { frames = d; report(); }));
    }
    const r = await encodeSegment({ index: 0, from: 0, to: total, fps, keyEvery, config: vcfg, maxQueue }, o.frames, env, o.signal, (d) => { frames = d; report(); });
    return { chunks: r.chunks, description: r.description };
  };
  const audioPart = acfg && o.audio
    ? encodeAudio(o.audio, acfg, dur, env, o.signal, (s) => { audioSec = s; report(); }, maxQueue)
    : Promise.resolve(null);

  const [v, a] = await Promise.all([videoPart(), audioPart]);
  if (o.signal?.aborted) throw abortError();

  let bytes: Uint8Array[];
  if (p.container === "mp4") {
    const tracks: Mp4Input[] = [];
    if (v && p.video) {
      const codec = p.video.codec;
      if (codec === "vp8") throw new Error("VP8 cannot go in MP4");
      tracks.push({ kind: "video", codec, width: p.video.width, height: p.video.height, description: v.description, codecString: vcfg?.codec, chunks: v.chunks });
    }
    if (a && p.audio) tracks.push({ kind: "audio", codec: p.audio.codec, sampleRate: p.audio.sampleRate, channels: p.audio.channels, bitrate: p.audio.bitrate, description: a.description, chunks: a.chunks });
    bytes = muxMp4(tracks, { faststart: true });
  } else {
    const wo: WebmOptions = {};
    if (v && p.video) {
      const codec = p.video.codec;
      if (codec === "h264") throw new Error("H.264 cannot go in WebM");
      const codecPrivate = codec === "av1" ? av1ConfigRecord(vcfg?.codec, v.description) : undefined;
      wo.video = { codec: codec === "vp8" ? "V_VP8" : codec === "vp9" ? "V_VP9" : "V_AV1", width: p.video.width, height: p.video.height, frameRate: fps, codecPrivate };
    }
    if (a && p.audio) {
      if (p.audio.codec !== "opus") throw new Error("WebM audio must be Opus");
      wo.audio = { codec: "A_OPUS", sampleRate: p.audio.sampleRate, channels: p.audio.channels, codecPrivate: a.description ?? opusHead(p.audio.channels, p.audio.sampleRate) };
    }
    const mux = webmMuxer(wo);
    if (v && wo.video) for (const c of v.chunks) mux.addVideo({ data: c.data, timestamp: c.timestamp, key: c.type === "key", duration: c.duration });
    if (a && wo.audio) for (const c of a.chunks) mux.addAudio({ data: c.data, timestamp: c.timestamp, key: true, duration: c.duration });
    bytes = [mux.finish()];
  }
  const size = bytes.reduce((s, b) => s + b.length, 0);
  report();
  return { bytes, mime: mimeFor(p), size, durationSec: dur, container: p.container };
}

// ---------------------------------------------------------------------------------------------------------------
// Web Worker glue

/** The parts of a Worker (or worker scope) used here. */
export interface PortLike {
  postMessage(msg: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", fn: (e: { data: unknown }) => void): void;
  removeEventListener?(type: "message", fn: (e: { data: unknown }) => void): void;
  terminate?(): void;
}

type Msg =
  | { type: "encode"; id: number; job: SegmentJob }
  | { type: "abort"; id: number }
  | { type: "progress"; id: number; done: number }
  | { type: "done"; id: number; result: SegmentResult }
  | { type: "error"; id: number; name: string; message: string };

let nextId = 1;

/** Main-thread side: a SegmentWorker over a Web Worker running `serveSegments`. */
export function postMessageWorker(port: PortLike): SegmentWorker {
  return {
    encode(job, onProgress, signal) {
      const id = nextId++;
      return new Promise<SegmentResult>((resolve, reject) => {
        const onAbort = () => { port.postMessage({ type: "abort", id } satisfies Msg); finish(); reject(abortError()); };
        const onMsg = (e: { data: unknown }) => {
          const m = e.data as Msg | null;
          if (!m || typeof m !== "object" || m.id !== id) return;
          if (m.type === "progress") onProgress(m.done);
          else if (m.type === "done") { finish(); resolve(m.result); }
          else if (m.type === "error") { finish(); const err = new Error(m.message); err.name = m.name; reject(err); }
        };
        const finish = () => { port.removeEventListener?.("message", onMsg); signal.removeEventListener("abort", onAbort); };
        if (signal.aborted) { reject(abortError()); return; }
        port.addEventListener("message", onMsg);
        signal.addEventListener("abort", onAbort, { once: true });
        port.postMessage({ type: "encode", id, job } satisfies Msg);
      });
    },
    terminate() { port.terminate?.(); },
  };
}

/** Worker side: answers `encode` messages with `encodeSegment` over the worker's own frame renderer. */
export function serveSegments(scope: PortLike, frames: (index: number) => Promise<FrameSource>, env: CodecEnv = globalThis as unknown as CodecEnv): void {
  const running = new Map<number, AbortController>();
  scope.addEventListener("message", (e) => {
    const m = e.data as Msg | null;
    if (!m || typeof m !== "object") return;
    if (m.type === "abort") { running.get(m.id)?.abort(); return; }
    if (m.type !== "encode") return;
    const abort = new AbortController();
    running.set(m.id, abort);
    encodeSegment(m.job, frames, env, abort.signal, (done) => scope.postMessage({ type: "progress", id: m.id, done } satisfies Msg))
      .then((result) => scope.postMessage({ type: "done", id: m.id, result } satisfies Msg, result.chunks.map((c) => c.data.buffer as ArrayBuffer)))
      .catch((err: unknown) => {
        const x = err instanceof Error ? err : new Error(String(err));
        scope.postMessage({ type: "error", id: m.id, name: x.name, message: x.message } satisfies Msg);
      })
      .finally(() => running.delete(m.id));
  });
}
