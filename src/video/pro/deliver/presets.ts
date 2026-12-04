// Export presets (march/video/pro/deliver/presets): delivery targets as data (YouTube, Shorts/Reels, square,
// presentation, archive, audio only, animated preview), recommended bitrates, smart compression to a target file size,
// codec strings chosen by level from resolution and frame rate, and a feature-detected WebCodecs support check.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop width|height|fps|codec|durationSec|targetSizeMB|quality|motion
//   DERIVE bitrate (pixels^0.9 × fps^0.75 × codec efficiency × quality × motion)
//   DERIVE target bitrate (size budget − audio − container overhead; clamped to floor and ceiling)
//   DERIVE codec string (smallest level whose picture size, sample rate and bitrate fit)
//   DERIVE container (H.264/AAC → mp4; VP8/VP9/Opus → webm; AV1 follows the audio)
//   CHECK support (VideoEncoder/AudioEncoder.isConfigSupported, feature-detected)

export type VideoCodec = "h264" | "vp8" | "vp9" | "av1";
export type AudioCodec = "aac" | "opus";
export type Container = "mp4" | "webm";
export type Quality = "draft" | "good" | "best";
export type Motion = "low" | "normal" | "high";

export interface VideoSettings {
  codec: VideoCodec;
  width: number;
  height: number;
  fps: number;
  /** Bits per second. */
  bitrate: number;
  /** Seconds between keyframes. */
  keyframeSec: number;
  bitrateMode?: "constant" | "variable" | "quantizer" | undefined;
  /** Full codec string (avc1.640028…); derived when missing. */
  codecString?: string | undefined;
}

export interface AudioSettings {
  codec: AudioCodec;
  sampleRate: number;
  channels: number;
  /** Bits per second. */
  bitrate: number;
}

export interface Preset {
  id: string;
  name: string;
  container: Container;
  video?: VideoSettings | undefined;
  audio?: AudioSettings | undefined;
  /** Free tags for pickers: "social", "vertical", "archive"… */
  tags?: readonly string[] | undefined;
}

// ---------------------------------------------------------------------------------------------------------------
// Bitrates

/** Bits a codec needs relative to H.264 for the same picture quality. */
export const CODEC_EFFICIENCY: Readonly<Record<VideoCodec, number>> = { h264: 1, vp8: 1.1, vp9: 0.65, av1: 0.5 };
const QUALITY: Readonly<Record<Quality, number>> = { draft: 0.55, good: 1, best: 1.6 };
const MOTION: Readonly<Record<Motion, number>> = { low: 0.75, normal: 1, high: 1.35 };
/** H.264 at 1080p30, "good", normal motion (YouTube's SDR upload recommendation). */
const BASE_1080P30 = 8_000_000;
const PX_1080 = 1920 * 1080;
/** Never below this many bits per second for video, whatever the size budget says. */
export const MIN_VIDEO_BITRATE = 150_000;

export interface BitrateInput {
  width: number;
  height: number;
  fps: number;
  codec: VideoCodec;
  quality?: Quality | undefined;
  motion?: Motion | undefined;
}

const pos = (n: number, d: number): number => (Number.isFinite(n) && n > 0 ? n : d);

/** Recommended video bitrate (bits/s) for a resolution, frame rate and codec. */
export function recommendedBitrate(o: BitrateInput): number {
  const px = pos(o.width, 1920) * pos(o.height, 1080);
  const fps = pos(o.fps, 30);
  const b = BASE_1080P30 * Math.pow(px / PX_1080, 0.9) * Math.pow(fps / 30, 0.75)
    * (CODEC_EFFICIENCY[o.codec] ?? 1) * QUALITY[o.quality ?? "good"] * MOTION[o.motion ?? "normal"];
  return Math.max(MIN_VIDEO_BITRATE, Math.round(b / 1000) * 1000);
}

/** The lowest bitrate that still gives a watchable picture (bits/s). */
export function floorBitrate(o: BitrateInput): number {
  return Math.max(MIN_VIDEO_BITRATE, Math.round(recommendedBitrate({ ...o, quality: "good", motion: "low" }) * 0.12));
}

