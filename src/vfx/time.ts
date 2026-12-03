// Playback-level time effects on a <video> (march/vfx/time): speed ramps, slow motion, time-lapse, reverse and
// boomerang. They run on the motion engine's clock (no private requestAnimationFrame) and on
// requestVideoFrameCallback where the browser has it.
//   speedRamp(video, [{ at: 0, rate: 1 }, { at: 2, rate: 0.25 }, { at: 3, rate: 2 }])
//   const rev = reverse(video);  videoFx(canvas, { source: () => rev.frame(), filters })
// Native playbackRate is used between 1/16 and 4 (pitch kept); faster (time-lapse) or slower than that, the video is
// paused and stepped by seeking, since browsers cap the rate at 16 and drop the sound above 4 anyway.
// reverse / boomerang keep the decoded frames as ImageBitmaps in a bounded ring (seconds × fps, and a byte cap),
// then present them backwards (or back and forth); stop() closes every bitmap.
import { onFrame } from "../motion/engine/clock.ts";
import { clamp } from "../core/util.ts";

type Vid = HTMLVideoElement & { mozPreservesPitch?: boolean; webkitPreservesPitch?: boolean };
type RVFC = Vid & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number; cancelVideoFrameCallback?: (h: number) => void };

/** Native playbackRate bounds the browsers share. */
const MIN_NATIVE = 1 / 16, MAX_NATIVE = 4;
const smooth = (t: number): number => t * t * (3 - 2 * t);

const setPitch = (v: Vid, on: boolean): void => {
  try { v.preservesPitch = on; if ("mozPreservesPitch" in v) v.mozPreservesPitch = on; if ("webkitPreservesPitch" in v) v.webkitPreservesPitch = on; } catch { /* read-only in old engines */ }
};

/** A rate controller: native playbackRate in range, seek-stepping outside. @tr Hız denetleyicisi. */
export interface RateControl {
  /** The rate asked for. */
  readonly rate: number;
  /** Is the video being stepped by seeking (rates outside 1/16–4)? */
  readonly stepping: boolean;
  set(rate: number): void;
  /** Restore the video's own rate, pitch and play state. */
  stop(): void;
}

/** Drive a video at any rate > 0: native in 1/16–4, seek-stepping outside. @tr Bir videoyu herhangi bir hızda sür. */
export function rateControl(video: HTMLVideoElement): RateControl {
  const v = video as Vid;
  const saved = { rate: v.playbackRate || 1, pitch: v.preservesPitch !== false, muted: v.muted };
  let rate = 1, stepping = false, playing = false, target = 0, stopLoop: (() => void) | null = null, stopped = false;

  const leaveStepping = (): void => {
    if (!stepping) return;
    stepping = false;
    stopLoop?.(); stopLoop = null;
    v.muted = saved.muted;
    if (playing) void v.play?.()?.catch?.(() => {});
  };
  const tick = (_t: number, dt: number): void => {
    if (!stepping) return;
    // the user pressed play meanwhile: we keep driving
    if (!v.paused) { playing = true; v.pause(); }
    if (!playing) { target = v.currentTime; return; }
    const dur = Number.isFinite(v.duration) ? v.duration : Infinity;
    target += (dt / 1000) * rate;
    if (target >= dur) {
      if (v.loop) target %= dur;
      else { target = dur; playing = false; }
    }
    if (!v.seeking) {
      const fast = (v as { fastSeek?: (t: number) => void }).fastSeek;
      if (rate > 8 && typeof fast === "function") fast.call(v, target);
      else v.currentTime = target;
    }
  };
  const ctl: RateControl = {
    get rate() { return rate; },
    get stepping() { return stepping; },
    set(r) {
      if (stopped || !(r > 0)) return;
      rate = r;
      if (r >= MIN_NATIVE && r <= MAX_NATIVE) {
        leaveStepping();
        if (Math.abs(v.playbackRate - r) > 1e-3) v.playbackRate = r;
        setPitch(v, true);
        return;
      }
      if (!stepping) {
        stepping = true;
        playing = !v.paused;
        target = v.currentTime;
        v.pause(); v.muted = true;
        stopLoop = onFrame(tick, { phase: "update", essential: true });
      }
    },
    stop() {
      if (stopped) return;
      const resume = stepping && playing;
      leaveStepping();
      stopped = true;
      v.playbackRate = saved.rate; setPitch(v, saved.pitch); v.muted = saved.muted;
      if (resume) void v.play?.()?.catch?.(() => {});
    },
  };
  return ctl;
}

/** Slow motion at `rate` (< 1; below 1/16 by stepping frames). @tr Ağır çekim. */
export function slowMotion(video: HTMLVideoElement, rate = 0.5): RateControl {
  const c = rateControl(video);
  const set = c.set.bind(c);
  c.set = (r) => set(clamp(r, 0.001, 1));
  c.set(rate);
  return c;
}

