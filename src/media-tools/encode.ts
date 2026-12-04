// march/media-tools/encode: frames (and a sound) in, a WebM or MP4 file out, with WebCodecs. No DOM: runs in a worker.
//   const enc = encoder({ width: 1280, height: 720, fps: 30, audio: buffer })      WebM (VP9 / AV1 / VP8 + Opus)
//   for (…) await enc.add(frame, seconds)                                         waits while the encoder is busy
//   const blob = await enc.finish()                                                enc.container: "webm" | "mp4"
//   encoder({ …, mimeType: "video/mp4" })                                          MP4 (H.264 + AAC, else Opus), moov first
// The video codec comes from pickCodec (container-aware; `codec` is tried first), hardware when the device has it.
// The audio (an AudioBuffer, or anything with numberOfChannels / length / sampleRate / getChannelData) is encoded at
// finish(). An MP4 asked for on a device without an H.264 encoder falls back to WebM (`container` says which).
import { pickCodec, type CodecEnv, type PickedCodec } from "./codecs.ts";
import { webmMuxer, opusHead, type WebmVideoTrack } from "../media-out/webm.ts";
import { muxMp4, type EncodedChunk, type Mp4Input, type Mp4VideoTrack } from "../media-out/mp4.ts";

/** The sound to put in the file (an AudioBuffer fits). */
export interface AudioSource { numberOfChannels: number; length: number; sampleRate: number; getChannelData(channel: number): Float32Array }

/** WebCodecs classes the encoder uses (the global ones by default; fakes in tests). */
export interface EncodeEnv extends CodecEnv {
  VideoEncoderClass?: unknown;
  AudioEncoderClass?: unknown;
  VideoFrameClass?: unknown;
  AudioDataClass?: unknown;
}

export interface EncoderOptions {
  width: number;
  height: number;
  /** Frames per second (default 30). */
  fps?: number | undefined;
  /** "video/webm" (default) or "video/mp4". */
  mimeType?: string | undefined;
  /** Video codec to try first ("vp9", "av1", "h264", "avc1.640028"…). */
  codec?: string | undefined;
  /** Use only `codec` (no fallback chain). */
  strict?: boolean | undefined;
  audio?: AudioSource | null | undefined;
  /** Audio codec ("opus", "aac"); default Opus in WebM, AAC (else Opus) in MP4. */
  audioCodec?: string | undefined;
  /** Default: 0.1 bits per pixel per frame. */
  videoBitsPerSecond?: number | undefined;
  /** Default 128 000. */
  audioBitsPerSecond?: number | undefined;
  /** A keyframe every N frames (default fps × 2). */
  keyframeEvery?: number | undefined;
  /** "quality" (default) or "realtime" (faster, for proxies and live). */
  latencyMode?: "quality" | "realtime" | undefined;
  /** Frames waiting in the encoder before add() waits (default 8). */
  maxQueue?: number | undefined;
  env?: EncodeEnv | undefined;
}

export interface MediaEncoder {
  /** Encodes one frame shown at `time` seconds. The caller still owns (and closes) `frame`. */
  add(frame: VideoFrame, time: number): Promise<void>;
  /** Flushes, encodes the audio, muxes: the file. */
  finish(): Promise<Blob>;
  /** Stops; finish() then rejects. */
  cancel(): void;
  /** The file's container: known for sure once the first add() resolved (an MP4 without H.264 falls back to WebM). */
  readonly container: "webm" | "mp4";
  /** The video codec in use (after the first add()). */
  readonly codec: PickedCodec | null;
  /** Frames given so far. */
  readonly frames: number;
}

const G = globalThis as Record<string, unknown>;
type VE = { configure(c: unknown): void; encode(f: unknown, o?: unknown): void; flush(): Promise<void>; close(): void; encodeQueueSize: number; state: string; addEventListener?(t: string, f: () => void, o?: unknown): void };
type AE = VE;
type Chunk = { byteLength: number; timestamp: number; type?: string; copyTo(d: Uint8Array): void };
const bytesOf = (c: Chunk): Uint8Array => { const b = new Uint8Array(c.byteLength); c.copyTo(b); return b; };
const descr = (meta: unknown): Uint8Array | undefined => {
  const d = (meta as { decoderConfig?: { description?: ArrayBuffer | ArrayBufferView } } | undefined)?.decoderConfig?.description;
  return d ? (d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength)) : undefined;
};

