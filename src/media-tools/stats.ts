// mediaStats (march/media-tools/stats): live numbers of a playing <video> / <audio>, as signals. Resolution (the file's
// and the size drawn), codec and container (from the source's type), an estimated bitrate, frames per second, dropped
// and total frames, seconds buffered ahead and the buffered ranges, rate, network and ready state, stalls, audio
// latency (when the element plays through Web Audio), volume; and the last 120 samples of buffer, bitrate, fps, dropped
// frames and latency for graphs. Sampling runs on the motion engine's one clock (a monitor: it keeps going while motion
// is paused, it sleeps with the tab); the stats stop with their owner or `dispose()`.
//
//   const s = mediaStats(video, { interval: 250 })
//   s.resolution()  s.codec()  s.fps()  s.bufferAhead()  s.history.buffer()  s.snapshot()
//
// A MediaPlayer (anything with `element()`) is followed: the stats move to its new element when it changes.
import { signal, computed, effect, untrack, getOwner, onCleanup, type Accessor } from "../core/reactive.ts";
import { onFrame } from "../motion/engine/clock.ts";

/** What the stats read: an element, a player with `element()` (MediaPlayer), or an object holding one. */
export type MediaSource = HTMLMediaElement | { element(): HTMLMediaElement | null | undefined } | { el?: HTMLMediaElement | null | undefined; media?: HTMLMediaElement | null | undefined } | null | undefined;

/** HTMLMediaElement.networkState as a name. */
export type NetworkStateName = "empty" | "idle" | "loading" | "no-source";
/** HTMLMediaElement.readyState as a name. */
export type ReadyStateName = "nothing" | "metadata" | "current-data" | "future-data" | "enough-data";
/** Where the bitrate estimate comes from: the size you gave, the network's Resource Timing entry, or none. */
export type BitrateSource = "size" | "timing" | null;

export interface MediaStatsOptions {
  /** ms between samples (default 250). */
  interval?: number | undefined;
  /** Samples kept for the graphs (default 120). */
  history?: number | undefined;
  /** The media's MIME type when the element does not say it (`recorder.mimeType`, a File's `type`). */
  type?: string | (() => string | null | undefined) | undefined;
  /** The file's size in bytes (a Blob's `size`): with the duration it gives the bitrate. */
  bytes?: number | (() => number | null | undefined) | undefined;
  /** The AudioContext the element plays through (`createMediaElementSource`): its latency is the audio latency. */
  audioContext?: BaseAudioContext | (() => BaseAudioContext | null | undefined) | null | undefined;
  /** Your own text for a MIME type: `(type) => ({ container, codec })` (default: the small built-in reader). */
  describe?: ((type: string) => { container: string; codec: string }) | undefined;
}

/** One sample, plain data (what `snapshot()` returns and Copy as JSON writes). */
export interface MediaStatsSnapshot {
  time: number;
  src: string;
  kind: "video" | "audio" | "none";
  width: number; height: number;
  renderedWidth: number; renderedHeight: number;
  type: string; container: string; codec: string;
  bitrate: number | null; bitrateSource: BitrateSource;
  fps: number | null;
  droppedFrames: number; totalFrames: number;
  currentTime: number; duration: number;
  bufferAhead: number; buffered: [number, number][];
  playbackRate: number; paused: boolean;
  networkState: NetworkStateName; readyState: ReadyStateName;
  stalls: number;
  audioLatency: number | null;
  volume: number; muted: boolean;
}

/** The graphs' series: the last `history` samples (null where there was no value). */
export interface MediaStatsHistory {
  buffer: Accessor<(number | null)[]>;
  bitrate: Accessor<(number | null)[]>;
  fps: Accessor<(number | null)[]>;
  /** Frames dropped during each sample interval. */
  dropped: Accessor<(number | null)[]>;
  /** Audio latency in ms. */
  latency: Accessor<(number | null)[]>;
}

export interface MediaStats {
  /** The element being read (null: none yet). */
  element: Accessor<HTMLMediaElement | null>;
  /** The latest sample. */
  now: Accessor<MediaStatsSnapshot>;
  /** "1280×720" (the file's size), "" for audio or before metadata. */
  resolution: Accessor<string>;
  /** "640×360": the size it is drawn at. */
  rendered: Accessor<string>;
  width: Accessor<number>; height: Accessor<number>;
  type: Accessor<string>; container: Accessor<string>; codec: Accessor<string>;
  /** Bits per second, an estimate (`bitrateSource` says from what); null when unknown. */
  bitrate: Accessor<number | null>; bitrateSource: Accessor<BitrateSource>;
  fps: Accessor<number | null>;
  droppedFrames: Accessor<number>; totalFrames: Accessor<number>;
  currentTime: Accessor<number>; duration: Accessor<number>;
  bufferAhead: Accessor<number>; buffered: Accessor<[number, number][]>;
  playbackRate: Accessor<number>; paused: Accessor<boolean>;
  networkState: Accessor<NetworkStateName>; readyState: Accessor<ReadyStateName>;
  /** "waiting" + "stalled" events since the element was attached. */
  stalls: Accessor<number>;
  /** Seconds (baseLatency + outputLatency of the AudioContext); null: not routed through Web Audio ("n/a"). */
  audioLatency: Accessor<number | null>;
  volume: Accessor<number>; muted: Accessor<boolean>;
  history: MediaStatsHistory;
  /** The latest sample as plain data. */
  snapshot(): MediaStatsSnapshot;
  /** Take a sample now. */
  sample(): void;
  /** Stop sampling and let go of the element. */
  dispose(): void;
}

