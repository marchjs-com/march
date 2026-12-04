// march/media-out/record: the one MediaRecorder wrapper. A recorder over any MediaStream (camera, screen, a studio's
// mixed canvas + microphone, a canvas: recordCanvas() in ./encode.ts is this on canvas.captureStream()) and a replay
// buffer that can always save the last N seconds. march/capture/record re-exports it for the capture components.
//   const rec = recorder(stream); rec.start(); … const file = await rec.stop()   // Blob (webm or mp4, what the browser has)
//   rec.state() "inactive" | "recording" | "paused" · rec.elapsed() ms (reactive) · rec.pause() · rec.resume()
//   const replay = replayBuffer(stream, { seconds: 30 }); replay.start(); const clip = await replay.save()
// A replay buffer keeps overlapping recorders: a new one starts every `seconds / 2`, each lives `seconds × 1.5`, so one
// of them always holds at least the last `seconds`. save() stops that one and returns its file (30–45 s for 30) with
// `offset`: where the last `seconds` start inside it (players start there: `#t=offset`).
import { signal, onCleanup, getOwner, type Accessor } from "../core/reactive.ts";
// timers, not the motion clock: a recording keeps time while animations are paused ("Stop all", reduced motion)
const every = (fn: () => void, ms: number): (() => void) => { const id = setInterval(fn, ms); return () => clearInterval(id); };

/** Container / codec choices for video, best first; the first the browser can record wins. @tr Video için kapsayıcı / kodek seçenekleri, en iyisi önce; tarayıcının kaydedebildiği ilki seçilir. */
export const RECORD_TYPES = [
  "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm;codecs=av1,opus", "video/webm", "video/mp4;codecs=avc1,mp4a", "video/mp4",
] as const;
/** Choices for a stream with sound only. @tr Yalnız sesli bir akış için seçenekler. */
export const AUDIO_RECORD_TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"] as const;

type MR = typeof MediaRecorder;
const MRec = (): MR | undefined => (globalThis as unknown as { MediaRecorder?: MR }).MediaRecorder;
const can = (R: MR, t: string): boolean => { try { return R.isTypeSupported(t); } catch { return false; } };

/**
 * The best type this browser records, or null. Give the stream (sound only → audio types; no sound track → the video
 * types without their audio codec) or `withAudio` as a boolean; `prefer` is tried first.
 * @tr Bu tarayıcının kaydedebildiği en iyi tür ya da null. Akışı (yalnız ses → ses türleri; ses izi yoksa video türleri ses kodeği olmadan) ya da `withAudio`'yu boolean olarak ver; önce `prefer` denenir.
 */
export function recordType(stream: MediaStream | boolean | null = true, prefer?: string): string | null {
  const R = MRec(); if (!R) return null;
  if (prefer && can(R, prefer)) return prefer;
  const s = typeof stream === "object" ? stream : null;
  if (s && !s.getVideoTracks().length) return AUDIO_RECORD_TYPES.find((t) => can(R, t)) ?? null;
  const withAudio = s ? s.getAudioTracks().length > 0 : stream !== false;
  for (const t of RECORD_TYPES) { const tt = withAudio ? t : t.replace(/,(opus|mp4a)/, ""); if (can(R, tt)) return tt; }
  return null;
}

export interface RecorderOptions {
  /** A preferred mime type (falls back through RECORD_TYPES). @tr Tercih edilen mime türü (RECORD_TYPES içinde geri düşer). */
  mimeType?: string | undefined;
  /** Bits per second for video (default: the browser's). @tr Video için saniye başına bit (varsayılan: tarayıcınınki). */
  videoBitsPerSecond?: number | undefined;
  audioBitsPerSecond?: number | undefined;
  /** Deliver a chunk every n ms (default 1000). @tr Her n ms'de bir parça ver (varsayılan 1000). */
  timeslice?: number | undefined;
  /** Each chunk as it arrives (upload while recording). @tr Gelen her parça (kayıt sürerken yükleme). */
  onChunk?: ((chunk: Blob) => void) | undefined;
  /** Stop by itself after this many ms. @tr Bu kadar ms sonra kendiliğinden dur. */
  maxDuration?: number | undefined;
}

export type RecorderState = "inactive" | "recording" | "paused";

export interface Recorder {
  /** inactive, recording or paused (reactive). @tr inactive, recording ya da paused (reaktif). */
  readonly state: Accessor<RecorderState>;
  /** Recorded time in ms, pauses left out (reactive, updated 10 times a second while recording). @tr Kaydedilen süre (ms), duraklamalar hariç (reaktif, kayıt sürerken saniyede 10 kez güncellenir). */
  readonly elapsed: Accessor<number>;
  /** The mime type in use ("" when the browser cannot record). @tr Kullanılan mime türü (tarayıcı kaydedemiyorsa ""). */
  readonly mimeType: string;
  /** The browser's MediaRecorder while recording, else null (events, requestData). @tr Kayıt sürerken tarayıcının MediaRecorder'ı, yoksa null (olaylar, requestData). */
  readonly media: MediaRecorder | null;
  /** True when MediaRecorder exists and a type fits. @tr MediaRecorder varsa ve bir tür uyuyorsa true. */
  readonly supported: boolean;
  start(): void;
  pause(): void;
  resume(): void;
  /** Stop and get the file (null when nothing was recorded). @tr Durdur ve dosyayı al (hiçbir şey kaydedilmediyse null). */
  stop(): Promise<Blob | null>;
  /** Stop and throw the recording away. @tr Durdur ve kaydı at. */
  cancel(): void;
}

