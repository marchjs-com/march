// Loop slicer (beat repeat / stutter): the worklet keeps the last 8 seconds in a ring buffer; "hold" captures the last
// N beats (1/16 … 4 at the tempo) and loops them until released. While holding, a shorter length rolls the same loop
// tighter (the classic 1/4 → 1/8 → 1/16 stutter); a longer one recaptures. Seamless: the loop's end crossfades into the
// sound that came just before its start (captured too), entering and leaving the loop crossfade with the live input.
import { defineAudioEffect } from "../effect.ts";
import { workletNode } from "../worklet.ts";

export interface LoopSlicerParams { beats: string; hold: boolean; bpm: number; fade: number }
interface SliceState {
  C: number; cap: number; FM: number; ring: Float32Array[]; loop: Float32Array[]; w: number; have: number;
  on: boolean; len: number; got: number; F: number; pos: number; mix: number;
}

/** Beat lengths offered. @tr Sunulan vuruş uzunlukları. */
export const SLICE_BEATS = ["1/16", "1/8", "1/4", "1/2", "1", "2", "4"] as const;

/** One block of the loop slicer (state in `st`, start with {}). Self-contained: the worklet runs this code. */
export function sliceDsp(ins: readonly Float32Array[], outs: Float32Array[], n: number, p: LoopSlicerParams, st: Partial<SliceState>, sr: number): void {
  const C = outs.length;
  if (st.C !== C || !st.ring) {
    const FM = Math.ceil(sr * 0.02) + 1, cap = Math.ceil(sr * 8) + FM;
    st.C = C; st.cap = cap; st.FM = FM; st.ring = []; st.loop = []; st.w = 0; st.have = 0;
    st.on = false; st.len = 0; st.got = 0; st.F = 1; st.pos = 0; st.mix = 0;
    for (let c = 0; c < C; c++) { st.ring.push(new Float32Array(cap)); st.loop.push(new Float32Array(cap)); }
  }
  const s = st as SliceState, cap = s.cap;
  const parts = String(p.beats).split("/"), beats = parts.length === 2 ? Number(parts[0]) / Number(parts[1]) : Number(parts[0]);
  const want = Math.max(16, Math.round((Number.isFinite(beats) && beats > 0 ? beats : 1) * 60 / Math.max(20, p.bpm) * sr));
  const capture = (L: number): void => {
    const F = Math.max(1, Math.min(s.FM - 1, Math.round(Math.max(0, p.fade) * sr / 1000), L >> 1));
    L = Math.min(L, s.have - F, cap - s.FM);
    if (L < 16) return;
    const from = (s.w - L - F + 2 * cap) % cap;
    for (let c = 0; c < C; c++) {
      const r = s.ring[c]!, d = s.loop[c]!;
      for (let j = 0; j < L + F; j++) d[j] = r[(from + j) % cap]!;
    }
    s.len = L; s.got = L; s.F = F; s.pos = 0; s.on = true;
  };
  if (p.hold && !s.on) capture(want);
  else if (p.hold && s.on && want !== s.len) {
    if (want <= s.got) { s.len = Math.max(want, 2 * s.F); s.pos %= s.len; } else capture(want);
  } else if (!p.hold) s.on = false;
  const F = s.F, step = 1 / Math.max(1, F);
  let w = s.w, pos = s.pos, mix = s.mix;
  const len = s.len, on = s.on;
  for (let i = 0; i < n; i++) {
    mix = on ? Math.min(1, mix + step) : Math.max(0, mix - step);
    const edge = pos - (len - F);
    for (let c = 0; c < C; c++) {
      const x = (ins[c] ?? ins[0])?.[i] ?? 0;
      s.ring[c]![w] = x;
      let y = x;
      if (mix > 0 && len > 0) {
        const d = s.loop[c]!;
        let v = d[F + pos]!;
        // the last F samples crossfade into the pre-roll, which runs straight into the loop's first sample
        if (edge >= 0) { const a = edge / F; v = v * (1 - a) + d[edge]! * a; }
        y = x * (1 - mix) + v * mix;
      }
      outs[c]![i] = y;
    }
    w = w + 1 === cap ? 0 : w + 1;
    if (mix > 0 && len > 0) pos = pos + 1 >= len ? 0 : pos + 1;
  }
  if (!on && mix === 0) pos = 0;
  s.w = w; s.pos = pos; s.mix = mix; s.have = Math.min(cap, s.have + n);
}

const PROC = `class extends AudioWorkletProcessor {
  constructor(o) { super(); this.p = o.processorOptions.p; this.s = {}; this.port.onmessage = (e) => { this.p = e.data; }; }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!o || !o.length) return true;
    sliceDsp(i && i.length ? i : [new Float32Array(o[0].length)], o, o[0].length, this.p, this.s, sampleRate);
    return true;
  }
}`;

export const loopSlicer = defineAudioEffect<LoopSlicerParams>({
  type: "loop-slicer",
  label: "Loop slicer",
  group: "music",
  desc: "Holds and repeats the last beats: loops and stutters in time.",
  defaults: { beats: "1", hold: false, bpm: 120, fade: 4 },
  params: {
    beats: { kind: "choice", options: SLICE_BEATS, labels: ["1/16", "1/8", "1/4", "1/2", "1 beat", "2 beats", "4 beats"] },
    hold: { kind: "bool", label: "Hold" },
    bpm: { min: 40, max: 240, step: 0.1, unit: "BPM" },
    fade: { min: 0, max: 20, step: 0.5, unit: "ms" },
  },
  create: async (ctx, p) => {
    const n = await workletNode(ctx, "m-loop-slicer", { sliceDsp }, PROC,
      { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
    return { input: n, output: n, set: (q) => n.port.postMessage(q), dispose: () => n.disconnect() };
  },
});