/** Default audio bitrate per codec and channel count (bits/s). */
export function audioBitrateFor(codec: AudioCodec, channels = 2): number {
  const ch = Math.max(1, Math.min(Math.round(pos(channels, 2)), 8));
  return (codec === "opus" ? 64_000 : 96_000) * (ch <= 2 ? ch : 2 + (ch - 2) * 0.75);
}

export interface SmartBitrateInput extends BitrateInput {
  durationSec: number;
  /** Target file size in megabytes (1 MB = 1 000 000 bytes). */
  targetSizeMB?: number | undefined;
  /** Audio bits/s included in the size budget; 0 for none (default 128 kb/s). */
  audioBitrate?: number | undefined;
  container?: Container | undefined;
}

export interface SmartBitrate {
  /** Video bits per second. */
  video: number;
  audio: number;
  /** Bytes the container adds (estimate). */
  overheadBytes: number;
  /** Estimated file size in bytes. */
  sizeBytes: number;
  /** "floor": the target was too small and the floor won; "ceiling": more bits would not look better. */
  clamped: "floor" | "ceiling" | null;
  /** False when the target size cannot be met without going under the floor. */
  fits: boolean;
}

/** Container overhead: a fixed header plus bytes per frame and per audio packet. */
export function containerOverhead(container: Container, durationSec: number, fps: number, hasAudio: boolean): number {
  const frames = Math.max(0, durationSec) * pos(fps, 30);
  const packets = hasAudio ? Math.max(0, durationSec) * 50 : 0;
  const per = container === "mp4" ? 12 : 10;
  return Math.round(4096 + (frames + packets) * per + durationSec * 40);
}

/**
 * Smart compression: the video bitrate that hits a target file size after audio and container overhead, never under
 * a sane floor and never above the "best" bitrate (more bits stop helping). Without a target: the recommended rate.
 */
export function smartBitrate(o: SmartBitrateInput): SmartBitrate {
  const dur = pos(o.durationSec, 1);
  const audio = o.audioBitrate === undefined ? 128_000 : Math.max(0, o.audioBitrate);
  const container = o.container ?? containerFor(o.codec, audio > 0 ? "aac" : undefined);
  const overheadBytes = containerOverhead(container, dur, o.fps, audio > 0);
  const floor = floorBitrate(o);
  const ceiling = recommendedBitrate({ ...o, quality: "best" });
  let video: number;
  let clamped: SmartBitrate["clamped"] = null;
  let fits = true;
  if (o.targetSizeMB !== undefined && Number.isFinite(o.targetSizeMB) && o.targetSizeMB > 0) {
    const budgetBits = o.targetSizeMB * 1_000_000 * 8 - overheadBytes * 8 - audio * dur;
    video = Math.floor(budgetBits / dur);
    if (video < floor) { video = floor; clamped = "floor"; fits = false; }
    else if (video > ceiling) { video = ceiling; clamped = "ceiling"; }
  } else {
    video = Math.min(Math.max(recommendedBitrate(o), floor), ceiling);
  }
  const sizeBytes = Math.round(((video + audio) * dur) / 8 + overheadBytes);
  return { video, audio, overheadBytes, sizeBytes, clamped, fits };
}

// ---------------------------------------------------------------------------------------------------------------
// Codec strings

const hex2 = (n: number): string => n.toString(16).toUpperCase().padStart(2, "0");
const dec2 = (n: number): string => String(n).padStart(2, "0");

/** H.264 levels: [level_idc, max macroblocks per frame, max macroblocks per second, max bitrate (kb/s, Main)]. */
const AVC_LEVELS: readonly (readonly [number, number, number, number])[] = [
  [30, 1620, 40500, 10000], [31, 3600, 108000, 14000], [32, 5120, 216000, 20000],
  [40, 8192, 245760, 20000], [41, 8192, 245760, 50000], [42, 8704, 522240, 50000],
  [50, 22080, 589824, 135000], [51, 36864, 983040, 240000], [52, 36864, 2073600, 240000],
  [60, 139264, 4177920, 240000], [61, 139264, 8355840, 480000], [62, 139264, 16711680, 800000],
];

