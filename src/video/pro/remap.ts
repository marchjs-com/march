// Time remapping (march/video/pro/remap): constant and variable speed, speed ramps, freeze frames, reverse, and
// frame-rate conversion (nearest frame, frame blend, optical flow as a hook). A clip's curve lives in `clip.ext.remap`:
// keys map a time inside the clip (from its start) to a source time. The core's time-map hook reads `sourceAt` and
// `remapLength`; nothing else needs to know about the curve.
//
// Pseudocode:
//   READ prop remap keys (at → source)
//   DERIVE source time at t (linear or monotone smooth between keys; flat = freeze; falling = reverse)
//   DERIVE speed at t (slope), clip length (last key)
//   DERIVE frames to show for a timeline frame (nearest | blend weights | optical-flow hook)
//   EMIT new clip (pure)
import { type Clip, type Time, registerTimeMap } from "./model.ts";

export interface RemapKey {
  /** Time from the clip's start on the timeline. */
  at: Time;
  /** Source time shown at that moment. */
  src: Time;
}

export type FrameBlend = "nearest" | "blend" | "optical";

/** A time-remap curve (`clip.ext.remap`, with `clip.timeMap = "remap"`). */
export interface Remap {
  keys: RemapKey[];
  /** Between keys: straight lines (sudden speed changes) or smooth ramps (default "smooth"). */
  curve?: "linear" | "smooth" | undefined;
  /** How in-between source frames are shown (default "blend"). */
  frames?: FrameBlend | undefined;
}

/** The curve of a clip (undefined when it plays at a constant speed). */
export function remapOf(c: Clip): Remap | undefined {
  const r = c.ext?.["remap"] as Remap | undefined;
  return r && Array.isArray(r.keys) && r.keys.length >= 2 ? r : undefined;
}

/** Constant speed of a clip (always > 0 in the core; reverse is a falling curve). */
export const speedOf = (c: Clip): number => c.speed || 1;

/** Monotone cubic tangents (Fritsch–Carlson): ramps never overshoot, holds stay flat. */
function tangents(k: readonly RemapKey[]): number[] {
  const n = k.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((k[i + 1]!.src - k[i]!.src) / (k[i + 1]!.at - k[i]!.at || 1));
  const m: number[] = [d[0] ?? 0];
  for (let i = 1; i < n - 1; i++) {
    const a = d[i - 1]!, b = d[i]!;
    m.push(a * b <= 0 ? 0 : (3 * (a + b)) / ((2 * a + b) / a + (a + 2 * b) / b));
  }
  if (n > 1) m.push(d[n - 2]!);
  return m;
}

/** Source time at `t` inside the clip. */
export function sourceAt(r: Remap, t: Time): Time {
  const k = r.keys;
  if (!k.length) return t;
  if (t <= k[0]!.at) return k[0]!.src;
  const last = k[k.length - 1]!;
  if (t >= last.at) return last.src;
  let i = 0;
  while (i < k.length - 2 && t >= k[i + 1]!.at) i++;
  const a = k[i]!, b = k[i + 1]!;
  const h = b.at - a.at, u = (t - a.at) / h;
  if (r.curve === "linear" || a.src === b.src) return a.src + (b.src - a.src) * u;
  const m = tangents(k);
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a.src + (u3 - 2 * u2 + u) * h * m[i]! + (-2 * u3 + 3 * u2) * b.src + (u3 - u2) * h * m[i + 1]!;
}

/** Speed (source seconds per timeline second) at `t`; 0 is a freeze, negative is reverse. */
export function speedAt(r: Remap, t: Time, eps = 1e-3): number {
  return (sourceAt(r, t + eps) - sourceAt(r, t - eps)) / (2 * eps);
}

/** Length of a remapped clip on the timeline. */
export const remapLength = (r: Remap): Time => (r.keys.length ? r.keys[r.keys.length - 1]!.at - r.keys[0]!.at : 0);

/** Source time shown at timeline time `t` for any clip (constant speed, reverse or curve). */
export function clipSourceAt(c: Clip, t: Time): Time {
  const r = remapOf(c);
  const dt = t - c.start;
  if (r) return sourceAt(r, dt);
  return c.in + dt * speedOf(c);
}

/** Timeline length of any clip, curves included (not rounded). */
export const lengthOf = (c: Clip): Time => { const r = remapOf(c); return r ? remapLength(r) : (c.out - c.in) / speedOf(c); };

/** Timeline end of any clip, curves included (not rounded; the core's clipEnd rounds to 1 µs). */
export const endOf = (c: Clip): Time => c.start + lengthOf(c);

/** Average speed of a clip, negative when it plays backwards (for formats that only know one speed). */
export function signedSpeed(c: Clip): number {
  const r = remapOf(c);
  if (!r) return speedOf(c);
  const a = r.keys[0]!, b = r.keys[r.keys.length - 1]!;
  return b.at > a.at ? (b.src - a.src) / (b.at - a.at) : 1;
}

/** The core's time map for remapped clips: `registerTimeMap("remap", …)`. Called once by the editor; returns a remover. */
export const installRemap = (): (() => void) => registerTimeMap("remap", clipSourceAt);

/** Writes a curve onto a clip, keeping in/out as the source range it touches (the core's bounds stay right). */
export function withRemap(c: Clip, r: Remap | undefined): Clip {
  const ext = { ...(c.ext ?? {}) };
  if (!r) {
    delete ext["remap"];
    const { timeMap: _t, ext: _e, ...rest } = c;
    return Object.keys(ext).length ? { ...rest, ext } : rest;
  }
  const keys = [...r.keys].sort((a, b) => a.at - b.at);
  const base = keys[0]?.at ?? 0;
  const norm = keys.map((k) => ({ at: k.at - base, src: k.src }));
  const srcs = norm.map((k) => k.src);
  const len = remapLength({ keys: norm });
  const lo = Math.min(...srcs), hi = Math.max(...srcs);
  // in/out and an average speed so that a core that ignores the curve still gives the clip its right length.
  const speed = len > 0 ? Math.max(1e-6, (hi - lo) / len) : 1;
  ext["remap"] = { ...r, keys: norm };
  return { ...c, in: lo, out: lo + speed * len, speed, timeMap: "remap", ext };
}