type Out = { data: Uint8Array; ts: number; key: boolean };
interface EncodedAudio { data: Out[]; priv?: Uint8Array | undefined; sampleRate: number; channels: number; codec: string }

const drained = (e: VE): Promise<void> => new Promise((res) => {
  if (e.addEventListener) e.addEventListener("dequeue", () => res(), { once: true });
  else setTimeout(res, 4);
});
const classes = (env: EncodeEnv) => ({
  VideoEncoderC: (env.VideoEncoderClass ?? G["VideoEncoder"]) as (new (init: unknown) => VE) | undefined,
  AudioEncoderC: (env.AudioEncoderClass ?? G["AudioEncoder"]) as (new (init: unknown) => AE) | undefined,
  VideoFrameC: (env.VideoFrameClass ?? G["VideoFrame"]) as (new (f: unknown, init: unknown) => VideoFrame) | undefined,
  AudioDataC: (env.AudioDataClass ?? G["AudioData"]) as (new (init: unknown) => { close(): void }) | undefined,
});
const probeEnvOf = (env: EncodeEnv): CodecEnv => {
  const c = classes(env);
  return { ...env, VideoEncoder: env.VideoEncoder ?? (c.VideoEncoderC as unknown as CodecEnv["VideoEncoder"]), AudioEncoder: env.AudioEncoder ?? (c.AudioEncoderC as unknown as CodecEnv["AudioEncoder"]) };
};

// one sound through an AudioEncoder, a second at a time (with back-pressure)
async function encodeAudio(src: AudioSource, codec: string, bitrate: number, env: EncodeEnv, stopped: () => boolean, maxQueue = 8): Promise<EncodedAudio> {
  const { AudioEncoderC, AudioDataC } = classes(env);
  if (!AudioEncoderC || !AudioDataC) throw new Error("WebCodecs AudioEncoder is not available");
  const channels = Math.min(2, src.numberOfChannels), sampleRate = src.sampleRate;
  const out: Out[] = [];
  let priv: Uint8Array | undefined, err: unknown = null;
  const ae = new AudioEncoderC({ output: (c: Chunk, meta: unknown) => { const d = descr(meta); if (d) priv = d.slice(); out.push({ data: bytesOf(c), ts: c.timestamp, key: true }); }, error: (x: unknown) => { err = x; } });
  ae.configure({ codec, sampleRate, numberOfChannels: channels, bitrate, ...(codec.startsWith("mp4a") ? { aac: { format: "aac" } } : {}) });
  const N = sampleRate;
  for (let off = 0; off < src.length; off += N) {
    if (stopped()) { ae.close(); throw new Error("Cancelled"); }
    if (err) throw err;
    const len = Math.min(N, src.length - off);
    const data = new Float32Array(len * channels);
    for (let c = 0; c < channels; c++) data.set(src.getChannelData(c).subarray(off, off + len), c * len);
    const ad = new AudioDataC({ format: "f32-planar", sampleRate, numberOfFrames: len, numberOfChannels: channels, timestamp: Math.round((off / sampleRate) * 1e6), data });
    ae.encode(ad);
    ad.close();
    if (ae.encodeQueueSize > maxQueue) await drained(ae);
  }
  await ae.flush();
  ae.close();
  if (err) throw err;
  return { data: out, priv, sampleRate, channels, codec };
}

// the audio codec for a container: Opus in WebM; AAC, else Opus, in MP4
async function audioCodecFor(container: "webm" | "mp4", src: AudioSource, bitrate: number, env: EncodeEnv, codec?: string): Promise<string | null> {
  const pref = codec ? [codec] : container === "mp4" ? ["aac", "opus"] : ["opus"];
  const picked = await pickCodec({ kind: "audio", use: "encode", prefer: pref, strict: true, sampleRate: src.sampleRate, numberOfChannels: Math.min(2, src.numberOfChannels), bitrate, env: probeEnvOf(env) });
  return picked && (container === "mp4" || picked.id === "opus") ? picked.codec : null;
}