/** VP9 levels: [level ×10, max luma picture size, max luma sample rate, max bitrate (kb/s)]. */
const VP9_LEVELS: readonly (readonly [number, number, number, number])[] = [
  [10, 36864, 829440, 200], [11, 73728, 2764800, 800], [20, 122880, 4608000, 1800], [21, 245760, 9216000, 3600],
  [30, 552960, 20736000, 7200], [31, 983040, 36864000, 12000], [40, 2228224, 83558400, 18000],
  [41, 2228224, 160432128, 30000], [50, 8912896, 311951360, 60000], [51, 8912896, 588251136, 120000],
  [52, 8912896, 1176502272, 180000], [60, 35651584, 1176502272, 180000], [61, 35651584, 2353004544, 240000],
  [62, 35651584, 4706009088, 480000],
];

/** AV1 levels: [seq_level_idx, max picture size, max display rate, max bitrate Main tier (kb/s)]. */
const AV1_LEVELS: readonly (readonly [number, number, number, number])[] = [
  [0, 147456, 4423680, 1500], [1, 278784, 8363520, 3000], [4, 665856, 19975680, 6000], [5, 1065024, 31950720, 10000],
  [8, 2359296, 70778880, 12000], [9, 2359296, 141557760, 20000], [12, 8912896, 267386880, 30000],
  [13, 8912896, 534773760, 40000], [14, 8912896, 1069547520, 60000], [15, 8912896, 1069547520, 60000],
  [16, 35651584, 1069547520, 60000], [17, 35651584, 2139095040, 100000], [18, 35651584, 4278190080, 160000],
  [19, 35651584, 4278190080, 160000],
];

function pick<T extends readonly [number, number, number, number]>(levels: readonly T[], size: number, rate: number, kbps: number): T {
  for (const l of levels) if (size <= l[1] && rate <= l[2] && kbps <= l[3]) return l;
  return levels[levels.length - 1] as T;
}

/** The codec string for a video codec at a resolution, frame rate and (optional) bitrate. */
export function videoCodecString(codec: VideoCodec, width: number, height: number, fps: number, bitrate = 0): string {
  const w = pos(width, 1920), h = pos(height, 1080), f = pos(fps, 30), kbps = Math.max(0, bitrate) / 1000;
  if (codec === "h264") {
    const mbs = Math.ceil(w / 16) * Math.ceil(h / 16);
    // High profile allows 1.25× the Main bitrate.
    const l = pick(AVC_LEVELS.map((x) => [x[0], x[1], x[2], x[3] * 1.25] as const), mbs, mbs * f, kbps);
    return `avc1.6400${hex2(l[0])}`;
  }
  if (codec === "vp9") return `vp09.00.${dec2(pick(VP9_LEVELS, w * h, w * h * f, kbps)[0])}.08`;
  if (codec === "av1") {
    const l = pick(AV1_LEVELS, w * h, w * h * f, kbps);
    return `av01.0.${dec2(l[0])}M.08`;
  }
  return "vp8";
}

/** The codec string for an audio codec. */
export const audioCodecString = (codec: AudioCodec): string => (codec === "aac" ? "mp4a.40.2" : "opus");

/** The container a codec pair goes in: H.264 or AAC → mp4; VP8/VP9 → webm; AV1 → webm with Opus, else mp4. */
export function containerFor(video: VideoCodec | undefined, audio: AudioCodec | undefined): Container {
  if (video === "h264" || audio === "aac") return "mp4";
  if (video === "vp8" || video === "vp9") return "webm";
  if (video === "av1") return audio === "opus" ? "webm" : "mp4";
  return audio === "opus" ? "webm" : "mp4";
}

/** MIME type with codecs for a preset (`video/mp4; codecs="avc1.640028,mp4a.40.2"`). */
export function mimeFor(p: Preset): string {
  const codecs = [p.video ? p.video.codecString ?? codecStringOf(p.video) : null, p.audio ? audioCodecString(p.audio.codec) : null]
    .filter((x): x is string => !!x);
  const kind = p.video ? "video" : "audio";
  return `${kind}/${p.container}; codecs="${codecs.join(",")}"`;
}

