// Sound events for accessibility cues ("a loud bang", "an alarm is beeping", "someone is speaking"): a streaming
// classifier over ~20 ms frames. HEURISTIC, not a trained model — good for cues and captions hints, not for safety
// decisions. What it looks at:
//   bang     a sudden broadband jump (≥ 15 dB over the slow background, ≥ 12 dB within 20 ms, louder than −35 dBFS)
//            that falls 10 dB within ~150 ms (beeps and syllables do not)
//   alarm    narrow-band (one strong partial, 300 Hz–5 kHz) switching on and off periodically (≥ 4 switches / window)
//   speech   most energy in 300–3400 Hz and that band's flux forming syllables at 1.5–9 per second, ≥ 10 dB deep
//   music    tonal (low spectral flatness) and steady, or steady with a beat (periodic flux)
//   noise    anything else that is not silent;   silence  window level under `silence` dBFS
// Bangs are reported as they happen; the other kinds when the window's kind changes (every `every` seconds).
//   const s = soundEvents(48000); worklet/analyser blocks → s.push(block) → [{ kind: "speech", level: -24, at: 3.2 }]

import { makeWindow, pow2, powerSpectrum } from "./spectrogram.ts";

/** Kinds of sound event. @tr Ses olayı türleri. */
export type SoundKind = "bang" | "speech" | "music" | "alarm" | "noise" | "silence";
/** One event: kind, level (dBFS RMS), time (s from the first sample pushed), rough confidence 0–1. @tr Bir ses olayı. */
export interface SoundEvent { kind: SoundKind; level: number; at: number; confidence: number }
/** Classifier settings. @tr Sınıflandırıcı ayarları. */
export interface SoundEventOptions {
  /** Window level below which it is silence, dBFS (−50). */
  silence?: number | undefined;
  /** Bang: jump over the background, dB (15). */
  bang?: number | undefined;
  /** Seconds of sound each decision looks at (1.5). */
  window?: number | undefined;
  /** Seconds between decisions (0.25). */
  every?: number | undefined;
}
/** A streaming classifier. @tr Akan bir sınıflandırıcı. */
export interface SoundEventStream {
  /** Feed mono samples; returns the events they completed, in time order. */
  push(mono: Float32Array): SoundEvent[];
  /** The current (non-bang) kind, or "" before the first decision. */
  current(): SoundKind | "";
  /** Seconds pushed so far. */
  time(): number;
}

