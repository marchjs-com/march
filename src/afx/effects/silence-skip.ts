// Silence skip: a detector, the sound itself passes through untouched. Every 10 ms the level (RMS, dBFS, loudest
// channel) is compared with `threshold`; quiet for `minSilence` seconds or more is a silent span. The effect posts
// { silent } whenever that changes, so a player can hurry through the pauses:
//
//   const node = chain.node("skip") as SilenceSkipNode;              // or the node silenceSkip.def.create returned
//   const off = node.subscribe((silent) => { media.playbackRate = silent ? 2.5 : 1; });
//
// (live detection only knows a pause once `minSilence` has passed, so a live player speeds up rather than seeks). With
// the whole file at hand, `silenceSpans(buffer)` finds every pause first: seek over them (`media.currentTime = end`)
// when playback reaches `start`, or cut them out of an export.
import { defineAudioEffect, type EffectNode } from "../effect.ts";
import { workletNode } from "../worklet.ts";

/** A silent stretch, in seconds from the start (end Infinity while it lasts). @tr Sessiz bir aralık, saniye. */
export interface SilenceSpan { start: number; end: number }
/** A running silence detector. @tr Çalışan bir sessizlik algılayıcı. */
export interface SilenceDetector {
  /** Feed a block (right omitted: mono); true when the silent state changed. */
  push(left: Float32Array, right?: Float32Array): boolean;
  /** Inside a silent span now? */
  silent(): boolean;
  /** Every span found so far (the last one open while it lasts). */
  spans(): SilenceSpan[];
  /** Seconds fed so far. */
  time(): number;
}
export interface SilenceOptions { threshold?: number | undefined; minSilence?: number | undefined; sampleRate?: number | undefined }

/**
 * A silence detector: quiet under `threshold` dBFS (RMS, default −45) for at least `minSilence` seconds (default 0.5)
 * is a silent span; it starts where the quiet began and ends when sound returns. Pure, self-contained.
 * @tr Bir sessizlik algılayıcı.
 */
export function silenceDetector(o: SilenceOptions = {}): SilenceDetector {
  const sr = o.sampleRate ?? 48000, thr = Math.pow(10, (o.threshold ?? -45) / 10), min = Math.max(0, o.minSilence ?? 0.5);
  const W = Math.max(1, Math.round(sr / 100)), list: SilenceSpan[] = [];
  let acc0 = 0, acc1 = 0, k = 0, total = 0, quiet = -1, on = false;
  return {
    push(left, right) {
      let changed = false;
      for (let i = 0; i < left.length; i++) {
        const a = left[i]!, b = right ? right[i]! : 0;
        acc0 += a * a; acc1 += b * b;
        if (++k < W) continue;
        const t0 = (total + i + 1 - W) / sr, ms = Math.max(acc0, acc1) / W;
        acc0 = 0; acc1 = 0; k = 0;
        if (ms < thr) {
          if (quiet < 0) quiet = t0;
          if (!on && t0 + W / sr - quiet >= min - 1e-9) { on = true; changed = true; list.push({ start: quiet, end: Infinity }); }
        } else {
          quiet = -1;
          if (on) { on = false; changed = true; list[list.length - 1]!.end = t0; }
        }
      }
      total += left.length;
      return changed;
    },
    silent: () => on,
    spans: () => list.map((s) => ({ ...s })),
    time: () => total / sr,
  };
}

/** Every silent span of a whole buffer (closed at its end). @tr Bütün bir arabelleğin sessiz aralıkları. */
export function silenceSpans(buffer: { numberOfChannels: number; sampleRate: number; getChannelData(c: number): Float32Array }, o: Omit<SilenceOptions, "sampleRate"> = {}): SilenceSpan[] {
  const d = silenceDetector({ ...o, sampleRate: buffer.sampleRate });
  d.push(buffer.getChannelData(0), buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : undefined);
  const end = d.time();
  return d.spans().map((s) => ({ start: s.start, end: Math.min(s.end, end) }));
}

export interface SilenceSkipParams { threshold: number; minSilence: number }

const PROC = `class extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.p = o.processorOptions.p; this.d = silenceDetector({ ...this.p, sampleRate });
    this.port.onmessage = (e) => { this.p = e.data; const was = this.d.silent(); this.d = silenceDetector({ ...this.p, sampleRate }); if (was) this.port.postMessage({ silent: false, time: this.t / sampleRate }); };
    this.t = 0;
  }
  process(ins, outs) {
    const i = ins[0], o = outs[0];
    if (!o || !o.length) return true;
    for (let c = 0; c < o.length; c++) { const x = i && (i[c] || i[0]); if (x) o[c].set(x); else o[c].fill(0); }
    this.t += o[0].length;
    if (i && i.length && this.d.push(i[0], i[1])) this.port.postMessage({ silent: this.d.silent(), time: this.t / sampleRate });
    return true;
  }
}`;

/** The silence-skip node: read() → { silent }, subscribe(fn) → unsubscribe. @tr Sessizlik atlama düğümü. */
export type SilenceSkipNode = EffectNode<SilenceSkipParams> & { subscribe(fn: (silent: boolean) => void): () => void };

export const silenceSkip = defineAudioEffect<SilenceSkipParams>({
  type: "silence-skip",
  label: "Silence skip",
  group: "speech",
  desc: "Finds the pauses so a player can speed through them (the sound passes unchanged).",
  defaults: { threshold: -45, minSilence: 0.5 },
  params: {
    threshold: { min: -80, max: -20, step: 1, unit: "dBFS", label: "Silent below" },
    minSilence: { min: 0.1, max: 5, step: 0.05, unit: "s", label: "Shortest pause" },
  },
  identity: () => false,
  async create(ctx, p): Promise<SilenceSkipNode> {
    const n = await workletNode(ctx, "m-silence-skip", { silenceDetector }, PROC,
      { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { p } });
    let silent = false, since = 0;
    const subs = new Set<(silent: boolean) => void>();
    n.port.onmessage = (e: MessageEvent<{ silent: boolean; time: number }>) => {
      silent = e.data.silent; since = e.data.time;
      for (const f of subs) f(silent);
    };
    return {
      input: n, output: n,
      set: (q) => n.port.postMessage(q),
      read: () => ({ silent, since }),
      subscribe: (f) => { subs.add(f); return () => { subs.delete(f); }; },
      dispose: () => { subs.clear(); n.port.onmessage = null; n.disconnect(); },
    };
  },
});