const codecStringOf = (v: VideoSettings): string => videoCodecString(v.codec, v.width, v.height, v.fps, v.bitrate);

// ---------------------------------------------------------------------------------------------------------------
// Presets

function video(codec: VideoCodec, width: number, height: number, fps: number, extra?: Partial<VideoSettings> & { quality?: Quality }): VideoSettings {
  const bitrate = extra?.bitrate ?? recommendedBitrate({ width, height, fps, codec, quality: extra?.quality });
  const v: VideoSettings = { codec, width, height, fps, bitrate, keyframeSec: extra?.keyframeSec ?? 2, bitrateMode: extra?.bitrateMode ?? "variable" };
  return { ...v, codecString: codecStringOf(v) };
}
const audio = (codec: AudioCodec, bitrate?: number, channels = 2): AudioSettings =>
  ({ codec, sampleRate: 48000, channels, bitrate: bitrate ?? (codec === "opus" ? 128_000 : 192_000) });

function make(id: string, name: string, v: VideoSettings | undefined, a: AudioSettings | undefined, tags: readonly string[]): Preset {
  return { id, name, container: containerFor(v?.codec, a?.codec), video: v, audio: a, tags };
}

/** The built-in delivery presets. Change codecs with `withCodecs`. */
export const PRESETS: readonly Preset[] = [
  make("youtube-4k", "YouTube 4K", video("h264", 3840, 2160, 30), audio("aac", 384_000), ["youtube", "web"]),
  make("youtube-1080p", "YouTube 1080p", video("h264", 1920, 1080, 30), audio("aac", 384_000), ["youtube", "web"]),
  make("youtube-720p", "YouTube 720p", video("h264", 1280, 720, 30), audio("aac", 256_000), ["youtube", "web"]),
  make("vertical-1080", "Shorts / Reels / Stories", video("h264", 1080, 1920, 30), audio("aac", 192_000), ["social", "vertical"]),
  make("square-1080", "Square 1:1", video("h264", 1080, 1080, 30), audio("aac", 192_000), ["social", "square"]),
  make("presentation-1080p", "Presentation", video("h264", 1920, 1080, 15, { keyframeSec: 4, quality: "good" }), audio("aac", 128_000), ["slides"]),
  make("archive-1080p", "Archive (high bitrate)", video("h264", 1920, 1080, 30, { quality: "best", keyframeSec: 1, bitrate: 50_000_000 }), audio("aac", 320_000), ["archive"]),
  make("audio-opus", "Audio only (Opus)", undefined, audio("opus", 160_000), ["audio"]),
  make("audio-aac", "Audio only (AAC)", undefined, audio("aac", 256_000), ["audio"]),
  make("preview-webm", "Animated preview", video("vp9", 480, 270, 15, { quality: "draft", keyframeSec: 5 }), undefined, ["preview"]),
];

/** A built-in preset by id. */
export const presetById = (id: string): Preset | undefined => PRESETS.find((p) => p.id === id);

/** The same preset with other codecs: bitrate rescaled by codec efficiency, codec string and container re-derived. */
export function withCodecs(p: Preset, videoCodec?: VideoCodec | undefined, audioCodec?: AudioCodec | undefined): Preset {
  let v = p.video;
  if (v && videoCodec && videoCodec !== v.codec) {
    const bitrate = Math.round(v.bitrate * CODEC_EFFICIENCY[videoCodec] / CODEC_EFFICIENCY[v.codec] / 1000) * 1000;
    const nv: VideoSettings = { ...v, codec: videoCodec, bitrate };
    v = { ...nv, codecString: codecStringOf(nv) };
  }
  let a = p.audio;
  if (a && audioCodec && audioCodec !== a.codec) a = { ...a, codec: audioCodec, bitrate: audioCodec === "opus" ? Math.round(a.bitrate * 0.67 / 1000) * 1000 : a.bitrate };
  return { ...p, video: v, audio: a, container: containerFor(v?.codec, a?.codec) };
}