/** A streaming sound-event classifier at a sample rate. @tr Akan bir ses olayı sınıflandırıcısı. */
export function soundEvents(sampleRate: number, o: SoundEventOptions = {}): SoundEventStream {
  const sr = sampleRate, N = pow2(sr * 0.02), hop = N / 2, fps = sr / hop;
  const QUIET = o.silence ?? -50, JUMP = o.bang ?? 15, W = Math.max(8, Math.round((o.window ?? 1.5) * fps)), EVERY = Math.max(1, Math.round((o.every ?? 0.25) * fps));
  const win = makeWindow("hann", N), re = new Float64Array(N), im = new Float64Array(N), pw = new Float64Array(N / 2 + 1);
  const bin = (f: number): number => Math.max(1, Math.min(N / 2, Math.round(f * N / sr)));
  const b50 = bin(50), b100 = bin(100), b300 = bin(300), b3400 = bin(3400), b5000 = bin(5000), b8000 = bin(8000);
  // per-frame features in rings of W
  const lev = new Float64Array(W), flat = new Float64Array(W), conc = new Float64Array(W), pf = new Float64Array(W);
  const frac = new Float64Array(W), band = new Float64Array(W), flux = new Float64Array(W);
  const buf = new Float32Array(N);
  let fill = 0, frames = 0, samples = 0, bg = NaN, kind: SoundKind | "" = "", lastBang = -1e9;
  let pend: { at: number; peak: number; left: number } | null = null;
  const lv = (k: number): number => lev[((frames - 1 - k) % W + W) % W]!;

  const frame = (out: SoundEvent[]): void => {
    const j = frames % W, t0 = (samples - N) / sr;
    let e = 0;
    for (let i = 0; i < N; i++) e += buf[i]! * buf[i]!;
    const L = 10 * Math.log10(e / N + 1e-12);
    powerSpectrum(buf, 0, win, re, im, pw);
    let tot = 0, sp = 0, lg = 0, ar = 0, m = 0, mk = b100;
    for (let k = b50; k <= b8000; k++) { tot += pw[k]!; if (k >= b300 && k <= b3400) sp += pw[k]!; }
    for (let k = b100; k <= b8000; k++) { lg += Math.log(pw[k]! + 1e-20); ar += pw[k]!; m++; }
    for (let k = b100; k <= b5000; k++) if (pw[k]! > pw[mk]!) mk = k;
    let all = 0, near = 0;
    for (let k = 1; k <= N / 2; k++) all += pw[k]!;
    for (let k = Math.max(1, mk - 2); k <= Math.min(N / 2, mk + 2); k++) near += pw[k]!;
    const bandDb = 10 * Math.log10(sp + 1e-20);
    lev[j] = L; flat[j] = ar > 0 ? Math.exp(lg / m) / (ar / m) : 1; conc[j] = all > 0 ? near / all : 0;
    pf[j] = mk * sr / N; frac[j] = tot > 0 ? sp / tot : 0; band[j] = bandDb;
    flux[j] = frames > 0 ? Math.max(0, bandDb - band[((j - 1) % W + W) % W]!) : 0;
    frames++;
    // bang: a broadband jump, confirmed when it falls 10 dB within ~150 ms
    if (pend) {
      pend.peak = Math.max(pend.peak, L);
      if (L <= pend.peak - 10) { out.push({ kind: "bang", level: pend.peak, at: pend.at, confidence: Math.min(1, (pend.peak - bg) / 40) }); lastBang = pend.at; pend = null; }
      else if (--pend.left <= 0) pend = null;
    }
    const before = frames > 2 ? lv(2) : -120;
    if (Number.isNaN(bg)) bg = L;
    if (!pend && L > -35 && L - bg >= JUMP && L - before >= 12 && conc[j]! < 0.3 && t0 - lastBang > 0.3) pend = { at: Math.max(0, t0 + N / (2 * sr)), peak: L, left: Math.ceil(0.15 * fps) };
    const a = Math.exp(-1 / fps); // 1 s background
    bg = L + a * (bg - L);
    if (frames >= Math.min(W, Math.round(fps)) && frames % EVERY === 0) decide(out, (samples) / sr);
  };

  const decide = (out: SoundEvent[], at: number): void => {
    const n = Math.min(frames, W), idx = (k: number): number => ((frames - n + k) % W + W) % W;
    let pow = 0, max = -200;
    for (let k = 0; k < n; k++) { const v = lev[idx(k)]!; pow += Math.pow(10, v / 10); max = Math.max(max, v); }
    const level = 10 * Math.log10(pow / n + 1e-12);
    let next: SoundKind, conf: number;
    if (level < QUIET) { next = "silence"; conf = Math.min(1, (QUIET - level) / 20 + 0.5); }
    else {
      // alarm: loud narrow-band frames switching with quiet ones (frames that are neither keep the previous state)
      let on = 0, sw = 0, prev = 0;
      for (let k = 0; k < n; k++) {
        const i = idx(k), f = pf[i]!, l = lev[i]!;
        const s = conc[i]! > 0.5 && l > max - 15 && f >= 300 && f <= 5000 ? 1 : l < max - 15 ? -1 : 0;
        if (s === 1) on++;
        if (s && prev && s !== prev) sw++;
        if (s) prev = s;
      }
      const onFrac = on / n;
      // speech: syllables in the speech band (rises ≥ 6 dB over the last valley, then falls ≥ 6 dB)
      let syl = 0, valley = Infinity, peak = -Infinity, up = false, fr = 0, act = 0;
      const sorted: number[] = [];
      for (let k = 0; k < n; k++) {
        const i = idx(k), s = (band[idx(Math.max(0, k - 1))]! + band[i]! + band[idx(Math.min(n - 1, k + 1))]!) / 3;
        sorted.push(s);
        if (lev[i]! > Math.max(QUIET, max - 30)) { fr += frac[i]!; act++; }
        if (!up) { valley = Math.min(valley, s); if (s >= valley + 6) { up = true; peak = s; syl++; } }
        else { peak = Math.max(peak, s); if (s <= peak - 6) { up = false; valley = s; } }
      }
      sorted.sort((x, y) => x - y);
      const depth = sorted[Math.floor(n * 0.9)]! - sorted[Math.floor(n * 0.1)]!, rate = syl / (n / fps), bandFrac = act ? fr / act : 0;
      // music: tonal and steady, or steady with a beat
      const levs: number[] = [], flats: number[] = [];
      for (let k = 0; k < n; k++) { const i = idx(k); if (lev[i]! > max - 30) { levs.push(lev[i]!); flats.push(flat[i]!); } }
      const mean = levs.reduce((s, v) => s + v, 0) / Math.max(1, levs.length);
      const sd = Math.sqrt(levs.reduce((s, v) => s + (v - mean) * (v - mean), 0) / Math.max(1, levs.length));
      flats.sort((x, y) => x - y);
      const tonal = (flats[flats.length >> 1] ?? 1) < 0.2, steady = sd < 6 && levs.length >= n * 0.8;
      let beat = 0;
      {
        let z = 0;
        for (let k = 0; k < n; k++) z += flux[idx(k)]! * flux[idx(k)]!;
        if (z > 0) for (let l = Math.round(0.3 * fps); l <= Math.min(n - 2, Math.round(1.0 * fps)); l++) {
          let s = 0;
          for (let k = 0; k + l < n; k++) s += flux[idx(k)]! * flux[idx(k + l)]!;
          beat = Math.max(beat, s / z * n / (n - l));
        }
      }
      if (on >= 3 && sw >= 4 && onFrac >= 0.15 && onFrac <= 0.85) { next = "alarm"; conf = Math.min(1, sw / 8); }
      else if (bandFrac >= 0.5 && depth >= 10 && rate >= 1.5 && rate <= 9) { next = "speech"; conf = Math.min(1, bandFrac * Math.min(1, depth / 20)); }
      else if (steady && (tonal || beat > 0.5)) { next = "music"; conf = tonal ? 0.7 : Math.min(1, beat); }
      else { next = "noise"; conf = 0.4; }
    }
    if (next !== kind) { kind = next; out.push({ kind, level, at, confidence: conf }); }
  };

  return {
    push(x) {
      const out: SoundEvent[] = [];
      let i = 0;
      while (i < x.length) {
        const k = Math.min(N - fill, x.length - i);
        buf.set(x.subarray(i, i + k), fill); fill += k; i += k; samples += k;
        if (fill === N) { frame(out); buf.copyWithin(0, hop); fill = N - hop; }
      }
      return out;
    },
    current: () => kind,
    time: () => samples / sr,
  };
}

/** Every sound event of a whole mono signal. @tr Bir sinyalin bütün ses olayları. */
export function classifySounds(mono: Float32Array, sampleRate: number, o: SoundEventOptions = {}): SoundEvent[] {
  return soundEvents(sampleRate, o).push(mono);
}
