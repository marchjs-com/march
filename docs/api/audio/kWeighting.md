`kWeighting(rate)` returns the two filters that make a loudness meter "hear" like a person. Raw signal power does not
match perceived loudness: ears are less sensitive to very low frequencies and a bit more sensitive to highs. ITU-R
BS.1770, the standard behind LUFS, fixes this by passing the signal through a high shelf and then a high-pass filter
(the "K-weighting") before measuring. This function computes the coefficients of those two filters for any sample rate.
It is a building block of `loudness()`; in app code use `loudness(source)` and read its signals.

## When to use

- You K-weight samples yourself: inside an `AudioWorklet`, in a Web Worker, or on an offline buffer (a file you
  decoded), and want the same filter `loudness()` uses.
- You need loudness of a live source: use `loudness` instead.

## How it works

The standard publishes its filters for 48 kHz only. `kWeighting` re-derives them for any `rate` from their analogue
prototypes (the same approach libebur128 takes): stage 1 is a high shelf of about +4 dB above roughly 1.5 kHz (it models
the head), stage 2 is the RLB high-pass at about 38 Hz. Each stage is a biquad given as `[b0, b1, b2, a1, a2]` with
`a0` normalised to 1. At 48 kHz the numbers match the standard's table. Computing them is cheap, but compute once per
sample rate and keep them.

## Parameters

- `rate` — the sample rate in Hz (for example 44100 or 48000).

## Returns

`[shelf, highPass]`, each a 5-number array `[b0, b1, b2, a1, a2]`. Apply the shelf first, then the high-pass, in
direct form I:

`y[n] = b0·x[n] + b1·x[n−1] + b2·x[n−2] − a1·y[n−1] − a2·y[n−2]`

## Example

```ts
import { kWeighting, lufs } from "march/audio";

// K-weight a block of mono samples and read its loudness
function blockLoudness(x: Float32Array, rate: number): number {
  const [shelf, high] = kWeighting(rate);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, w1 = 0, w2 = 0, sum = 0;
  for (const v of x) {
    const y = shelf[0]! * v + shelf[1]! * x1 + shelf[2]! * x2 - shelf[3]! * y1 - shelf[4]! * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    const z = high[0]! * y + high[1]! * z1 + high[2]! * z2 - high[3]! * w1 - high[4]! * w2;
    z2 = z1; z1 = y; w2 = w1; w1 = z;
    sum += z * z;
  }
  return lufs(sum / x.length);   // mono: one channel's mean square
}
```

## Common mistakes

- Applying the stages in the wrong order or skipping one: the reading is no longer LUFS.
- Using the 48 kHz numbers from the standard for a 44.1 kHz signal: pass the real `rate`.
- Starting the measurement at the first sample: filters need a moment to settle; `loudness()` ignores the first quarter
  of each window for that reason.
