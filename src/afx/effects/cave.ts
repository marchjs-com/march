// Cave: a big stone space — strong early reflections and a long, dark tail (a generated impulse response from
// reverb.ts, then a low-pass), blended with the dry voice.
import { defineAudioEffect, glide } from "../effect.ts";
import { release } from "../lfo.ts";
import { impulseBuffer } from "./reverb.ts";
import { biquad } from "./tone-kit.ts";
import { clamp } from "../../core/util.ts";

export const cave = defineAudioEffect({
  type: "cave",
  label: "Cave",
  group: "voice",
  desc: "Echoing from deep inside a cavern.",
  defaults: { size: 0.8, decay: 3.5, darkness: 0.6, wet: 0.55 },
  params: {
    size: { min: 0, max: 1, step: 0.01 },
    decay: { min: 1, max: 8, step: 0.1, unit: "s" },
    darkness: { min: 0, max: 1, step: 0.01 },
    wet: { min: 0, max: 1, step: 0.01 },
  },
  tail: (p) => p.decay + p.size * 0.08,
  create(ctx, p) {
    const input = ctx.createGain(), dry = ctx.createGain(), pre = ctx.createDelay(0.2), conv = ctx.createConvolver(), lp = biquad(ctx, "lowpass", 4000, -3.01), wet = ctx.createGain(), out = ctx.createGain();
    input.connect(dry); dry.connect(out);
    input.connect(pre); pre.connect(conv); conv.connect(lp); lp.connect(wet); wet.connect(out);
    let key = "", timer: ReturnType<typeof setTimeout> | undefined;
    const build = (q: typeof p): void => { conv.buffer = impulseBuffer(ctx, { space: "cathedral", decay: q.decay, size: q.size, damping: 0.25, early: 0.95, width: 0.85, seed: 11 }); };
    const set = (q: typeof p, r = 0): void => {
      const k = `${q.size}|${q.decay}`;
      if (k !== key) {
        // a dragged slider regenerates the IR once it rests; the first build and offline renders are immediate
        const first = !key;
        key = k;
        if (timer !== undefined) clearTimeout(timer);
        if (first || "startRendering" in ctx || typeof setTimeout !== "function") build(q);
        else timer = setTimeout(() => { timer = undefined; build(q); }, 150);
      }
      glide(pre.delayTime, 0.01 + 0.07 * q.size, ctx, r);
      glide(lp.frequency, 9000 * Math.pow(0.12, clamp(q.darkness, 0, 1)), ctx, r);
      glide(dry.gain, Math.cos((q.wet * Math.PI) / 2), ctx, r);
      glide(wet.gain, Math.sin((q.wet * Math.PI) / 2) * 0.7, ctx, r);
    };
    set(p);
    return { input, output: out, set, dispose: () => { if (timer !== undefined) clearTimeout(timer); release(input, dry, pre, conv, lp, wet, out); } };
  },
});
