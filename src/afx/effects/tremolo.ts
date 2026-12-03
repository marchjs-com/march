// Tremolo: volume pulsing with an LFO (sine, triangle or soft square), the gain swinging between 1 and 1 − depth.
// The right channel's LFO runs `spread` degrees ahead: 180° turns it into a side-to-side throb.
import { defineAudioEffect, glide } from "../effect.ts";
import { lfoPair, release, channels, LFO_SHAPES, type LfoShape } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

export const tremolo = defineAudioEffect({
  type: "tremolo",
  label: "Tremolo",
  group: "modulation",
  desc: "Pulsing volume, from a soft shimmer to a choppy beat.",
  defaults: { rate: 5, depth: 0.5, shape: "sine" as LfoShape, spread: 0 },
  params: {
    rate: { min: 0.1, max: 20, step: 0.05, unit: "Hz", log: true },
    depth: { min: 0, max: 1, step: 0.01 },
    shape: { kind: "choice", options: LFO_SHAPES, labels: ["Sine", "Triangle", "Soft square"] },
    spread: { min: 0, max: 180, step: 1, unit: "°", label: "Stereo phase" },
  },
  identity: (p) => p.depth <= 0,
  create(ctx, p) {
    const input = channels(ctx, 2), split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
    const amp = [ctx.createGain(), ctx.createGain()] as const, depth = [ctx.createGain(), ctx.createGain()] as const;
    const pair = lfoPair(ctx, p.shape, p.spread, p.rate);
    input.connect(split);
    for (let c = 0; c < 2; c++) { split.connect(amp[c]!, c); amp[c]!.connect(merge, 0, c); pair.lfos[c]!.connect(depth[c]!); depth[c]!.connect(amp[c]!.gain); }
    const set = (q: typeof p, r = 0): void => {
      const d = clamp(q.depth, 0, 1);
      for (let c = 0; c < 2; c++) { glide(amp[c]!.gain, 1 - d / 2, ctx, r); glide(depth[c]!.gain, d / 2, ctx, r); }
      pair.rate(q.rate, r);
      pair.shape(q.shape, q.spread);
    };
    set(p);
    return { input, output: merge, set, dispose: () => release(...pair.lfos, input, split, merge, ...amp, ...depth) };
  },
});