const NETWORK: NetworkStateName[] = ["empty", "idle", "loading", "no-source"];
const READY: ReadyStateName[] = ["nothing", "metadata", "current-data", "future-data", "enough-data"];
const CONTAINERS: Record<string, string> = {
  webm: "WebM", mp4: "MP4", m4v: "MP4", m4a: "MP4", ogg: "Ogg", ogv: "Ogg", oga: "Ogg", opus: "Ogg", quicktime: "QuickTime", mov: "QuickTime",
  "x-matroska": "Matroska", mkv: "Matroska", mpeg: "MPEG", mp3: "MP3", mp2t: "MPEG-TS", ts: "MPEG-TS", "x-mpegurl": "HLS", "vnd.apple.mpegurl": "HLS",
  m3u8: "HLS", "dash+xml": "DASH", mpd: "DASH", wav: "WAV", wave: "WAV", "x-wav": "WAV", flac: "FLAC", "x-flac": "FLAC", aac: "AAC", "3gpp": "3GP",
};
// codec strings (RFC 6381 style) → their common names; the first matching prefix wins
const CODECS: [RegExp, string][] = [
  [/^(avc1|avc3)/i, "H.264"], [/^(hvc1|hev1)/i, "H.265"], [/^(vp09|vp9)/i, "VP9"], [/^vp8/i, "VP8"], [/^av01/i, "AV1"], [/^theora/i, "Theora"],
  [/^opus/i, "Opus"], [/^vorbis/i, "Vorbis"], [/^mp4a\.40\.(5|29)/i, "HE-AAC"], [/^mp4a\.40/i, "AAC-LC"], [/^mp4a\.(6b|69)/i, "MP3"], [/^mp4a/i, "AAC"],
  [/^flac/i, "FLAC"], [/^mp3/i, "MP3"], [/^(ac-3|ac3)/i, "AC-3"], [/^(ec-3|ec3)/i, "E-AC-3"], [/^pcm/i, "PCM"], [/^1$/, "PCM"],
];

/**
 * The container and codec names of a MIME type or a file name: `describeType('video/webm; codecs="vp9, opus"')` →
 * `{ container: "WebM", codec: "VP9 · Opus" }`. Unknown codec strings are kept as written.
 */