/** A preset changed to a size budget: the video bitrate from `smartBitrate`. */
export function fitToSize(p: Preset, durationSec: number, targetSizeMB: number, motion?: Motion | undefined): { preset: Preset; plan: SmartBitrate } {
  if (!p.video) return { preset: p, plan: { video: 0, audio: p.audio?.bitrate ?? 0, overheadBytes: 0, sizeBytes: 0, clamped: null, fits: true } };
  const plan = smartBitrate({ ...p.video, durationSec, targetSizeMB, motion, audioBitrate: p.audio?.bitrate ?? 0, container: p.container });
  const nv: VideoSettings = { ...p.video, bitrate: plan.video };
  return { preset: { ...p, video: { ...nv, codecString: codecStringOf(nv) } }, plan };
}

// ---------------------------------------------------------------------------------------------------------------
// WebCodecs configs and support

export interface VideoConfig {
  codec: string;
  width: number;
  height: number;
  bitrate: number;
  framerate: number;
  bitrateMode?: "constant" | "variable" | "quantizer" | undefined;
  hardwareAcceleration?: "prefer-hardware" | "prefer-software" | "no-preference" | undefined;
  avc?: { format: "avc" } | undefined;
  latencyMode?: "quality" | "realtime" | undefined;
}

export interface AudioConfig {
  codec: string;
  sampleRate: number;
  numberOfChannels: number;
  bitrate: number;
  aac?: { format: "aac" } | undefined;
}

/** VideoEncoder config for a preset (H.264 in "avc" format so the muxer gets an avcC description). */
export function videoEncoderConfig(p: Preset, hardware?: VideoConfig["hardwareAcceleration"]): VideoConfig | null {
  const v = p.video;
  if (!v) return null;
  const c: VideoConfig = { codec: v.codecString ?? codecStringOf(v), width: v.width, height: v.height, bitrate: v.bitrate, framerate: v.fps, latencyMode: "quality" };
  if (v.bitrateMode) c.bitrateMode = v.bitrateMode;
  if (hardware) c.hardwareAcceleration = hardware;
  if (v.codec === "h264") c.avc = { format: "avc" };
  return c;
}

/** AudioEncoder config for a preset. */
export function audioEncoderConfig(p: Preset): AudioConfig | null {
  const a = p.audio;
  if (!a) return null;
  const c: AudioConfig = { codec: audioCodecString(a.codec), sampleRate: a.sampleRate, numberOfChannels: a.channels, bitrate: a.bitrate };
  if (a.codec === "aac") c.aac = { format: "aac" };
  return c;
}

export interface Support {
  supported: boolean;
  video?: boolean | undefined;
  audio?: boolean | undefined;
  reason?: string | undefined;
}

interface ConfigChecker { isConfigSupported(c: unknown): Promise<{ supported?: boolean | undefined }> }

/** Whether this browser can encode a preset (WebCodecs, feature-detected). In Node: `{ supported: false, reason }`. */
export async function supported(p: Preset, env: { VideoEncoder?: unknown; AudioEncoder?: unknown } = globalThis as never): Promise<Support> {
  const VE = env.VideoEncoder as ConfigChecker | undefined;
  const AE = env.AudioEncoder as ConfigChecker | undefined;
  const vc = videoEncoderConfig(p);
  const audioCfg = audioEncoderConfig(p);
  if (vc && typeof VE?.isConfigSupported !== "function") return { supported: false, reason: "VideoEncoder unavailable (WebCodecs)" };
  if (audioCfg && typeof AE?.isConfigSupported !== "function") return { supported: false, reason: "AudioEncoder unavailable (WebCodecs)" };
  try {
    const video = vc && VE ? !!(await VE.isConfigSupported(vc)).supported : undefined;
    const audioOk = audioCfg && AE ? !!(await AE.isConfigSupported(audioCfg)).supported : undefined;
    const ok = video !== false && audioOk !== false;
    const r: Support = { supported: ok, video, audio: audioOk };
    if (!ok) r.reason = video === false ? `video codec ${vc?.codec} not supported` : `audio codec ${audioCfg?.codec} not supported`;
    return r;
  } catch (e) {
    return { supported: false, reason: e instanceof Error ? e.message : String(e) };
  }
}
