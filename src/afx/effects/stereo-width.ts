// Stereo width: mid/side. mid = (L + R)/2, side = (L − R)/2, out L = mid + w·side, R = mid − w·side (w 0 mono, 1 as is,
// 2 twice as wide). Bass mono: the side signal is high-passed (24 dB/oct) at `bassMono` Hz, so the lows stay centred
// (tight on speakers, safe for vinyl and mono club systems) while everything above widens.
import { defineAudioEffect, glide } from "../effect.ts";
import { channels, release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

/** The L/R matrix of a width (without bass mono): L' = ll·L + lr·R, R' = lr·L + ll·R. @tr Bir genişliğin L/R matrisi. */
export const widthMatrix = (w: number): { ll: number; lr: number } => ({ ll: (1 + w) / 2, lr: (1 - w) / 2 });

export const stereoWidth = defineAudioEffect({
  type: "stereo-width",
  label: "Stereo width",
  group: "space",
  desc: "Narrows the stereo image to mono or widens it, keeping the bass centred.",
  defaults: { width: 1.3, bassMono: 120 },
  params: {
    width: { min: 0, max: 2, step: 0.01, centered: true },
    bassMono: { min: 0, max: 500, step: 5, unit: "Hz", label: "Bass mono below" },
  },
  identity: (p) => p.width === 1 && p.bassMono <= 0,
  create(ctx, p) {
    const input = channels(ctx, 2), split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
    const mid = ctx.createGain(), side = ctx.createGain(), sideOut = ctx.createGain(), inv = ctx.createGain();
    const lm = ctx.createGain(), rm = ctx.createGain(), ls = ctx.createGain(), rs = ctx.createGain();
    const hp = [ctx.createBiquadFilter(), ctx.createBiquadFilter()] as const;
    lm.gain.value = 0.5; rm.gain.value = 0.5; ls.gain.value = 0.5; rs.gain.value = -0.5; inv.gain.value = -1;
    input.connect(split);
    split.connect(lm, 0); split.connect(rm, 1); split.connect(ls, 0); split.connect(rs, 1);
    lm.connect(mid); rm.connect(mid); ls.connect(side); rs.connect(side);
    for (const f of hp) { f.type = "highpass"; f.Q.value = Math.SQRT1_2; }
    side.connect(hp[0]); hp[0].connect(hp[1]); hp[1].connect(sideOut);
    mid.connect(merge, 0, 0); mid.connect(merge, 0, 1);
    sideOut.connect(merge, 0, 0); sideOut.connect(inv); inv.connect(merge, 0, 1);
    const set = (q: typeof p, r = 0): void => {
      glide(sideOut.gain, clamp(q.width, 0, 2), ctx, r);
      // 0 Hz = off: a 1 Hz high-pass passes everything audible
      for (const f of hp) glide(f.frequency, Math.max(1, q.bassMono), ctx, r);
    };
    set(p);
    return { input, output: merge, set, dispose: () => release(input, split, merge, mid, side, sideOut, inv, lm, rm, ls, rs, ...hp) };
  },
});
