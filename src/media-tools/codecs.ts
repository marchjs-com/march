// march/media-tools/codecs: what this device can play, decode, encode and record, and the best codec for a job.
//   const report = await codecSupport()                     cached; { refresh: true } probes again
//   const pick = await pickCodec({ kind: "video", use: "encode", width: 1280, height: 720, bitrate: 2e6 })
//   pick?.config → VideoEncoder.configure(pick.config)     null: nothing on the chain works here
//   describeCodec("avc1.640028") → "H.264 High 4.0"
// Every probe is feature-detected (WebCodecs isConfigSupported, MediaRecorder.isTypeSupported, canPlayType,
// MediaCapabilities.decodingInfo): a missing API reads as "no", never throws. Tests pass an `env` of fakes.

/** Video or audio. */
export type CodecKind = "video" | "audio";
/** What a codec is wanted for. */
export type CodecUse = "encode" | "record" | "play" | "decode";
/** File container a codec is written in. */
export type CodecContainer = "webm" | "mp4" | "ogg" | "mp3" | "flac";

/** One codec the probe knows. */
export interface CodecInfo {
  /** Stable id: "h264-high", "vp9", "opus"… */
  id: string;
  /** Family shared by the profiles of one codec: "h264", "hevc", "vp8", "vp9", "av1", "opus", "aac", "mp3", "flac". */
  family: string;
  kind: CodecKind;
  /** WebCodecs codec string ("avc1.640028"). */
  codec: string;
  /** Container its files usually come in. */
  container: CodecContainer;
  /** MIME type with codecs, for canPlayType / MediaCapabilities. */
  mime: string;
  /** MediaRecorder MIME types to try, best first. */
  recordMimes: string[];
}

/** One answer of the probe. */
export interface CodecCheck {
  /** Works on this device. */
  ok: boolean;
  /** Done by hardware (encode / decode: "prefer-hardware" accepted; play: MediaCapabilities powerEfficient). */
  hardware?: boolean;
  /** Plays smoothly (MediaCapabilities). */
  smooth?: boolean;
  /** canPlayType said only "maybe". */
  maybe?: boolean;
  /** The MIME type that worked (record). */
  mime?: string;
}

/** A codec with its four answers. */
export interface CodecStatus extends CodecInfo {
  /** Human name, e.g. "H.264 High 4.0". */
  label: string;
  play: CodecCheck;
  decode: CodecCheck;
  encode: CodecCheck;
  record: CodecCheck;
}

/** What codecSupport() resolves with. */
export interface CodecReport {
  video: CodecStatus[];
  audio: CodecStatus[];
  /** video then audio. */
  all: CodecStatus[];
  /** Which APIs exist here. */
  apis: { webcodecs: boolean; mediaRecorder: boolean; mediaCapabilities: boolean; canPlayType: boolean };
  /** When it was probed (ms since epoch). */
  at: number;
}

interface ConfigSupport { supported?: boolean; config?: unknown }
interface Checker { isConfigSupported(config: unknown): Promise<ConfigSupport> }
interface DecodingInfo { supported: boolean; smooth: boolean; powerEfficient: boolean }

/** The browser APIs the probe uses; every member is optional (missing = not supported). Pass fakes in tests. */
export interface CodecEnv {
  VideoDecoder?: Checker | undefined;
  VideoEncoder?: Checker | undefined;
  AudioDecoder?: Checker | undefined;
  AudioEncoder?: Checker | undefined;
  MediaRecorder?: { isTypeSupported(mime: string): boolean } | undefined;
  mediaCapabilities?: { decodingInfo(config: unknown): Promise<DecodingInfo> } | undefined;
  canPlayType?: ((mime: string) => string) | undefined;
}

