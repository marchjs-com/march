// A small radix-2 FFT for the spectral audio effects (noise reduction, dereverb, breath control). Self-contained: the
// worklets embed it through the helpers map (workletNode) and hand it to their cores as an argument.

/** Arrays the FFT works on. @tr FFT'nin çalıştığı diziler. */
export type FftArray = Float64Array | Float32Array;

/**
 * In-place complex FFT of `re` / `im` (length a power of two). `inverse`: the inverse transform, divided by the length,
 * so fft(x) then fft(x, inverse) gives x back.
 * @tr Yerinde karmaşık FFT (uzunluk ikinin kuvveti); `inverse` ters dönüşüm.
 */
export function fft(re: FftArray, im: FftArray, inverse = false): void {
  const n = re.length;
  // bit-reversed order
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!; re[i] = re[j]!; re[j] = tr;
      const ti = im[i]!; im[i] = im[j]!; im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, ang = (inverse ? 2 : -2) * Math.PI / len;
    for (let k = 0; k < half; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      for (let i = k; i < n; i += len) {
        const j = i + half, xr = re[j]!, xi = im[j]!;
        const tr = xr * wr - xi * wi, ti = xr * wi + xi * wr;
        re[j] = re[i]! - tr; im[j] = im[i]! - ti;
        re[i] = re[i]! + tr; im[i] = im[i]! + ti;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] = re[i]! / n; im[i] = im[i]! / n; }
}
