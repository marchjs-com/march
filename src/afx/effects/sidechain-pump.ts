// Sidechain pump: the classic "breathing" duck on every beat without a sidechain cable. A looping AudioBufferSource
// plays one period of the duck curve (0 = open, 1 = fully ducked) into a gain's AudioParam through a −depth gain:
// gain = 1 − depth·curve. Tempo changes glide the loop's playbackRate (sample-accurate, on the audio clock); a new
// shape or note value restarts the loop at the same phase. Mode "trigger": no loop; `pumpTrigger(node, time)` fires one
// duck (from a sequencer, a detected kick, a MIDI note…).
import { defineAudioEffect, glide, gainToDb, type EffectNode } from "../effect.ts";
import { noteSeconds, release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

/** Duck curve shapes. @tr Bastırma eğrisi biçimleri. */
export type PumpShape = "exp" | "linear" | "smooth" | "hard";
export interface PumpParams { bpm: number; rate: string; depth: number; shape: PumpShape; release: number; mode: "tempo" | "trigger" }

/**
 * One period of the duck amount (0 open … 1 ducked), n samples: a short attack (`attack` fraction), then back to open
 * over the `release` fraction of the period in the given shape. Pure. @tr Bir periyotluk bastırma eğrisi.
 */
export function pumpCurve(shape: PumpShape, release: number, n: number, attack = 0.01): Float32Array<ArrayBuffer> {
  const c = new Float32Array(Math.max(1, n)), a = clamp(attack, 1e-4, 0.2), r = clamp(release, 0.02, 1 - a), E = Math.exp(-5);
  for (let i = 0; i < c.length; i++) {
    const x = i / c.length;
    if (x < a) { c[i] = x / a; continue; }
    const u = (x - a) / r;
    c[i] = u >= 1 ? 0
      : shape === "linear" ? 1 - u
        : shape === "smooth" ? 0.5 * (1 + Math.cos(Math.PI * u))
          : shape === "hard" ? (u < 0.85 ? 1 : (1 - u) / 0.15)
            : (Math.exp(-5 * u) - E) / (1 - E);
  }
  return c;
}

const triggers = new WeakMap<object, (time?: number) => void>();
/** Fire one duck now or at an audio-clock time (mode "trigger"). @tr Bir bastırma tetikle. */
export function pumpTrigger(node: EffectNode<PumpParams>, time?: number): void { triggers.get(node)?.(time); }

export const sidechainPump = defineAudioEffect<PumpParams>({
  type: "sidechain-pump",
  label: "Sidechain pump",
  group: "music",
  desc: "Ducks the sound on every beat, the pumping dance-music feel.",
  defaults: { bpm: 120, rate: "1/4", depth: 0.7, shape: "exp", release: 0.6, mode: "tempo" },
  params: {
    bpm: { min: 40, max: 240, step: 0.1, unit: "BPM" },
    rate: { kind: "choice", options: ["1/1", "1/2", "1/4", "1/8", "1/16", "1/4d", "1/8t"] },
    depth: { min: 0, max: 1, step: 0.01 },
    shape: { kind: "choice", options: ["exp", "linear", "smooth", "hard"], labels: ["Exponential", "Linear", "Smooth", "Hard"] },
    release: { min: 0.05, max: 1, step: 0.01, label: "Release (of the period)" },
    mode: { kind: "choice", options: ["tempo", "trigger"], labels: ["Tempo", "Trigger"] },
  },
  identity: (p) => p.depth <= 0,
  create(ctx, p) {
    const vca = ctx.createGain(), amt = ctx.createGain();
    vca.gain.value = 1; amt.gain.value = -p.depth;
    amt.connect(vca.gain);
    let cur = p, src: AudioBufferSourceNode | null = null, curve = new Float32Array(1), period = 0.5, made = 0.5;
    // phase anchor: phase φ0 at audio time t0, advancing 1 per `period`
    let t0 = ctx.currentTime, ph0 = 0;
    const phase = (t: number): number => { const v = ph0 + (t - t0) / period; return v - Math.floor(v); };
    const buffer = (q: PumpParams): AudioBuffer => {
      made = noteSeconds(q.bpm, q.rate);
      const n = Math.max(2, Math.round(made * ctx.sampleRate));
      curve = pumpCurve(q.shape, q.release, n, 0.003 / made);
      const b = ctx.createBuffer(1, n, ctx.sampleRate);
      b.copyToChannel(curve, 0);
      return b;
    };
    const stop = (): void => { if (src) { release(src); src = null; } };
    const loop = (q: PumpParams): void => {
      const now = ctx.currentTime, at = src ? phase(now) : 0;
      stop();
      const s = ctx.createBufferSource();
      s.buffer = buffer(q); s.loop = true;
      s.connect(amt);
      s.start(now, at * made);
      src = s; period = made; t0 = now; ph0 = at;
    };
    const oneShot = (q: PumpParams, time?: number): void => {
      const t = Math.max(ctx.currentTime, time ?? ctx.currentTime);
      if (src) { try { src.stop(t); } catch { /* stopped */ } }
      const s = ctx.createBufferSource();
      s.buffer = buffer(q);
      s.connect(amt);
      s.start(t);
      src = s;
    };
    const set = (q: PumpParams, r = 0): void => {
      glide(amt.gain, -clamp(q.depth, 0, 1), ctx, r);
      if (q.mode === "trigger") { if (cur.mode !== "trigger") stop(); cur = q; return; }
      if (!src || cur.mode !== "tempo" || q.rate !== cur.rate || q.shape !== cur.shape || q.release !== cur.release) { cur = q; loop(q); return; }
      if (q.bpm !== cur.bpm) {
        const now = ctx.currentTime;
        ph0 = phase(now); t0 = now; period = noteSeconds(q.bpm, q.rate);
        glide(src.playbackRate, made / period, ctx, r);
      }
      cur = q;
    };
    if (p.mode === "tempo") loop(p);
    const node: EffectNode<PumpParams> = {
      input: vca, output: vca, set,
      reduction: () => (cur.mode === "tempo" && src ? gainToDb(1 - cur.depth * (curve[Math.floor(phase(ctx.currentTime) * curve.length)] ?? 0)) : 0),
      read: () => ({ phase: cur.mode === "tempo" ? phase(ctx.currentTime) : 0, period }),
      dispose: () => { triggers.delete(node); stop(); release(vca, amt); },
    };
    triggers.set(node, (time) => { if (cur.mode === "trigger") oneShot(cur, time); });
    return node;
  },
});