/** A recorder for `stream` (see the top of this file). @tr `stream` için bir kaydedici (dosyanın başına bak). */
export function recorder(stream: MediaStream, opts: RecorderOptions = {}): Recorder {
  const R = MRec(), type = recordType(stream, opts.mimeType) ?? "";
  const state = signal<RecorderState>("inactive"), elapsed = signal(0);
  let mr: MediaRecorder | null = null, chunks: Blob[] = [], done: ((b: Blob | null) => void) | null = null, discard = false;
  let base = 0, from = 0, stopClock: (() => void) | null = null;
  const tick = (): void => { elapsed.set(base + (performance.now() - from)); const m = opts.maxDuration; if (m && elapsed.peek() >= m) void self.stop(); };
  const clock = (run: boolean): void => {
    if (run) { from = performance.now(); stopClock ??= every(tick, 100); }
    else { if (stopClock) { base += performance.now() - from; stopClock(); stopClock = null; } }
  };
  const self: Recorder = {
    state, elapsed, mimeType: type, supported: !!R && !!type,
    get media() { return mr; },
    start() {
      if (!R || !type || mr) return;
      chunks = []; base = 0; discard = false; elapsed.set(0);
      mr = new R(stream, { mimeType: type, ...(opts.videoBitsPerSecond ? { videoBitsPerSecond: opts.videoBitsPerSecond } : {}), ...(opts.audioBitsPerSecond ? { audioBitsPerSecond: opts.audioBitsPerSecond } : {}) });
      mr.ondataavailable = (e) => { if (e.data?.size) { chunks.push(e.data); opts.onChunk?.(e.data); } };
      mr.onstop = () => {
        clock(false); state.set("inactive");
        const out = !discard && chunks.length ? new Blob(chunks, { type: type.split(";")[0] ?? type }) : null;
        mr = null; chunks = []; const d = done; done = null; d?.(out);
      };
      mr.start(opts.timeslice ?? 1000); state.set("recording"); clock(true);
    },
    pause() { if (mr?.state === "recording") { mr.pause(); clock(false); state.set("paused"); } },
    resume() { if (mr?.state === "paused") { mr.resume(); clock(true); state.set("recording"); } },
    stop() {
      if (!mr) return Promise.resolve(null);
      return new Promise((res) => { done = res; try { mr!.stop(); } catch { res(null); } });
    },
    cancel() { discard = true; void self.stop(); },
  };
  if (getOwner()) onCleanup(() => self.cancel());
  return self;
}

export interface ReplayOptions extends Omit<RecorderOptions, "onChunk" | "maxDuration"> {
  /** How many seconds save() always holds. Default 30. @tr save()'in her zaman tuttuğu saniye. Varsayılan 30. */
  seconds?: number | undefined;
}

export interface ReplayClip {
  blob: Blob;
  /** Where the last `seconds` start inside the file (s). @tr Son `seconds`'ın dosyada başladığı yer (sn). */
  offset: number;
  /** Length of the file (s). @tr Dosyanın uzunluğu (sn). */
  duration: number;
}

export interface ReplayBuffer {
  /** True while it keeps the last seconds. @tr Son saniyeleri tutarken true. */
  readonly active: Accessor<boolean>;
  /** Seconds already held (grows to `seconds`). @tr Şimdiden tutulan saniye (`seconds`'a kadar büyür). */
  readonly held: Accessor<number>;
  readonly supported: boolean;
  start(): void;
  stop(): void;
  /** The last seconds as a file; the buffer keeps running. @tr Son saniyeler bir dosya olarak; tampon çalışmayı sürdürür. */
  save(): Promise<ReplayClip | null>;
}

/** Keep the last `seconds` of `stream` ready to save (see the top of this file). @tr `stream`'in son `seconds` saniyesini kaydetmeye hazır tut (dosyanın başına bak). */
export function replayBuffer(stream: MediaStream, opts: ReplayOptions = {}): ReplayBuffer {
  const seconds = opts.seconds ?? 30, step = (seconds / 2) * 1000, life = seconds * 1500;
  const active = signal(false), held = signal(0);
  let runs: { rec: Recorder; at: number }[] = [], stopTick: (() => void) | null = null, nextAt = 0, startAt = 0;
  const probe = recorder(stream, opts);
  const spawn = (now: number): void => { const rec = recorder(stream, opts); rec.start(); runs.push({ rec, at: now }); };
  const tick = (): void => {
    const now = performance.now();
    held.set(Math.min(seconds, (now - startAt) / 1000));
    if (now >= nextAt) { spawn(now); nextAt = now + step; }
    for (const r of runs) if (now - r.at > life) r.rec.cancel();
    runs = runs.filter((r) => now - r.at <= life);
  };
  const self: ReplayBuffer = {
    active, held, supported: probe.supported,
    start() {
      if (active.peek() || !probe.supported) return;
      startAt = performance.now(); nextAt = startAt; active.set(true);
      stopTick = every(tick, 250);
    },
    stop() { stopTick?.(); stopTick = null; for (const r of runs) r.rec.cancel(); runs = []; active.set(false); held.set(0); },
    async save() {
      const now = performance.now();
      // the youngest recorder that already holds `seconds`, else the oldest one (the buffer is still filling)
      const full = runs.filter((r) => now - r.at >= seconds * 1000).sort((a, b) => b.at - a.at)[0] ?? runs[0];
      if (!full) return null;
      runs = runs.filter((r) => r !== full);
      const duration = (now - full.at) / 1000;
      const blob = await full.rec.stop();
      return blob ? { blob, duration, offset: Math.max(0, duration - seconds) } : null;
    },
  };
  if (getOwner()) onCleanup(() => self.stop());
  return self;
}