/** Time-lapse at `rate` (> 1; above 4 by seek-stepping, silent). @tr Hızlandırılmış çekim. */
export function timeLapse(video: HTMLVideoElement, rate = 8): RateControl {
  const c = rateControl(video);
  const set = c.set.bind(c);
  c.set = (r) => set(Math.max(1, r));
  c.set(rate);
  return c;
}

/** A point of a speed ramp: from media time `at` (s) the rate eases towards the next point's. @tr Hız rampasının bir noktası. */
export interface RampPoint {
  at: number;
  rate: number;
  /** Easing of the stretch that ends at this point (default smoothstep). */
  ease?: ((t: number) => number) | undefined;
}

/** The rate a ramp gives at media time `t`. @tr Bir rampanın `t` anındaki hızı. */
export function rampRate(ramps: readonly RampPoint[], t: number): number {
  if (!ramps.length) return 1;
  const first = ramps[0]!;
  if (t <= first.at) return first.rate;
  for (let i = 1; i < ramps.length; i++) {
    const b = ramps[i]!;
    if (t < b.at) {
      const a = ramps[i - 1]!;
      const k = b.at > a.at ? (t - a.at) / (b.at - a.at) : 1;
      return a.rate + (b.rate - a.rate) * (b.ease ?? smooth)(clamp(k, 0, 1));
    }
  }
  return ramps[ramps.length - 1]!.rate;
}

/** Speed ramp: the playback rate eases between points on the media timeline (pitch kept). @tr Hız rampası. */
export function speedRamp(video: HTMLVideoElement, ramps: readonly RampPoint[]): RateControl {
  const pts = [...ramps].sort((a, b) => a.at - b.at);
  const c = rateControl(video);
  const update = (): void => { c.set(rampRate(pts, video.currentTime)); };
  update();
  const stopLoop = onFrame(update, { phase: "update", essential: true });
  const stop = c.stop.bind(c);
  c.stop = () => { stopLoop(); stop(); };
  return c;
}

// ---- frame rings: reverse and boomerang ------------------------------------------------------------------------

/** Options of reverse() / boomerang(). @tr reverse() / boomerang() seçenekleri. */
export interface FrameRingOptions {
  /** Longest stretch kept, in seconds (reverse 5, boomerang 1.5). */
  seconds?: number | undefined;
  /** Frames kept per second (default 30). */
  fps?: number | undefined;
  /** Memory cap in bytes (default 256 MB; width × height × 4 per frame). */
  maxBytes?: number | undefined;
  /** Frames are scaled down to at most this width (default 960). */
  maxWidth?: number | undefined;
  /** Presentation speed (default 1). */
  speed?: number | undefined;
  /** reverse: start again from the newest frame at the oldest (default false). */
  loop?: boolean | undefined;
  /** The presented frame changed (call the renderer's invalidate()). */
  onChange?: (() => void) | undefined;
  /** reverse: the oldest frame was reached (no loop). */
  onEnd?: (() => void) | undefined;
}

/** What reverse() / boomerang() return. @tr reverse() / boomerang()'ın döndürdüğü. */
export interface FrameRing {
  /** The frame to show now: the video itself while capturing, then a kept frame. Pass as videoFx's `source`. */
  frame(): HTMLVideoElement | ImageBitmap;
  /** Start presenting now (instead of at the end of the video / when the ring is full). */
  play(): void;
  /** Stop, close every kept frame. */
  stop(): void;
  readonly state: "capture" | "play" | "done" | "stopped";
  /** Frames kept and their bytes. */
  readonly count: number;
  readonly bytes: number;
}

interface Shot { t: number; bmp: ImageBitmap; bytes: number }

