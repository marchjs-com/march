// Time stretch for buffers (offline): WSOLA keeps the pitch while the speed changes. Each 40 ms Hann frame is taken
// near its nominal place, at the offset (± 10 ms) whose waveform best continues the previous frame, and overlap-added at
// half a frame. Live media needs no effect for this: set the element's `playbackRate` with `preservesPitch = true`.
//   const slower = stretch([left, right], 0.5, 48000);   // twice as long, same pitch
import { clamp } from "../core/util.ts";

/** Change the speed of a sound, keeping its pitch: `rate` 2 = twice as fast (half as long), 0.5 = half speed. Pure. @tr Perdeyi koruyarak hızı değiştir. */
export function stretch(channels: readonly Float32Array[], rate: number, sampleRate: number): Float32Array<ArrayBuffer>[] {
  const r = clamp(rate, 0.1, 10), C = channels.length, len = channels[0]?.length ?? 0;
  const outLen = Math.round(len / r);
  if (!C || !len) return channels.map(() => new Float32Array(0));
  if (Math.abs(r - 1) < 1e-6) return channels.map((x) => new Float32Array(x));
  const Hs = Math.max(32, Math.round(sampleRate * 0.02)), N = Hs * 2, tol = Math.round(sampleRate * 0.01);
  const win = new Float32Array(N);
  for (let j = 0; j < N; j++) win[j] = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / N);
  const mono = new Float32Array(len);
  for (const x of channels) for (let i = 0; i < len; i++) mono[i] = mono[i]! + x[i]! / C;
  const at = (i: number): number => (i >= 0 && i < len ? mono[i]! : 0);
  const outs = channels.map(() => new Float32Array(outLen + N)), norm = new Float32Array(outLen + N);
  // similarity of the natural continuation at `a` with a candidate at `b` over half a frame (every `step`-th sample)
  const corr = (a: number, b: number, step: number): number => {
    let s = 0, e = 1e-12;
    for (let j = 0; j < Hs; j += step) { const v = at(b + j); s += at(a + j) * v; e += v * v; }
    return s / Math.sqrt(e);
  };
  let prev = 0;
  for (let k = 0; k * Hs < outLen; k++) {
    const nominal = Math.round(k * Hs * r);
    let pos = nominal;
    if (k > 0) {
      const want = prev + Hs;
      let best = -Infinity, bd = 0;
      for (let d = -tol; d <= tol; d += 4) { const c = corr(want, nominal + d, 4); if (c > best) { best = c; bd = d; } }
      const coarse = bd;
      best = -Infinity;
      for (let d = coarse - 3; d <= coarse + 3; d++) { const c = corr(want, nominal + d, 1); if (c > best) { best = c; bd = d; } }
      pos = nominal + bd;
    }
    pos = clamp(pos, 0, len - 1);
    const o = k * Hs;
    for (let c = 0; c < C; c++) {
      const x = channels[c]!, y = outs[c]!;
      for (let j = 0; j < N && pos + j < len; j++) y[o + j] = y[o + j]! + x[pos + j]! * win[j]!;
    }
    for (let j = 0; j < N; j++) norm[o + j] = norm[o + j]! + win[j]!;
    prev = pos;
  }
  return outs.map((y) => {
    const z = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) { const g = norm[i]!; z[i] = g > 0.05 ? y[i]! / Math.max(g, 0.5) : 0; }
    return z;
  });
}

/** Note for chains: realtime speed change is the media element's playbackRate + preservesPitch, not an effect. */
export const offline = "stretch() works on buffers; for live playback use playbackRate with preservesPitch.";
