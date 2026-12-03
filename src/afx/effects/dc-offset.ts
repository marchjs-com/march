// DC offset removal: a one-pole high-pass at a few Hz (the browser's IIRFilter), unity gain above it. An IIR filter's
// coefficients are fixed, so a new cutoff builds a new filter and crossfades to it.
import { defineAudioEffect, glide } from "../effect.ts";

export interface DcOffsetParams { frequency: number }

/** IIR coefficients of the one-pole high-pass: H(z) = g(1 − z⁻¹) / (1 − a z⁻¹), g = (1 + a) / 2. */
export function dcCoefs(freq: number, sr: number): { feedforward: number[]; feedback: number[] } {
  const a = Math.exp(-2 * Math.PI * Math.max(0.5, freq) / sr), g = (1 + a) / 2;
  return { feedforward: [g, -g], feedback: [1, -a] };
}

export const dcOffset = defineAudioEffect<DcOffsetParams>({
  type: "dc-offset",
  label: "DC offset removal",
  group: "repair",
  desc: "Removes a constant offset (DC) from the signal.",
  defaults: { frequency: 7 },
  params: { frequency: { min: 5, max: 10, step: 0.5, unit: "Hz" } },
  create(ctx, p) {
    const input = ctx.createGain(), output = ctx.createGain();
    const branch = (f: number, start: number): { iir: IIRFilterNode; fade: GainNode; f: number } => {
      const c = dcCoefs(f, ctx.sampleRate), iir = ctx.createIIRFilter(c.feedforward, c.feedback), fade = ctx.createGain();
      fade.gain.value = start;
      input.connect(iir); iir.connect(fade); fade.connect(output);
      return { iir, fade, f };
    };
    const drop = (b: { iir: IIRFilterNode; fade: GainNode }): void => {
      try { input.disconnect(b.iir); } catch { /* gone */ }
      b.iir.disconnect(); b.fade.disconnect();
    };
    let cur = branch(p.frequency, 1);
    const timers = new Map<ReturnType<typeof setTimeout>, () => void>();
    return {
      input, output,
      set(q, r = 0) {
        if (q.frequency === cur.f) return;
        const prev = cur, x = Math.max(0.03, r);
        cur = branch(q.frequency, 0);
        glide(cur.fade.gain, 1, ctx, x); glide(prev.fade.gain, 0, ctx, x);
        const t = setTimeout(() => { timers.delete(t); drop(prev); }, x * 1000 + 40);
        timers.set(t, () => drop(prev));
      },
      dispose() {
        for (const [t, d] of timers) { clearTimeout(t); d(); }
        timers.clear(); drop(cur); input.disconnect(); output.disconnect();
      },
    };
  },
});