/** Options of encodeAudioFile(). */
export interface AudioFileOptions {
  /** "audio/webm" (default, Opus) or "audio/mp4" (AAC, else Opus). */
  mimeType?: string | undefined;
  codec?: string | undefined;
  /** Default 128 000. */
  bitsPerSecond?: number | undefined;
  signal?: AbortSignal | undefined;
  env?: EncodeEnv | undefined;
}

/** A sound alone into a WebM (Opus) or MP4 (AAC / Opus) file. */
export async function encodeAudioFile(src: AudioSource, o: AudioFileOptions = {}): Promise<Blob> {
  const env = o.env ?? {};
  const container = /mp4/i.test(o.mimeType ?? "") ? "mp4" : "webm";
  const bitrate = o.bitsPerSecond ?? 128_000;
  const codec = await audioCodecFor(container, src, bitrate, env, o.codec);
  if (!codec) throw new Error(`No ${container === "mp4" ? "AAC or Opus" : "Opus"} audio encoder`);
  const a = await encodeAudio(src, codec, bitrate, env, () => !!o.signal?.aborted);
  return muxAll(container, null, a, src.length / src.sampleRate);
}

// the file from encoded tracks, muxed by march/media-out (one WebM and one MP4 writer in March)
const webmVideo = (c: string): WebmVideoTrack["codec"] => (/^av01|^av1/i.test(c) ? "V_AV1" : /^vp8/i.test(c) ? "V_VP8" : "V_VP9");
const mp4Video = (c: string): Mp4VideoTrack["codec"] => (/^av01|^av1/i.test(c) ? "av1" : /^vp09|^vp9/i.test(c) ? "vp9" : "h264");
// each chunk lasts until the next one (the last: one frame / its own length)
const timed = (list: Out[], last: number): EncodedChunk[] => list.map((f, i) => ({
  type: f.key ? "key" : "delta", timestamp: f.ts, duration: Math.max(1, (list[i + 1]?.ts ?? f.ts + last) - f.ts), data: f.data,
}));
function muxAll(container: "webm" | "mp4", v: { codec: string; width: number; height: number; fps: number; priv?: Uint8Array | undefined; data: Out[] } | null, a: EncodedAudio | null, durationS?: number): Blob {
  const frameUs = v ? Math.round(1e6 / v.fps) : 0;
  const audioUs = a && a.data.length > 1 ? a.data[1]!.ts - a.data[0]!.ts : 20_000;
  if (container === "mp4") {
    const tracks: Mp4Input[] = [];
    if (v) tracks.push({ kind: "video", codec: mp4Video(v.codec), codecString: v.codec, width: v.width, height: v.height, description: v.priv, chunks: timed(v.data, frameUs) });
    if (a) tracks.push({ kind: "audio", codec: a.codec.startsWith("mp4a") ? "aac" : "opus", sampleRate: a.sampleRate, channels: a.channels, description: a.priv, chunks: timed(a.data, audioUs) });
    return new Blob(muxMp4(tracks) as BlobPart[], { type: v ? "video/mp4" : "audio/mp4" });
  }
  const mux = webmMuxer({
    video: v ? { codec: webmVideo(v.codec), width: v.width, height: v.height, frameRate: v.fps, codecPrivate: v.priv } : undefined,
    audio: a ? { codec: "A_OPUS", sampleRate: a.sampleRate, channels: a.channels, codecPrivate: a.priv ?? opusHead(a.channels, a.sampleRate) } : undefined,
  });
  if (v) for (const c of timed(v.data, frameUs)) mux.addVideo({ data: c.data, timestamp: c.timestamp, key: c.type === "key", duration: c.duration });
  if (a) {
    const list = timed(a.data, audioUs);
    // an audio-only file's length: the sound's own when given
    if (!v && durationS && list.length) { const l = list[list.length - 1]!; l.duration = Math.max(1, Math.round(durationS * 1e6) - l.timestamp); }
    for (const c of list) mux.addAudio({ data: c.data, timestamp: c.timestamp, key: true, duration: c.duration });
  }
  return new Blob([mux.finish()], { type: v ? "video/webm" : "audio/webm" });
}