export function describeType(type: string): { container: string; codec: string } {
  const [head = "", ...params] = type.split(";");
  const mime = /^\s*[a-z]+\/([\w.+-]+)\s*$/i.exec(head);
  const sub = (mime ? mime[1]! : /\.([a-z0-9]+)(?:[?#].*)?$/i.exec(head.trim())?.[1] ?? "").toLowerCase();
  const container = CONTAINERS[sub] ?? (sub ? sub.toUpperCase() : "");
  const raw = params.map((p) => /^\s*codecs\s*=\s*"?([^"]*)"?/i.exec(p)?.[1]).find((x) => x != null) ?? "";
  const names = raw.split(",").map((c) => c.trim()).filter(Boolean).map((c) => CODECS.find(([re]) => re.test(c))?.[1] ?? c);
  return { container, codec: [...new Set(names)].join(" · ") };
}

const read = <T>(v: T | (() => T) | undefined): T | undefined => (typeof v === "function" ? (v as () => T)() : v);
/** A `<video>` or `<audio>` element (by its tag: works across frames and in a test DOM). */
export const isMediaElement = (x: unknown): x is HTMLMediaElement => !!x && typeof x === "object" && /^(VIDEO|AUDIO)$/i.test((x as { tagName?: string }).tagName ?? "");
const isMedia = isMediaElement;
/** The element of a source: the element itself, a player's `element()`, or `{ el }` / `{ media }`. */
export function mediaElementOf(src: MediaSource): HTMLMediaElement | null {
  if (!src) return null;
  if (isMedia(src)) return src;
  const o = src as { element?: unknown; el?: unknown; media?: unknown };
  const e = typeof o.element === "function" ? (o.element as () => unknown)() : o.el ?? o.media;
  return isMedia(e) ? e : null;
}

const EMPTY: MediaStatsSnapshot = {
  time: 0, src: "", kind: "none", width: 0, height: 0, renderedWidth: 0, renderedHeight: 0, type: "", container: "", codec: "",
  bitrate: null, bitrateSource: null, fps: null, droppedFrames: 0, totalFrames: 0, currentTime: 0, duration: 0, bufferAhead: 0, buffered: [],
  playbackRate: 1, paused: true, networkState: "empty", readyState: "nothing", stalls: 0, audioLatency: null, volume: 1, muted: false,
};
const perf = (): number => globalThis.performance?.now?.() ?? Date.now();

// the type the element says: the <source> it plays, else its own `type` attribute
function typeOf(el: HTMLMediaElement): string {
  const cur = el.currentSrc;
  for (const s of Array.from(el.querySelectorAll("source"))) if (s.type && (!cur || s.src === cur)) return s.type;
  return el.getAttribute("type") ?? "";
}
// bytes of the media file from the network's Resource Timing entry (http URLs only)
function timedBytes(url: string): number {
  if (!/^https?:/i.test(url) || typeof performance?.getEntriesByName !== "function") return 0;
  const list = performance.getEntriesByName(url) as PerformanceResourceTiming[];
  return list.reduce((n, e) => n + (e.encodedBodySize || e.transferSize || 0), 0);
}

/** `const s = mediaStats(video)`: live signals of a media element or player (see the file's head). */
export function mediaStats(source: MediaSource | (() => MediaSource), opts: MediaStatsOptions = {}): MediaStats {
  const interval = Math.max(16, opts.interval ?? 250), keep = Math.max(2, opts.history ?? 120);
  const el = signal<HTMLMediaElement | null>(null);
  const now = signal<MediaStatsSnapshot>(EMPTY);
  const blank = (): (number | null)[] => new Array(keep).fill(null);
  const series = { buffer: signal(blank()), bitrate: signal(blank()), fps: signal(blank()), dropped: signal(blank()), latency: signal(blank()) };
  const push = (s: typeof series.buffer, v: number | null): void => { const a = s.peek().slice(1); a.push(v); s.set(a); };

  let stalls = 0, frames = { n: 0, at: 0, from: 0 }, lastDropped = -1, detach: (() => void)[] = [], rvfc = 0, presented = -1;
  const attach = (m: HTMLMediaElement | null): void => {
    for (const f of detach) f();
    detach = []; stalls = 0; frames = { n: 0, at: 0, from: 0 }; lastDropped = -1; presented = -1;
    if (!m) return;
    // (plain listeners: they belong to the attachment, not to the effect that attached them)
    const stalled = (): void => { stalls++; };
    for (const ev of ["waiting", "stalled"]) { m.addEventListener(ev, stalled); detach.push(() => m.removeEventListener(ev, stalled)); }
    // frames shown: the element's own frame callback (where there is one) counts the frames it presented
    const v = m as HTMLVideoElement & { requestVideoFrameCallback?: (cb: (t: number, meta: { presentedFrames: number }) => void) => number; cancelVideoFrameCallback?: (id: number) => void };
    if (typeof v.requestVideoFrameCallback === "function") {
      const next = (_t: number, meta: { presentedFrames: number }): void => { presented = meta.presentedFrames; rvfc = v.requestVideoFrameCallback!(next); };
      rvfc = v.requestVideoFrameCallback(next);
      detach.push(() => v.cancelVideoFrameCallback?.(rvfc));
    }
  };

  const sample = (): void => {
    const m = el.peek();
    if (!m) { if (now.peek() !== EMPTY) now.set(EMPTY); return; }
    const t = perf();
    const video = /^video$/i.test(m.tagName);
    const type = read(opts.type) || typeOf(m) || m.currentSrc;
    const d = type ? (opts.describe ?? describeType)(type) : { container: "", codec: "" };
    const duration = Number.isFinite(m.duration) ? m.duration : 0;
    const buffered: [number, number][] = [];
    for (let i = 0; i < (m.buffered?.length ?? 0); i++) buffered.push([m.buffered.start(i), m.buffered.end(i)]);
    const at = m.currentTime, range = buffered.find(([a, b]) => at >= a - 0.05 && at <= b);
    // bitrate: bytes over the duration (an average for the whole file, so an estimate)
    const given = read(opts.bytes) ?? 0, timed = given ? 0 : timedBytes(m.currentSrc);
    const bytes = given || timed;
    const bitrate = bytes && duration ? (bytes * 8) / duration : null;
    // frames: the playback quality counts; fps from the frames shown since the last sample
    const q = video ? (m as HTMLVideoElement).getVideoPlaybackQuality?.() : undefined;
    const total = q?.totalVideoFrames ?? 0, dropped = q?.droppedVideoFrames ?? 0;
    const shown = presented >= 0 ? presented : total - dropped;
    const from = presented >= 0 ? 1 : 0; // the counter used: a change of counter starts the count again
    let fps: number | null = null;
    if (video && frames.at && t > frames.at && frames.from === from) fps = Math.max(0, ((shown - frames.n) * 1000) / (t - frames.at));
    if (video) frames = { n: shown, at: t, from };
    const droppedNow = lastDropped < 0 ? 0 : Math.max(0, dropped - lastDropped);
    lastDropped = dropped;
    const ctx = read(opts.audioContext) as (BaseAudioContext & { baseLatency?: number; outputLatency?: number }) | null | undefined;
    const latency = ctx ? (ctx.baseLatency ?? 0) + (ctx.outputLatency ?? 0) : null;
    const snap: MediaStatsSnapshot = {
      time: Date.now(), src: m.currentSrc || (m.srcObject ? "stream" : ""), kind: video ? "video" : "audio",
      width: video ? (m as HTMLVideoElement).videoWidth : 0, height: video ? (m as HTMLVideoElement).videoHeight : 0,
      renderedWidth: video ? m.clientWidth : 0, renderedHeight: video ? m.clientHeight : 0,
      type, container: m.srcObject && !type ? "MediaStream" : d.container, codec: d.codec,
      bitrate, bitrateSource: bitrate == null ? null : given ? "size" : "timing",
      fps: fps == null ? null : Math.round(fps * 10) / 10, droppedFrames: dropped, totalFrames: total,
      currentTime: at, duration, bufferAhead: range ? Math.max(0, range[1] - at) : 0, buffered,
      playbackRate: m.playbackRate, paused: m.paused,
      networkState: NETWORK[m.networkState] ?? "empty", readyState: READY[m.readyState] ?? "nothing",
      stalls, audioLatency: latency, volume: m.volume, muted: m.muted,
    };
    now.set(snap);
    push(series.buffer, snap.bufferAhead);
    push(series.bitrate, bitrate);
    push(series.fps, snap.fps);
    push(series.dropped, video ? droppedNow : null);
    push(series.latency, latency == null ? null : latency * 1000);
  };

  // follow the source: a player's element may come later or change (a new item, a remount)
  // (a player's `element()` is reactive; its "item" / "loadedmetadata" events ask again for one that is not)
  const owner = getOwner();
  const asked = signal(0);
  const src0 = typeof source === "function" ? null : (source as { on?: unknown } | null | undefined);
  const offs: (() => void)[] = [];
  if (src0 && !isMedia(src0) && typeof src0.on === "function") {
    for (const ev of ["item", "loadedmetadata"]) {
      const off = (src0.on as (e: string, fn: () => void) => unknown)(ev, () => asked.set(asked.peek() + 1));
      if (typeof off === "function") offs.push(off as () => void);
    }
  }
  const stopFollow = effect(() => {
    asked();
    const m = mediaElementOf(typeof source === "function" ? (source as () => MediaSource)() : source);
    untrack(() => { if (m !== el.peek()) { el.set(m); attach(m); sample(); } });
  });
  // sampling: the engine's clock in the read phase (sizes are read there), every `interval` ms of real time
  let acc = 0;
  const stopClock = onFrame((_t, dt) => { acc += dt; if (acc >= interval) { acc = 0; sample(); } }, { essential: true, phase: "read" });
  let live = true;
  const dispose = (): void => { if (!live) return; live = false; stopClock(); stopFollow(); for (const f of offs) f(); attach(null); };
  if (owner) onCleanup(dispose);

  const field = <K extends keyof MediaStatsSnapshot>(k: K): Accessor<MediaStatsSnapshot[K]> => computed(() => now()[k]);
  const size = (w: "width" | "renderedWidth", hh: "height" | "renderedHeight"): Accessor<string> => computed(() => { const s = now(); return s[w] && s[hh] ? `${s[w]}×${s[hh]}` : ""; });
  return {
    element: el, now, resolution: size("width", "height"), rendered: size("renderedWidth", "renderedHeight"),
    width: field("width"), height: field("height"), type: field("type"), container: field("container"), codec: field("codec"),
    bitrate: field("bitrate"), bitrateSource: field("bitrateSource"), fps: field("fps"), droppedFrames: field("droppedFrames"), totalFrames: field("totalFrames"),
    currentTime: field("currentTime"), duration: field("duration"), bufferAhead: field("bufferAhead"), buffered: field("buffered"),
    playbackRate: field("playbackRate"), paused: field("paused"), networkState: field("networkState"), readyState: field("readyState"),
    stalls: field("stalls"), audioLatency: field("audioLatency"), volume: field("volume"), muted: field("muted"),
    history: series,
    snapshot: () => ({ ...now.peek(), buffered: now.peek().buffered.map((r) => [r[0], r[1]] as [number, number]) }),
    sample, dispose,
  };
}
