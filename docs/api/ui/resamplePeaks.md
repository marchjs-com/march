`resamplePeaks(src, n, out?)` fits a list of peak heights of any length to exactly `n` bars. It splits the input
into `n` equal buckets and keeps the highest absolute value of each, so a short spike is never averaged away; when
there are fewer inputs than bars, inputs repeat. `Waveform` uses it on every draw to turn `peaks` (or the 1024 peaks
of a decoded file) into as many bars as fit its width. Call it yourself when you draw your own bars, build a small
sparkline of a sound, or want to store fewer numbers.

## Parameters

- `src` — the peaks: any array-like of numbers (`number[]`, `Float32Array`). Negative values count by their size
  (absolute value), so a raw waveform −1…1 works too.
- `n` — the number of bars wanted.
- `out` — optional `Float32Array` of length `n` to write into. Pass the same one on every frame to avoid creating
  garbage while drawing.

## Returns

The `Float32Array` of `n` values (the `out` you passed, or a new one), each clamped to 0–1. An empty `src` gives all
zeros.

## Example

```ts
import { resamplePeaks } from "march/ui";

const peaks = [0.1, 0.9, 0.2, 0.4, 0.05, 0.6];
resamplePeaks(peaks, 3);   // Float32Array [0.9, 0.4, 0.6]  (the highest of each pair)
resamplePeaks(peaks, 12);  // each input fills two bars

// drawing loop: reuse one buffer
const bars = new Float32Array(48);
function frame(ctx: CanvasRenderingContext2D, data: Float32Array) {
  resamplePeaks(data, bars.length, bars);
  bars.forEach((v, i) => ctx.fillRect(i * 4, 40 - v * 40, 3, v * 40));
}
```

## Common mistakes

- Expecting an average: it keeps the maximum per bucket on purpose, so the shape keeps its transients.
- Passing values above 1 and expecting them scaled: they are clamped to 1, not normalized. Normalize first if your
  data is not 0–1 (decodePeaks output already is).