/** The codecs probed, video first. Containers: what our own muxer (webm.ts) or the browser writes them in. */
export const CODECS: readonly CodecInfo[] = [
  { id: "h264-baseline", family: "h264", kind: "video", codec: "avc1.42E01E", container: "mp4", mime: 'video/mp4; codecs="avc1.42E01E"', recordMimes: ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/webm;codecs=h264"] },
  { id: "h264-main", family: "h264", kind: "video", codec: "avc1.4D401F", container: "mp4", mime: 'video/mp4; codecs="avc1.4D401F"', recordMimes: ["video/mp4;codecs=avc1.4D401F", "video/mp4;codecs=avc1"] },
  { id: "h264-high", family: "h264", kind: "video", codec: "avc1.640028", container: "mp4", mime: 'video/mp4; codecs="avc1.640028"', recordMimes: ["video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1"] },
  { id: "hevc", family: "hevc", kind: "video", codec: "hvc1.1.6.L93.B0", container: "mp4", mime: 'video/mp4; codecs="hvc1.1.6.L93.B0"', recordMimes: ["video/mp4;codecs=hvc1.1.6.L93.B0", "video/mp4;codecs=hvc1"] },
  { id: "vp8", family: "vp8", kind: "video", codec: "vp8", container: "webm", mime: 'video/webm; codecs="vp8"', recordMimes: ["video/webm;codecs=vp8"] },
  { id: "vp9", family: "vp9", kind: "video", codec: "vp09.00.10.08", container: "webm", mime: 'video/webm; codecs="vp09.00.10.08"', recordMimes: ["video/webm;codecs=vp9", "video/webm;codecs=vp09.00.10.08"] },
  { id: "av1", family: "av1", kind: "video", codec: "av01.0.04M.08", container: "webm", mime: 'video/webm; codecs="av01.0.04M.08"', recordMimes: ["video/webm;codecs=av01.0.04M.08", "video/webm;codecs=av1", "video/mp4;codecs=av01.0.04M.08"] },
  { id: "opus", family: "opus", kind: "audio", codec: "opus", container: "webm", mime: 'audio/webm; codecs="opus"', recordMimes: ["audio/webm;codecs=opus", "audio/ogg;codecs=opus"] },
  { id: "aac", family: "aac", kind: "audio", codec: "mp4a.40.2", container: "mp4", mime: 'audio/mp4; codecs="mp4a.40.2"', recordMimes: ["audio/mp4;codecs=mp4a.40.2", "audio/mp4"] },
  { id: "mp3", family: "mp3", kind: "audio", codec: "mp3", container: "mp3", mime: "audio/mpeg", recordMimes: ["audio/mpeg"] },
  { id: "flac", family: "flac", kind: "audio", codec: "flac", container: "flac", mime: "audio/flac", recordMimes: ["audio/flac", "audio/webm;codecs=flac"] },
];

/** Default fallback chains, best first: smallest files for video (AV1 → VP9 → H.264 → VP8); Opus first for audio. */
export const CODEC_CHAINS: Record<CodecKind, readonly string[]> = {
  video: ["av1", "vp9", "h264-high", "h264-main", "h264-baseline", "hevc", "vp8"],
  audio: ["opus", "aac", "mp3", "flac"],
};

const PROBE_VIDEO = { width: 1280, height: 720, bitrate: 2_000_000, framerate: 30 };
const PROBE_AUDIO = { sampleRate: 48000, numberOfChannels: 2, bitrate: 128_000 };

/** The browser's APIs (each looked up, never assumed). */
export function browserCodecEnv(): CodecEnv {
  const g = globalThis as Record<string, unknown>;
  const nav = g["navigator"] as { mediaCapabilities?: CodecEnv["mediaCapabilities"] } | undefined;
  const doc = g["document"] as Document | undefined;
  let probe: HTMLMediaElement | null = null;
  const canPlayType = doc?.createElement ? (mime: string): string => {
    probe ??= doc.createElement(mime.startsWith("audio/") ? "audio" : "video");
    try { return typeof probe.canPlayType === "function" ? probe.canPlayType(mime) : ""; } catch { return ""; }
  } : undefined;
  return {
    VideoDecoder: g["VideoDecoder"] as Checker | undefined, VideoEncoder: g["VideoEncoder"] as Checker | undefined,
    AudioDecoder: g["AudioDecoder"] as Checker | undefined, AudioEncoder: g["AudioEncoder"] as Checker | undefined,
    MediaRecorder: g["MediaRecorder"] as CodecEnv["MediaRecorder"], mediaCapabilities: nav?.mediaCapabilities, canPlayType,
  };
}

const no = (): CodecCheck => ({ ok: false });
const supported = async (c: Checker | undefined, config: unknown): Promise<boolean> => {
  if (!c || typeof c.isConfigSupported !== "function") return false;
  try { return !!(await c.isConfigSupported(config))?.supported; } catch { return false; }
};

/** Encoder / decoder config of a codec for a size and rate (what pickCodec returns and the probe asks about). */
export function codecConfig(info: CodecInfo, use: "encode" | "decode", o: { width?: number | undefined; height?: number | undefined; bitrate?: number | undefined; framerate?: number | undefined; sampleRate?: number | undefined; numberOfChannels?: number | undefined } = {}): Record<string, unknown> {
  if (info.kind === "video") {
    if (use === "decode") return { codec: info.codec, codedWidth: o.width ?? PROBE_VIDEO.width, codedHeight: o.height ?? PROBE_VIDEO.height };
    const cfg: Record<string, unknown> = { codec: info.codec, width: o.width ?? PROBE_VIDEO.width, height: o.height ?? PROBE_VIDEO.height, bitrate: o.bitrate ?? PROBE_VIDEO.bitrate, framerate: o.framerate ?? PROBE_VIDEO.framerate };
    if (info.family === "h264") cfg["avc"] = { format: "avc" };
    return cfg;
  }
  const cfg: Record<string, unknown> = { codec: info.codec, sampleRate: o.sampleRate ?? PROBE_AUDIO.sampleRate, numberOfChannels: o.numberOfChannels ?? PROBE_AUDIO.numberOfChannels };
  if (use === "encode") cfg["bitrate"] = o.bitrate ?? PROBE_AUDIO.bitrate;
  return cfg;
}

// WebCodecs: hardware first ("prefer-hardware"), then any; the first that is supported wins
async function coder(c: Checker | undefined, base: Record<string, unknown>, video: boolean): Promise<CodecCheck & { config?: Record<string, unknown> }> {
  if (!c) return no();
  if (video) {
    const hw = { ...base, hardwareAcceleration: "prefer-hardware" };
    if (await supported(c, hw)) return { ok: true, hardware: true, config: hw };
  }
  return (await supported(c, base)) ? { ok: true, hardware: false, config: base } : no();
}

async function playCheck(env: CodecEnv, info: CodecInfo, o: { width?: number | undefined; height?: number | undefined; bitrate?: number | undefined; framerate?: number | undefined } = {}): Promise<CodecCheck> {
  let answer = "";
  try { answer = env.canPlayType?.(info.mime) ?? ""; } catch { answer = ""; }
  const out: CodecCheck = { ok: answer !== "" };
  if (answer === "maybe") out.maybe = true;
  const mc = env.mediaCapabilities;
  if (mc && typeof mc.decodingInfo === "function") {
    const media = info.kind === "video"
      ? { video: { contentType: info.mime, width: o.width ?? 1920, height: o.height ?? 1080, bitrate: o.bitrate ?? 4_000_000, framerate: o.framerate ?? 30 } }
      : { audio: { contentType: info.mime, channels: "2", bitrate: o.bitrate ?? 128_000, samplerate: 48000 } };
    try {
      const r = await mc.decodingInfo({ type: "file", ...media });
      if (r) { if (r.supported) out.ok = true; out.smooth = !!r.smooth; out.hardware = !!r.powerEfficient; }
    } catch { /* not answerable: keep canPlayType's answer */ }
  }
  return out;
}

function recordCheck(env: CodecEnv, info: CodecInfo): CodecCheck {
  const mr = env.MediaRecorder;
  if (!mr || typeof mr.isTypeSupported !== "function") return no();
  for (const mime of info.recordMimes) { try { if (mr.isTypeSupported(mime)) return { ok: true, mime }; } catch { /* next */ } }
  return no();
}

async function probe(info: CodecInfo, env: CodecEnv): Promise<CodecStatus> {
  const video = info.kind === "video";
  const [play, decode, encode] = await Promise.all([
    playCheck(env, info),
    coder(video ? env.VideoDecoder : env.AudioDecoder, codecConfig(info, "decode"), video),
    coder(video ? env.VideoEncoder : env.AudioEncoder, codecConfig(info, "encode"), video),
  ]);
  delete decode.config; delete encode.config;
  return { ...info, label: describeCodec(info.codec), play, decode, encode, record: recordCheck(env, info) };
}

let cached: Promise<CodecReport> | null = null;

/** Options of codecSupport(). */
export interface CodecSupportOptions {
  /** Probe again instead of returning the cached report. */
  refresh?: boolean | undefined;
  /** The APIs to ask (default: the browser's). A given env is never cached. */
  env?: CodecEnv | undefined;
  /** Only these codec ids (default: all of CODECS). */
  only?: readonly string[] | undefined;
}

/** Everything this device can do with each codec of CODECS. Cached after the first call (`{ refresh: true }` probes again). */
export function codecSupport(opts: CodecSupportOptions = {}): Promise<CodecReport> {
  if (!opts.env && !opts.only && cached && !opts.refresh) return cached;
  const env = opts.env ?? browserCodecEnv();
  const list = opts.only ? CODECS.filter((c) => opts.only!.includes(c.id)) : CODECS;
  const run = Promise.all(list.map((c) => probe(c, env))).then((all): CodecReport => ({
    video: all.filter((c) => c.kind === "video"), audio: all.filter((c) => c.kind === "audio"), all,
    apis: {
      webcodecs: !!(env.VideoEncoder || env.VideoDecoder || env.AudioEncoder || env.AudioDecoder),
      mediaRecorder: !!env.MediaRecorder, mediaCapabilities: !!env.mediaCapabilities, canPlayType: !!env.canPlayType,
    },
    at: Date.now(),
  }));
  if (!opts.env && !opts.only) { cached = run; run.catch(() => { if (cached === run) cached = null; }); }
  return run;
}

/** Options of pickCodec(). */
export interface PickCodecOptions {
  kind: CodecKind;
  /** encode (WebCodecs), record (MediaRecorder), play / decode (playback). */
  use: CodecUse;
  /** Tried first, in order: ids ("h264-high"), families ("h264", "vp9") or codec strings. The default chain follows. */
  prefer?: readonly string[] | undefined;
  /** Only codecs written in this container (compress uses "webm": the muxer it ships). */
  container?: CodecContainer | undefined;
  /** Only the codecs of `prefer` (no fallback to the default chain). */
  strict?: boolean | undefined;
  width?: number | undefined;
  height?: number | undefined;
  /** Bits per second. */
  bitrate?: number | undefined;
  framerate?: number | undefined;
  /** Audio sample rate (default 48000). */
  sampleRate?: number | undefined;
  /** Audio channels (default 2). */
  numberOfChannels?: number | undefined;
  /** Ask for each codec's hardware config first (default true). The chain order still wins: a hardware codec later on it does not beat an earlier software one. */
  hardware?: boolean | undefined;
  env?: CodecEnv | undefined;
}

/** What pickCodec() resolves with. */
export interface PickedCodec {
  id: string;
  /** WebCodecs codec string. */
  codec: string;
  /** MIME type: the MediaRecorder type for "record", the codec's MIME otherwise. */
  mime: string;
  container: CodecContainer;
  /** Done by hardware. */
  hardware: boolean;
  /** Ready to use: VideoEncoder / AudioEncoder config (encode), MediaRecorder options (record), decoder config (play / decode). */
  config: Record<string, unknown>;
  label: string;
}

const match = (c: CodecInfo, p: string): boolean => {
  const q = p.toLowerCase();
  return c.id === q || c.family === q || c.codec.toLowerCase() === q || (q.length > 3 && c.codec.toLowerCase().startsWith(q));
};

/** The order a pick walks: `prefer` first, then the default chain (only codecs of `kind` and `container`). */
export function codecChain(o: Pick<PickCodecOptions, "kind" | "prefer" | "container" | "strict">): CodecInfo[] {
  // in chain order, so a family ("h264") tries its best profile first
  const chain = CODEC_CHAINS[o.kind], rank = (c: CodecInfo): number => { const i = chain.indexOf(c.id); return i < 0 ? chain.length : i; };
  const pool = CODECS.filter((c) => c.kind === o.kind && (!o.container || c.container === o.container)).sort((a, b) => rank(a) - rank(b));
  const out: CodecInfo[] = [];
  const add = (c: CodecInfo | undefined): void => { if (c && !out.includes(c)) out.push(c); };
  for (const p of o.prefer ?? []) for (const c of pool) if (match(c, p)) add(c);
  if (!o.strict) for (const id of CODEC_CHAINS[o.kind]) add(pool.find((c) => c.id === id));
  return out;
}

/**
 * The best working codec for a job, walking `prefer` then the default chain (AV1 → VP9 → H.264 → VP8 for video, Opus →
 * AAC → MP3 → FLAC for audio). Each candidate is checked for the exact size / bitrate given. null: none works here.
 */
export async function pickCodec(o: PickCodecOptions): Promise<PickedCodec | null> {
  const env = o.env ?? browserCodecEnv();
  const video = o.kind === "video";
  const dims = { width: o.width, height: o.height, bitrate: o.bitrate, framerate: o.framerate, sampleRate: o.sampleRate, numberOfChannels: o.numberOfChannels };
  for (const info of codecChain(o)) {
    const base = { id: info.id, codec: info.codec, container: info.container, label: describeCodec(info.codec) };
    if (o.use === "encode") {
      const r = await coder(video ? env.VideoEncoder : env.AudioEncoder, codecConfig(info, "encode", dims), video && o.hardware !== false);
      if (r.ok && r.config) return { ...base, mime: info.mime, hardware: !!r.hardware, config: r.config };
    } else if (o.use === "record") {
      const r = recordCheck(env, info);
      if (r.ok && r.mime) {
        const config: Record<string, unknown> = { mimeType: r.mime };
        if (o.bitrate) config[video ? "videoBitsPerSecond" : "audioBitsPerSecond"] = o.bitrate;
        return { ...base, mime: r.mime, container: r.mime.includes("webm") ? "webm" : r.mime.includes("ogg") ? "ogg" : info.container, hardware: false, config };
      }
    } else {
      const play = await playCheck(env, info, dims);
      if (play.ok) {
        const dec = await coder(video ? env.VideoDecoder : env.AudioDecoder, codecConfig(info, "decode", dims), video);
        return { ...base, mime: info.mime, hardware: !!(play.hardware || dec.hardware), config: dec.config ?? codecConfig(info, "decode", dims) };
      }
    }
  }
  return null;
}

// ---- describeCodec: codec strings to human names

const AVC_PROFILES: Record<number, string> = { 66: "Baseline", 77: "Main", 88: "Extended", 100: "High", 110: "High 10", 122: "High 4:2:2", 244: "High 4:4:4" };
const HEVC_PROFILES: Record<string, string> = { "1": "Main", "2": "Main 10", "3": "Main Still Picture", "4": "Range Extensions" };
const AV1_PROFILES: Record<string, string> = { "0": "Main", "1": "High", "2": "Professional" };
const AAC: Record<string, string> = { "2": "AAC-LC", "5": "HE-AAC", "29": "HE-AAC v2", "23": "AAC-LD", "39": "AAC-ELD", "34": "MP3" };

/** The codec string inside a MIME type (`video/mp4; codecs="avc1.640028"` → "avc1.640028"), or the string itself. */
export function codecOf(s: string): string {
  const m = /codecs\s*=\s*"?([^",;]+)/i.exec(s);
  if (m) return m[1]!.trim();
  if (/^audio\/(mpeg|mp3)$/i.test(s.trim())) return "mp3";
  if (/^audio\/flac$/i.test(s.trim())) return "flac";
  return s.trim();
}

