// Spectrogram: short-time Fourier magnitudes in dB (a full-scale sine reads about 0 dB at its bin), for a whole
// signal or streamed block by block (the same frames either way). Pure: no Web Audio, runs anywhere.
//   const { frames, freqs } = spectrogram(mono, 48000, { fft: 2048, hop: 512, window: "hann" });
// The FFT is the shared one (src/afx/fft.ts); `fftInPlace` is its forward transform for the analysis modules.
import { fft } from "../fft.ts";

/** Analysis windows. @tr Analiz pencereleri. */
export type WindowName = "hann" | "hamming" | "blackman" | "rect";
/** Spectrogram settings: fft size (power of two, rounded up), hop in samples, window. @tr Spektrogram ayarları. */
export interface SpectrogramOptions { fft?: number | undefined; hop?: number | undefined; window?: WindowName | undefined }
/** Frames of dB magnitudes (fft/2 + 1 bins each), bin frequencies and frame centre times. @tr Spektrogram sonucu. */
export interface Spectrogram { frames: Float32Array[]; freqs: Float32Array; times: Float32Array; fft: number; hop: number }
/** A spectrogram fed block by block. @tr Blok blok beslenen spektrogram. */
export interface SpectrogramStream {
  /** Feed samples; returns the frames completed by them (dB). */
  push(x: Float32Array): Float32Array[];
  readonly freqs: Float32Array;
  readonly fft: number;
  readonly hop: number;
  /** Forget buffered samples. */
  reset(): void;
}

/** In-place forward FFT (length a power of two): the shared `fft`. @tr Yerinde ileri FFT. */
export const fftInPlace = (re: Float64Array, im: Float64Array): void => fft(re, im);

/** Smallest power of two ≥ n (at least 32). @tr n'den büyük ya da eşit en küçük ikinin kuvveti. */
export const pow2 = (n: number): number => { let p = 32; while (p < n) p <<= 1; return p; };

/** A periodic window of length n. @tr n uzunluğunda periyodik bir pencere. */
export function makeWindow(name: WindowName, n: number): Float64Array {
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = 2 * Math.PI * i / n;
    w[i] = name === "rect" ? 1 : name === "hamming" ? 0.54 - 0.46 * Math.cos(x)
      : name === "blackman" ? 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x) : 0.5 - 0.5 * Math.cos(x);
  }
  return w;
}

/** Power spectrum |X|² (bins 0…N/2) of x[at … at+N) windowed (zero outside x). @tr Pencereli güç spektrumu. */
export function powerSpectrum(x: ArrayLike<number>, at: number, win: Float64Array, re: Float64Array, im: Float64Array, out: Float64Array): Float64Array {
  const N = win.length;
  for (let i = 0; i < N; i++) { const k = at + i; re[i] = k >= 0 && k < x.length ? x[k]! * win[i]! : 0; im[i] = 0; }
  fftInPlace(re, im);
  for (let k = 0; k <= N / 2; k++) out[k] = re[k]! * re[k]! + im[k]! * im[k]!;
  return out;
}

/** Spectrogram fed block by block (frames every `hop` samples once `fft` samples are in). @tr Blok blok spektrogram. */
export function spectrogramStream(sampleRate: number, o: SpectrogramOptions = {}): SpectrogramStream {
  const N = pow2(o.fft ?? 2048), hop = Math.max(1, Math.min(N, Math.round(o.hop ?? N / 4)));
  const win = makeWindow(o.window ?? "hann", N), re = new Float64Array(N), im = new Float64Array(N), pw = new Float64Array(N / 2 + 1);
  let sum = 0;
  for (let i = 0; i < N; i++) sum += win[i]!;
  // amplitude A at a bin → |X| = A·Σw/2: scale so a full-scale sine reads 0 dB
  const norm = 20 * Math.log10(2 / sum), buf = new Float32Array(N), freqs = new Float32Array(N / 2 + 1);
  for (let k = 0; k <= N / 2; k++) freqs[k] = k * sampleRate / N;
  let fill = 0;
  return {
    freqs, fft: N, hop,
    push(x) {
      const out: Float32Array[] = [];
      let i = 0;
      while (i < x.length) {
        const k = Math.min(N - fill, x.length - i);
        buf.set(x.subarray(i, i + k), fill); fill += k; i += k;
        if (fill === N) {
          powerSpectrum(buf, 0, win, re, im, pw);
          const f = new Float32Array(N / 2 + 1);
          for (let b = 0; b <= N / 2; b++) f[b] = Math.max(-160, 10 * Math.log10(pw[b]! + 1e-30) + norm);
          out.push(f);
          buf.copyWithin(0, hop); fill = N - hop;
        }
      }
      return out;
    },
    reset() { fill = 0; },
  };
}

/** Spectrogram of a whole signal (a signal shorter than one frame gives one zero-padded frame). @tr Bir sinyalin spektrogramı. */
export function spectrogram(mono: Float32Array, sampleRate: number, o: SpectrogramOptions = {}): Spectrogram {
  const s = spectrogramStream(sampleRate, o);
  let frames = s.push(mono);
  if (!frames.length) { const pad = new Float32Array(s.fft); pad.set(mono); s.reset(); frames = s.push(pad); }
  const times = new Float32Array(frames.length);
  for (let i = 0; i < frames.length; i++) times[i] = (i * s.hop + s.fft / 2) / sampleRate;
  return { frames, freqs: s.freqs, times, fft: s.fft, hop: s.hop };
}
