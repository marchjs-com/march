// Phaser: a chain of 4–12 allpass filters per channel whose frequencies an LFO sweeps, mixed with the dry sound: the
// phase shifts cancel into notches that glide up and down. Resonance is the allpass Q (sharper notches; a feedback loop
// would need a delay in the cycle). The right LFO runs `spread` degrees ahead for a wide, swirling image.
import { defineAudioEffect, glide } from "../effect.ts";
import { lfoPair, release, channels, blend, type LfoShape } from "../lfo.ts";

const MAX_STAGES = 12;

export const phaser = defineAudioEffect({
  type: "phaser",
  label: "Phaser",
  group: "modulation",
  desc: "Swirling notches that sweep through the sound.",
  defaults: { rate: 0.4, depth: 0.7, center: 800, stages: 6, resonance: 0.7, shape: "sine" as LfoShape, spread: 90, blend: 1 },
  params: {
    rate: { min: 0.02, max: 8, step: 0.01, unit: "Hz", log: true },
    depth: { min: 0, max: 1, step: 0.01 },
    center: { min: 100, max: 4000, step: 10, unit: "Hz", log: true },
    stages: { min: 4, max: MAX_STAGES, step: 2 },
    resonance: { min: 0.1, max: 8, step: 0.05, log: true },
    shape: { kind: "choice", options: ["sine", "triangle"], labels: ["Sine", "Triangle"] },
    spread: { min: 0, max: 180, step: 1, unit: "°", label: "Stereo phase" },
    blend: { min: 0, max: 1, step: 0.01, label: "Wet blend" },
  },
  identity: (p) => p.blend <= 0,
  create(ctx, p) {
    const input = channels(ctx, 2), output = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain();
    const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
    const pair = lfoPair(ctx, p.shape, p.spread, p.rate), lfos = pair.lfos;
    const depth = [ctx.createGain(), ctx.createGain()] as const;
    const stages = [0, 1].map(() => Array.from({ length: MAX_STAGES }, () => { const f = ctx.createBiquadFilter(); f.type = "allpass"; return f; }));
    input.connect(dry); dry.connect(output); input.connect(split); merge.connect(wet); wet.connect(output);
    for (let c = 0; c < 2; c++) { lfos[c]!.connect(depth[c]!); for (const f of stages[c]!) depth[c]!.connect(f.frequency); }
    let n = 0;
    const wire = (count: number): void => {
      for (let c = 0; c < 2; c++) {
        try { split.disconnect(stages[c]![0]!); } catch { /* first wiring */ }
        for (const f of stages[c]!) { try { f.disconnect(); } catch { /* idle */ } }
        let prev: AudioNode | null = null;
        for (let i = 0; i < count; i++) { const f = stages[c]![i]!; if (prev) prev.connect(f); else split.connect(f, c); prev = f; }
        prev!.connect(merge, 0, c);
      }
      n = count;
    };
    const set = (q: typeof p, r = 0): void => {
      const count = Math.max(4, Math.min(MAX_STAGES, Math.round(q.stages / 2) * 2));
      if (count !== n) wire(count);
      // sweep center × (1 ± 0.9·depth): stays above 0 Hz at full depth
      for (let c = 0; c < 2; c++) {
        for (const f of stages[c]!) { glide(f.frequency, q.center, ctx, r); glide(f.Q, q.resonance, ctx, r); }
        glide(depth[c]!.gain, q.center * 0.9 * q.depth, ctx, r);
      }
      pair.rate(q.rate, r);
      pair.shape(q.shape, q.spread);
      blend(ctx, dry, wet, q.blend, r);
    };
    set(p);
    return { input, output, set, dispose: () => release(...lfos, input, output, dry, wet, split, merge, ...depth, ...stages.flat()) };
  },
});
