// Stereo image (multiband width): the sound is split into lows, mids and highs (Linkwitz-Riley, sums flat) and each
// band gets its own stereo width (the stereo-width effect, mid/side): typically narrower lows (tight, mono-safe bass),
// slightly wider mids, wider highs (air). All widths 1: unchanged.
import { defineAudioEffect, type EffectNode } from "../effect.ts";
import { lr4Bands } from "../crossover.ts";
import { release } from "../lfo.ts";
import { stereoWidth } from "./stereo-width.ts";

export interface StereoImageParams { low: number; mid: number; high: number; lowFreq: number; highFreq: number }
type WidthNode = EffectNode<{ width: number; bassMono: number }>;

export const stereoImage = defineAudioEffect<StereoImageParams>({
  type: "stereo-image",
  label: "Stereo image",
  group: "mastering",
  desc: "Sets the stereo width of lows, mids and highs separately.",
  defaults: { low: 0.6, mid: 1.1, high: 1.3, lowFreq: 250, highFreq: 4000 },
  params: {
    low: { min: 0, max: 2, step: 0.01, label: "Low width" },
    mid: { min: 0, max: 2, step: 0.01, label: "Mid width" },
    high: { min: 0, max: 2, step: 0.01, label: "High width" },
    lowFreq: { min: 60, max: 1000, step: 5, unit: "Hz", log: true, label: "Low / mid" },
    highFreq: { min: 1500, max: 12000, step: 50, unit: "Hz", log: true, label: "Mid / high" },
  },
  identity: (p) => p.low === 1 && p.mid === 1 && p.high === 1,
  create(ctx, p) {
    const freqs = (q: StereoImageParams): number[] => [q.lowFreq, Math.max(q.lowFreq * 1.5, q.highFreq)];
    const xo = lr4Bands(ctx, freqs(p)), output = ctx.createGain();
    const widths = (q: StereoImageParams): number[] => [q.low, q.mid, q.high];
    const ws = xo.bands.map((b, i) => {
      const w = stereoWidth.def.create(ctx, { width: widths(p)[i]!, bassMono: 0 }) as WidthNode;
      b.connect(w.input); w.output.connect(output);
      return w;
    });
    return {
      input: xo.input, output,
      set(q, r = 0) {
        xo.set(freqs(q), r);
        ws.forEach((w, i) => w.set({ width: widths(q)[i]!, bassMono: 0 }, r));
      },
      dispose: () => { for (const w of ws) w.dispose(); xo.dispose(); release(output); },
    };
  },
});
