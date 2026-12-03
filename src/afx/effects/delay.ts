// Delay: echoes with feedback and a high cut inside the loop (each repeat darker than the last). Modes: mono (one line,
// both sides), ping-pong (repeats bounce left / right), stereo (a line per side, the right one `spread` shorter). Time
// in ms or synced to a tempo (bpm + note value). Every mode is wired at once and chosen by gains, so switching glides.
// The output is the echoes only: the chain's `mix` blends them with the dry sound.
import { defineAudioEffect, glide } from "../effect.ts";
import { NOTE_VALUES, noteSeconds, channels, type NoteValue } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

type Mode = "mono" | "ping-pong" | "stereo";
const MAX = 4;

/** Delay time in seconds for the params (tempo-synced when `sync`), within 1 ms – 4 s. @tr Parametrelere göre gecikme süresi. */
export function delaySeconds(p: { time: number; sync: boolean; bpm: number; note: string }): number {
  const s = p.sync ? noteSeconds(p.bpm, p.note) : p.time / 1000;
  return clamp(s, 0.001, MAX);
}
/** Seconds until the repeats fall 60 dB (feedback per repeat). @tr Yinelemeler 60 dB düşene dek geçen süre. */
export function echoTail(seconds: number, feedback: number): number {
  const fb = Math.min(0.99, Math.abs(feedback));
  const repeats = fb < 1e-3 ? 0 : Math.log(1e-3) / Math.log(fb);
  return Math.min(60, seconds * (repeats + 1));
}

export const delay = defineAudioEffect({
  type: "delay",
  label: "Delay",
  group: "space",
  mix: 0.35,
  desc: "Echoes that repeat and fade, mono, ping-pong or stereo, free or in time with the tempo.",
  defaults: { mode: "ping-pong" as Mode, time: 375, sync: false, bpm: 120, note: "1/8d" as NoteValue, feedback: 0.4, highcut: 6000, spread: 0.25 },
  params: {
    mode: { kind: "choice", options: ["mono", "ping-pong", "stereo"], labels: ["Mono", "Ping-pong", "Stereo"] },
    time: { min: 1, max: 2000, step: 1, unit: "ms", log: true },
    sync: { kind: "bool", label: "Tempo sync" },
    bpm: { min: 30, max: 300, step: 1, unit: "bpm", label: "Tempo" },
    note: { kind: "choice", options: NOTE_VALUES, label: "Note value" },
    feedback: { min: 0, max: 0.95, step: 0.01 },
    highcut: { min: 500, max: 20000, step: 10, unit: "Hz", log: true, label: "High cut" },
    spread: { min: 0, max: 1, step: 0.01, label: "Stereo spread" },
  },
  tail: (p) => echoTail(delaySeconds(p), p.feedback),
  create(ctx, p) {
    const input = channels(ctx, 2), sum = channels(ctx, 1);
    const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2);
    const line = [ctx.createDelay(MAX), ctx.createDelay(MAX)] as const;
    const lp = [ctx.createBiquadFilter(), ctx.createBiquadFilter()] as const;
    const g = (): GainNode => { const n = ctx.createGain(); n.gain.value = 0; return n; };
    // routing gains: [sum→L, L→L, R→R], feedback [L→L, L→R, R→R, R→L], mono copy L→right output
    const inSum = g(), inL = g(), inR = g(), fLL = g(), fLR = g(), fRR = g(), fRL = g(), monoR = g();
    input.connect(sum); input.connect(split);
    sum.connect(inSum); inSum.connect(line[0]);
    split.connect(inL, 0); inL.connect(line[0]);
    split.connect(inR, 1); inR.connect(line[1]);
    for (let i = 0; i < 2; i++) { line[i]!.connect(lp[i]!); lp[i]!.type = "lowpass"; lp[i]!.Q.value = 0.5; lp[i]!.connect(merge, 0, i); }
    lp[0].connect(fLL); fLL.connect(line[0]); lp[0].connect(fLR); fLR.connect(line[1]);
    lp[1].connect(fRR); fRR.connect(line[1]); lp[1].connect(fRL); fRL.connect(line[0]);
    lp[0].connect(monoR); monoR.connect(merge, 0, 1);
    const set = (q: typeof p, r = 0): void => {
      const t = delaySeconds(q), fb = clamp(q.feedback, 0, 0.95);
      const m = q.mode === "mono" ? 0 : q.mode === "ping-pong" ? 1 : 2;
      glide(line[0].delayTime, t, ctx, r);
      glide(line[1].delayTime, m === 2 ? Math.max(0.001, t * (1 - 0.5 * q.spread)) : t, ctx, r);
      for (const f of lp) glide(f.frequency, q.highcut, ctx, r);
      glide(inSum.gain, m === 2 ? 0 : 1, ctx, r);
      glide(inL.gain, m === 2 ? 1 : 0, ctx, r);
      glide(inR.gain, m === 2 ? 1 : 0, ctx, r);
      glide(fLL.gain, m === 1 ? 0 : fb, ctx, r);
      glide(fRR.gain, m === 2 ? fb : 0, ctx, r);
      glide(fLR.gain, m === 1 ? fb : 0, ctx, r);
      glide(fRL.gain, m === 1 ? fb : 0, ctx, r);
      glide(monoR.gain, m === 0 ? 1 : 0, ctx, r);
    };
    set(p);
    return {
      input, output: merge, set,
      dispose: () => { for (const n of [input, sum, split, merge, ...line, ...lp, inSum, inL, inR, fLL, fLR, fRR, fRL, monoR]) { try { n.disconnect(); } catch { /* idle */ } } },
    };
  },
});