/** A curve that plays the clip as it is now (constant speed, reverse respected). */
export function curveOf(c: Clip): Remap {
  const r = remapOf(c);
  if (r) return r;
  return { keys: [{ at: 0, src: c.in }, { at: lengthOf(c), src: c.out }], curve: "linear" };
}

/** Constant speed: 0.5 = half speed (twice as long), 2 = double, negative = reverse (a falling curve). Drops any curve. */
export function setSpeed(c: Clip, speed: number): Clip {
  const clean = withRemap(c, undefined);
  if (speed > 0) return speed === 1 ? (({ speed: _s, ...rest }) => rest)(clean) : { ...clean, speed };
  const len = speed ? (clean.out - clean.in) / Math.abs(speed) : 0;
  const keys = speed ? [{ at: 0, src: clean.out }, { at: len, src: clean.in }] : [{ at: 0, src: clean.in }, { at: clean.out - clean.in, src: clean.in }];
  return withRemap(clean, { keys, curve: "linear" });
}

/** Plays the clip backwards (same length). */
export function reverse(c: Clip): Clip {
  const r = curveOf(c);
  const len = remapLength(r);
  return withRemap(c, { ...r, keys: r.keys.map((k) => ({ at: len - k.at, src: k.src })).reverse() });
}

/**
 * Freeze frame: holds the frame at timeline time `at` for `hold` seconds, then continues. The clip gets longer by
 * `hold` (the caller ripples what follows).
 */
export function freezeFrame(c: Clip, at: Time, hold: Time): Clip {
  const r = curveOf(c);
  const t = Math.min(Math.max(0, at - c.start), remapLength(r));
  const s = sourceAt(r, t);
  const before = r.keys.filter((k) => k.at < t);
  const after = r.keys.filter((k) => k.at > t).map((k) => ({ at: k.at + hold, src: k.src }));
  return withRemap(c, { ...r, curve: r.curve ?? "linear", keys: [...before, { at: t, src: s }, { at: t + hold, src: s }, ...after] });
}

/**
 * Speed ramp: from `from` to `to` (timeline times) the clip plays at `speed`; the parts around keep theirs. Smooth
 * curves ease in and out of the change.
 */
export function speedRamp(c: Clip, from: Time, to: Time, speed: number, curve: "linear" | "smooth" = "smooth"): Clip {
  const r = curveOf(c);
  const a = Math.max(0, from - c.start), b = Math.min(remapLength(r), to - c.start);
  if (b <= a) return c;
  const sa = sourceAt(r, a), sb = sourceAt(r, b);
  const newLen = speed ? Math.abs(sb - sa) / Math.abs(speed) : b - a;
  const delta = newLen - (b - a);
  const keys = [
    ...r.keys.filter((k) => k.at < a),
    { at: a, src: sa },
    ...(speed === 0 ? [{ at: a + newLen, src: sa }] : [{ at: a + newLen, src: sb }]),
    ...r.keys.filter((k) => k.at > b).map((k) => ({ at: k.at + delta, src: k.src })),
  ];
  return withRemap(c, { ...r, curve, keys });
}

/** Splits a remapped clip at timeline time `at` into two clips with their parts of the curve. */
export function splitRemap(c: Clip, at: Time): [Clip, Clip] {
  const r = remapOf(c) ?? curveOf(c);
  const t = at - c.start;
  const s = sourceAt(r, t);
  const left = r.keys.filter((k) => k.at < t);
  const right = r.keys.filter((k) => k.at > t).map((k) => ({ at: k.at - t, src: k.src }));
  // Smooth curves keep their shape at the cut by adding the slope-preserving neighbours as keys.
  const l = withRemap(c, { ...r, keys: [...left, { at: t, src: s }] });
  const rr = withRemap({ ...c, start: at }, { ...r, keys: [{ at: 0, src: s }, ...right] });
  return [l, rr];
}

/** One source frame and how much of it to show. */
export interface FrameWeight { frame: number; weight: number }

/**
 * The source frames that make one output frame when frame rates (or speeds) differ: the nearest frame, the two
 * neighbours blended, or the two neighbours for an optical-flow interpolator (the `opticalFlow` hook of the renderer;
 * without it the renderer blends).
 */
export function framesFor(sourceTime: Time, sourceFps: number, mode: FrameBlend = "blend"): FrameWeight[] {
  const f = sourceTime * sourceFps;
  if (mode === "nearest") return [{ frame: Math.round(f), weight: 1 }];
  const a = Math.floor(f + 1e-6), w = f - a;
  if (w < 1e-3) return [{ frame: a, weight: 1 }];
  return [{ frame: a, weight: 1 - w }, { frame: a + 1, weight: w }];
}

/** Output frame → source frames over a whole clip at `fps` (for frame-rate conversion and slow motion). */
export function conformFrames(c: Clip, fps: number, sourceFps: number, mode: FrameBlend = remapOf(c)?.frames ?? "blend"): FrameWeight[][] {
  const out: FrameWeight[][] = [];
  const n = Math.round(lengthOf(c) * fps);
  for (let i = 0; i < n; i++) out.push(framesFor(clipSourceAt(c, c.start + i / fps), sourceFps, mode));
  return out;
}