/** A human name for a codec string or MIME type: "avc1.640028" → "H.264 High 4.0", "vp09.00.10.08" → "VP9 Profile 0 8-bit". */
export function describeCodec(str: string): string {
  const s = codecOf(str);
  const lower = s.toLowerCase();
  const parts = s.split(".");
  if (/^(avc1|avc3)\./i.test(s) && /^[0-9a-f]{6}$/i.test(parts[1] ?? "")) {
    const hex = parts[1]!;
    const profile = parseInt(hex.slice(0, 2), 16), flags = parseInt(hex.slice(2, 4), 16), level = parseInt(hex.slice(4, 6), 16);
    let name = AVC_PROFILES[profile] ?? `Profile ${profile}`;
    if (profile === 66 && flags & 0x40) name = "Constrained Baseline";
    return `H.264 ${name} ${(level / 10).toFixed(1)}`;
  }
  if (/^(avc1|avc3|h264)$/i.test(s)) return "H.264";
  if (/^(hvc1|hev1)/i.test(s)) {
    const profile = (parts[1] ?? "").replace(/^[A-C]/i, "");
    const tierLevel = /^([LH])(\d+)$/i.exec(parts[3] ?? "");
    const name = HEVC_PROFILES[profile] ?? (profile ? `Profile ${profile}` : "");
    const level = tierLevel ? ` ${(Number(tierLevel[2]) / 30).toFixed(1)}${tierLevel[1]!.toUpperCase() === "H" ? " High tier" : ""}` : "";
    return `HEVC${name ? ` ${name}` : ""}${level}`;
  }
  if (/^vp0?9/i.test(s)) {
    if (parts.length >= 4) return `VP9 Profile ${Number(parts[1])} ${Number(parts[3])}-bit`;
    return "VP9";
  }
  if (/^vp0?8$/i.test(s)) return "VP8";
  if (/^av01/i.test(s)) {
    if (parts.length >= 4) {
      const lt = /^(\d+)([MH])$/i.exec(parts[2] ?? "");
      const idx = lt ? Number(lt[1]) : NaN;
      const level = Number.isFinite(idx) ? ` ${2 + (idx >> 2)}.${idx & 3}` : "";
      return `AV1 ${AV1_PROFILES[parts[1] ?? ""] ?? `Profile ${parts[1]}`}${level}${lt?.[2]?.toUpperCase() === "H" ? " High tier" : ""} ${Number(parts[3])}-bit`;
    }
    return "AV1";
  }
  if (/^mp4a\./i.test(s)) {
    if (/^mp4a\.(6b|69)$/i.test(s)) return "MP3";
    return AAC[parts[2] ?? ""] ?? "AAC";
  }
  if (lower === "aac") return "AAC";
  if (lower === "mp3") return "MP3";
  if (lower === "opus") return "Opus";
  if (lower === "flac") return "FLAC";
  if (lower === "vorbis") return "Vorbis";
  if (/^(ulaw|alaw|pcm)/i.test(s)) return s.toUpperCase().replace("-", " ");
  return s;
}

/** The report as plain text (one line per codec): what the copy button of CodecSupport puts on the clipboard. */
export function codecReportText(report: CodecReport, names: { play?: string; decode?: string; encode?: string; record?: string; yes?: string; no?: string; hardware?: string } = {}): string {
  const mark = (c: CodecCheck): string => (c.ok ? `${names.yes ?? "yes"}${c.hardware ? ` (${names.hardware ?? "hardware"})` : ""}` : names.no ?? "no");
  return report.all.map((c) => `${c.label} [${c.codec}] · ${names.play ?? "play"}: ${mark(c.play)} · ${names.decode ?? "decode"}: ${mark(c.decode)} · ${names.encode ?? "encode"}: ${mark(c.encode)} · ${names.record ?? "record"}: ${mark(c.record)}`).join("\n");
}