/** A frame-by-frame encoder into WebM or MP4 (see the module comment). */
export function encoder(o: EncoderOptions): MediaEncoder {
  const env = o.env ?? {};
  const fps = o.fps ?? 30;
  const { VideoEncoderC, VideoFrameC } = classes(env);
  const probeEnv = probeEnvOf(env);
  let container: "webm" | "mp4" = /mp4/i.test(o.mimeType ?? "") ? "mp4" : "webm";
  const bitrate = o.videoBitsPerSecond ?? Math.round(o.width * o.height * fps * 0.1);
  const keyEvery = Math.max(1, o.keyframeEvery ?? fps * 2);
  let picked: PickedCodec | null = null;
  let enc: VE | null = null;
  let failure: unknown = null;
  let cancelled = false;
  let n = 0;
  const video: Out[] = [];
  let videoPriv: Uint8Array | undefined;

  const ready = (async (): Promise<VE> => {
    if (!VideoEncoderC) throw new Error("WebCodecs VideoEncoder is not available");
    const want = container;
    const ask = (c: "webm" | "mp4"): Promise<PickedCodec | null> => pickCodec({
      kind: "video", use: "encode", container: c, prefer: o.codec ? [o.codec] : c === "mp4" ? ["h264"] : undefined, strict: o.strict,
      width: o.width, height: o.height, bitrate, framerate: fps, env: probeEnv,
    });
    picked = await ask(want);
    if (!picked && want === "mp4" && !o.strict) { picked = await ask("webm"); if (picked) container = "webm"; }
    if (!picked) throw new Error(`No ${want === "mp4" ? "H.264" : "WebM"} video encoder for ${o.width}×${o.height}`);
    const e = new VideoEncoderC({
      output: (chunk: Chunk, meta: unknown) => { const d = descr(meta); if (d) videoPriv = d.slice(); video.push({ data: bytesOf(chunk), ts: chunk.timestamp, key: chunk.type === "key" }); },
      error: (err: unknown) => { failure = err; },
    });
    e.configure({ ...picked.config, width: o.width, height: o.height, bitrate, framerate: fps, latencyMode: o.latencyMode ?? "quality", bitrateMode: "variable", ...(container === "mp4" ? { avc: { format: "avc" } } : {}) });
    enc = e;
    return e;
  })();
  ready.catch(() => { /* reported by add() / finish() */ });

  return {
    async add(frame, time) {
      const e = await ready;
      if (cancelled) throw new Error("Cancelled");
      if (failure) throw failure;
      while (e.encodeQueueSize > (o.maxQueue ?? 8) && !failure && !cancelled) await drained(e);
      const ts = Math.round(time * 1e6);
      const own = frame.timestamp !== ts && VideoFrameC ? new VideoFrameC(frame, { timestamp: ts }) : null;
      e.encode(own ?? frame, { keyFrame: n % keyEvery === 0 });
      own?.close();
      n++;
    },
    async finish() {
      const e = await ready;
      if (cancelled) throw new Error("Cancelled");
      await e.flush();
      e.close();
      if (failure) throw failure;
      let audio: EncodedAudio | null = null;
      if (o.audio && o.audio.length) {
        const br = o.audioBitsPerSecond ?? 128_000;
        const codec = await audioCodecFor(container, o.audio, br, env, o.audioCodec);
        if (codec) audio = await encodeAudio(o.audio, codec, br, env, () => cancelled, o.maxQueue);
      }
      return muxAll(container, { codec: picked!.codec, width: o.width, height: o.height, fps, priv: videoPriv, data: video }, audio);
    },
    cancel() { cancelled = true; const e = enc; if (e && e.state !== "closed") e.close(); },
    get container() { return container; },
    get codec() { return picked; },
    get frames() { return n; },
  };
}
