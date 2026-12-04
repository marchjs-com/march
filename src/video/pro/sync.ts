// Audio sync and auto ducking (march/video/pro/sync): line up clips by their sound (camera audio against a recorder),
// and lower music under speech with gain keyframes. Works on envelopes (loudness per short window), so it runs on the
// main thread or a worker without an AudioContext. Speech detection beyond loudness is a hook (`isSpeech`).
//
// Pseudocode:
//   DERIVE envelope (RMS per window) from samples
//   DERIVE best lag (normalized cross-correlation within ±maxLag) and its confidence
//   DERIVE speech regions (envelope over threshold, held, short gaps merged)
//   DERIVE gain keyframes for the music (attack before speech, hold, release after)
import { clamp } from "../../core/util.ts";

/** Loudness per window: `rate` values per second from samples at `sampleRate`. */
export function envelope(samples: Float32Array, sampleRate: number, rate = 100): Float32Array {
  const win = Math.max(1, Math.round(sampleRate / rate));
  const n = Math.floor(samples.length / win);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * win, e = j + win; j < e; j++) s += samples[j]! * samples[j]!;
    out[i] = Math.sqrt(s / win);
  }
  return out;
}

/** Mean-free, unit-length copy (so loud and quiet recordings of the same sound match). */
function normalize(a: Float32Array): Float32Array {
  let m = 0;
  for (const v of a) m += v;
  m /= a.length || 1;
  const out = new Float32Array(a.length);
  let e = 0;
  for (let i = 0; i < a.length; i++) { out[i] = a[i]! - m; e += out[i]! * out[i]!; }
  const k = e > 0 ? 1 / Math.sqrt(e) : 0;
  for (let i = 0; i < out.length; i++) out[i]! *= k;
  return out;
}

export interface SyncResult {
  /** Seconds to move `b` so that it lines up with `a` (b.start = a.start + offset). */
  offset: number;
  /** 0–1: how sure (the correlation peak). Below ~0.3 the clips probably do not share sound. */
  confidence: number;
}

/** Finds how far `b` is from `a` by their envelopes (both at `rate` per second), searching ±maxLag seconds. */
export function syncOffset(a: Float32Array, b: Float32Array, rate = 100, maxLag = 30, minOverlap = 1): SyncResult {
  const x = normalize(a), y = normalize(b);
  // prefix sums of squares: each lag is scored by its own overlap (a short shared part scores as well as a long one)
  const px = new Float64Array(x.length + 1), py = new Float64Array(y.length + 1);
  for (let i = 0; i < x.length; i++) px[i + 1] = px[i]! + x[i]! * x[i]!;
  for (let i = 0; i < y.length; i++) py[i + 1] = py[i]! + y[i]! * y[i]!;
  const L = Math.min(Math.round(maxLag * rate), Math.max(x.length, y.length));
  const need = Math.max(1, Math.round(minOverlap * rate));
  let best = 0, bestLag = 0;
  for (let lag = -L; lag <= L; lag++) {
    // a[i] matches b[i - lag]: b starts `lag` windows after a
    const i0 = Math.max(0, lag), i1 = Math.min(x.length, y.length + lag);
    if (i1 - i0 < need) continue;
    let s = 0;
    for (let i = i0; i < i1; i++) s += x[i]! * y[i - lag]!;
    const e = Math.sqrt((px[i1]! - px[i0]!) * (py[i1 - lag]! - py[i0 - lag]!));
    const c = e > 0 ? s / e : 0;
    if (c > best) { best = c; bestLag = lag; }
  }
  return { offset: bestLag / rate, confidence: clamp(best, 0, 1) };
}

export interface Region { start: number; end: number }

/** Speech regions: loudness over `threshold` (0–1 linear), gaps under `minGap` s merged, blips under `minLength` s dropped. */
export function speechRegions(env: Float32Array, rate = 100, threshold = 0.04, minGap = 0.4, minLength = 0.2, isSpeech?: (start: number, end: number) => boolean): Region[] {
  const out: Region[] = [];
  let on = -1;
  for (let i = 0; i <= env.length; i++) {
    const loud = i < env.length && env[i]! >= threshold;
    if (loud && on < 0) on = i;
    if (!loud && on >= 0) { out.push({ start: on / rate, end: i / rate }); on = -1; }
  }
  const merged: Region[] = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && r.start - last.end < minGap) last.end = r.end;
    else merged.push({ ...r });
  }
  return merged.filter((r) => r.end - r.start >= minLength && (!isSpeech || isSpeech(r.start, r.end)));
}

export interface DuckOptions {
  /** How far the music goes down, in dB (default -14). */
  depth?: number | undefined;
  /** Seconds to go down, starting before the speech (default 0.25). */
  attack?: number | undefined;
  /** Seconds to come back after the speech (default 0.6). */
  release?: number | undefined;
}

/** A gain keyframe in dB at a time in seconds. */
export interface GainKey { at: number; db: number }

/** Gain keyframes that duck music under the speech regions (merged where ramps would overlap). */
export function duckKeys(regions: readonly Region[], o: DuckOptions = {}): GainKey[] {
  const depth = o.depth ?? -14, attack = o.attack ?? 0.25, release = o.release ?? 0.6;
  const spans: Region[] = [];
  for (const r of regions) {
    const s = { start: Math.max(0, r.start - attack), end: r.end + release };
    const last = spans[spans.length - 1];
    if (last && s.start <= last.end) last.end = s.end;
    else spans.push(s);
  }
  const keys: GainKey[] = [];
  for (const s of spans) {
    const inner = { start: s.start + attack, end: Math.max(s.start + attack, s.end - release) };
    keys.push({ at: s.start, db: 0 }, { at: inner.start, db: depth }, { at: inner.end, db: depth }, { at: s.end, db: 0 });
  }
  return keys;
}

/** Linear gain at time `t` from gain keyframes (dB interpolated linearly; 1 outside them). */
export function gainAt(keys: readonly GainKey[], t: number): number {
  if (!keys.length || t <= keys[0]!.at || t >= keys[keys.length - 1]!.at) return 1;
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1]!.at) i++;
  const a = keys[i]!, b = keys[i + 1]!;
  const db = a.db + ((b.db - a.db) * (t - a.at)) / (b.at - a.at || 1);
  return Math.pow(10, db / 20);
}