function frameRing(video: HTMLVideoElement, o: FrameRingOptions, mode: "reverse" | "boomerang"): FrameRing {
  const v = video as RVFC;
  const fps = Math.max(1, o.fps ?? 30), seconds = o.seconds ?? (mode === "reverse" ? 5 : 1.5);
  const maxFrames = Math.max(2, Math.ceil(seconds * fps)), maxBytes = o.maxBytes ?? 256 * 1024 * 1024, maxWidth = o.maxWidth ?? 960;
  const shots: Shot[] = [];
  let bytes = 0, stamp = 0, lastMedia = Number.NaN, lastTaken = -Infinity, busy = false;
  let state: FrameRing["state"] = "capture", playhead = 0, dir = -1, idx = -1, shown: Shot | null = null;
  let rvfc = 0, stopCapture: (() => void) | null = null, stopPlay: (() => void) | null = null;

  const evict = (): void => {
    while (shots.length > 1 && (shots.length > maxFrames || bytes > maxBytes)) {
      const s = shots.shift()!;
      bytes -= s.bytes;
      if (s !== shown) s.bmp.close();
    }
  };
  const take = (media: number): void => {
    // a monotonic capture clock: media time while it moves forward, one frame step across a loop or a seek
    if (Number.isFinite(lastMedia)) {
      const d = media - lastMedia;
      if (d === 0) return;
      stamp += d > 0 && d < 1 ? d : 1 / fps;
    }
    lastMedia = media;
    if (busy || stamp - lastTaken < 0.9 / fps) return;
    const W = v.videoWidth, H = v.videoHeight;
    if (!W || !H || typeof createImageBitmap !== "function") return;
    const k = Math.min(1, maxWidth / W), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    const at = stamp;
    lastTaken = at; busy = true;
    const opts: ImageBitmapOptions = k < 1 ? { resizeWidth: w, resizeHeight: h, resizeQuality: "medium" } : {};
    createImageBitmap(v, opts).then((bmp) => {
      busy = false;
      if (state !== "capture") { bmp.close(); return; }
      shots.push({ t: at, bmp, bytes: w * h * 4 }); bytes += w * h * 4;
      evict();
      if (mode === "boomerang" && shots.length >= maxFrames) api.play();
    }, () => { busy = false; });
  };

  // capture: on every presented video frame (requestVideoFrameCallback), else on the engine clock
  if (typeof v.requestVideoFrameCallback === "function") {
    const cb = (_n: number, meta: { mediaTime: number }): void => {
      if (state !== "capture") return;
      take(meta.mediaTime);
      rvfc = v.requestVideoFrameCallback!(cb);
    };
    rvfc = v.requestVideoFrameCallback(cb);
    stopCapture = () => { v.cancelVideoFrameCallback?.(rvfc); };
  } else {
    stopCapture = onFrame(() => { if (state === "capture" && !v.paused) take(v.currentTime); }, { phase: "update", essential: true });
  }
  const onEnded = (): void => { if (state === "capture") api.play(); };
  v.addEventListener?.("ended", onEnded);

  const show = (i: number): void => {
    const s = shots[i];
    if (!s || s === shown) return;
    shown = s; idx = i;
    o.onChange?.();
  };
  const tick = (_t: number, dt: number): void => {
    if (state !== "play" || shots.length < 1) return;
    const first = shots[0]!.t, last = shots[shots.length - 1]!.t;
    playhead += dir * (dt / 1000) * (o.speed ?? 1);
    if (mode === "reverse") {
      if (playhead < first) {
        if (o.loop) playhead = last;
        else { playhead = first; show(0); state = "done"; o.onEnd?.(); return; }
      }
    } else if (playhead < first) { playhead = 2 * first - playhead; dir = 1; }
    else if (playhead > last) { playhead = 2 * last - playhead; dir = -1; }
    // the newest kept frame at or before the playhead (moving from the current index)
    let i = clamp(idx < 0 ? shots.length - 1 : idx, 0, shots.length - 1);
    while (i < shots.length - 1 && shots[i + 1]!.t <= playhead) i++;
    while (i > 0 && shots[i]!.t > playhead) i--;
    show(i);
  };

  const api: FrameRing = {
    frame: () => (state === "capture" || state === "stopped" || !shown ? video : shown.bmp),
    play() {
      if (state !== "capture") return;
      state = "play";
      stopCapture?.(); stopCapture = null;
      v.pause?.();
      if (!shots.length) { state = "done"; o.onEnd?.(); return; }
      playhead = shots[shots.length - 1]!.t; dir = -1; idx = shots.length - 1;
      show(idx);
      stopPlay = onFrame(tick, { phase: "update", essential: true });
    },
    stop() {
      if (state === "stopped") return;
      state = "stopped";
      stopCapture?.(); stopPlay?.(); stopCapture = stopPlay = null;
      v.removeEventListener?.("ended", onEnded);
      for (const s of shots) s.bmp.close();
      shots.length = 0; bytes = 0; shown = null;
      o.onChange?.();
    },
    get state() { return state; },
    get count() { return shots.length; },
    get bytes() { return bytes; },
  };
  return api;
}

/** Reverse: keep the frames while the video plays forward, then present them backwards (at the end, or on play()). @tr Tersine oynatma. */
export const reverse = (video: HTMLVideoElement, o: FrameRingOptions = {}): FrameRing => frameRing(video, o, "reverse");
/** Boomerang: keep a short stretch, then play it back and forth forever. @tr Bumerang: kısa bir parça ileri geri. */
export const boomerang = (video: HTMLVideoElement, o: FrameRingOptions = {}): FrameRing => frameRing(video, o, "boomerang");
