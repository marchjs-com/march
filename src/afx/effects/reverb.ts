// Reverb: a ConvolverNode fed through a pre-delay, its impulse response generated here (seeded noise under an RT60
// envelope that gets darker as it decays, a space-shaped build-up and early reflections) or taken from the user's own
// IR file (`space: "own"`, `ir`: an AudioBuffer or the file's ArrayBuffer). Only shape changes rebuild the IR (debounced,
// cross-faded between two convolvers); pre-delay glides; the dry / wet blend is the chain's `mix`.
import { defineAudioEffect, glide } from "../effect.ts";
import { clamp } from "../../core/util.ts";

/** Generated spaces. @tr Üretilen mekânlar. */
export type ReverbSpace = "room" | "hall" | "cathedral" | "plate" | "spring";
/** Options of makeImpulse. @tr makeImpulse seçenekleri. */
export interface ImpulseOptions {
  space?: ReverbSpace | "own" | undefined;
  /** RT60 in seconds (time to fall 60 dB). */
  decay?: number | undefined;
  /** 0–1: spacing of the early reflections and build-up. */
  size?: number | undefined;
  /** 0–1: how fast the highs die away in the tail. */
  damping?: number | undefined;
  /** 0–1: decorrelation between left and right. */
  width?: number | undefined;
  /** 0–1: level of the early reflections. */
  early?: number | undefined;
  seed?: number | undefined;
}
/** A stereo impulse response. @tr Stereo dürtü yanıtı. */
export interface Impulse { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; sampleRate: number }

const SPACES: Record<ReverbSpace, { taps: number; erMs: number; build: number; damp: number; noise: number }> = {
  room: { taps: 10, erMs: 28, build: 0.004, damp: 1, noise: 1 },
  hall: { taps: 14, erMs: 70, build: 0.018, damp: 1, noise: 1 },
  cathedral: { taps: 18, erMs: 140, build: 0.05, damp: 1.2, noise: 1 },
  plate: { taps: 0, erMs: 0, build: 0.0015, damp: 0.5, noise: 1 },
  spring: { taps: 0, erMs: 0, build: 0.002, damp: 0.8, noise: 0.35 },
};

function mulberry(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** High cut that closes over time (one-pole, cutoff 18 kHz × e^(−4.5·damping·t/T)); `keep` holds the broadband energy
 *  (white-noise gain compensation) so damping darkens the tail without shortening it. */
function dampen(d: Float32Array<ArrayBuffer>, sr: number, damping: number, T: number, keep: boolean): void {
  if (damping <= 0) return;
  let y = 0, a = 1, g = 1;
  for (let i = 0; i < d.length; i++) {
    if ((i & 63) === 0) {
      const fc = Math.min(sr * 0.45, 18000 * Math.exp((-4.5 * damping * (i / sr)) / T));
      a = 1 - Math.exp((-2 * Math.PI * fc) / sr);
      g = keep ? Math.sqrt((2 - a) / a) : 1;
    }
    y += a * (d[i]! - y);
    d[i] = y * g;
  }
}

/** Generate a stereo impulse response (pure, deterministic for a seed): RT60 = `decay`. @tr Stereo dürtü yanıtı üret. */
export function makeImpulse(ctx: { sampleRate: number }, o: ImpulseOptions = {}): Impulse {
  const sr = ctx.sampleRate;
  const sp = SPACES[o.space && o.space !== "own" ? o.space : "hall"];
  const decay = Math.max(0.05, o.decay ?? 2), size = clamp01(o.size ?? 0.5), width = clamp01(o.width ?? 1);
  const damping = clamp01(o.damping ?? 0.4) * sp.damp, early = clamp01(o.early ?? 0.5);
  const scale = 0.4 + size * 1.2, build = sp.build * scale;
  const len = Math.ceil((decay + 0.05) * sr);
  const rnd = mulberry(o.seed ?? 1);
  const k = Math.log(1000) / decay; // amplitude e^(−kt): −60 dB at t = decay
  const L = new Float32Array(len), R = new Float32Array(len);
  const wn = 1 / Math.hypot(width, 1 - width);
  const gauss = (): number => (rnd() + rnd() + rnd() - 1.5) * 2;
  for (let i = 0; i < len; i++) {
    const t = i / sr, env = Math.exp(-k * t) * Math.min(1, t / build) * sp.noise;
    const a = gauss(), b = gauss();
    L[i] = a * env;
    R[i] = (width * b + (1 - width) * a) * wn * env;
  }
  dampen(L, sr, damping, decay, true);
  dampen(R, sr, damping, decay, true);
  if (o.space === "spring") {
    // the drip: a dispersive chirp (4 kHz → 400 Hz) repeating every round trip of the spring, under the same envelope
    const period = 0.025 + size * 0.05, cl = Math.floor(0.014 * sr), off = Math.round(width * 0.0007 * sr);
    for (let t0 = 0.004; t0 < decay; t0 += period) {
      const s0 = Math.floor(t0 * sr), amp = Math.exp(-k * t0) * 2.2;
      let ph = 0;
      for (let j = 0; j < cl && s0 + j + off < len; j++) {
        ph += (2 * Math.PI * 4000 * Math.pow(0.1, j / cl)) / sr;
        const v = amp * Math.sin(ph) * Math.sin((Math.PI * j) / cl) ** 2;
        L[s0 + j] = L[s0 + j]! + v;
        R[s0 + j + off] = R[s0 + j + off]! + v;
      }
    }
  }
  for (let i = 0; i < sp.taps; i++) {
    // early reflections: sparse taps spreading out over erMs × size, each side jittered by the width
    const base = (sp.erMs * scale) / 1000 * (0.08 + 0.92 * Math.pow((i + rnd() * 0.8) / sp.taps, 0.8));
    const amp = early * 2.5 * (1 - (0.5 * i) / sp.taps) * (rnd() < 0.5 ? -1 : 1);
    const tl = Math.floor(base * sr), tr = Math.floor((base + width * rnd() * 0.0015) * sr);
    if (tl < len) L[tl] = L[tl]! + amp;
    if (tr < len) R[tr] = R[tr]! + amp * (0.8 + 0.2 * rnd());
  }
  let peak = 1e-9;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(L[i]!), Math.abs(R[i]!));
  for (let i = 0; i < len; i++) { L[i] = L[i]! / peak; R[i] = R[i]! / peak; }
  return { left: L, right: R, sampleRate: sr };
}
const clamp01 = (v: number): number => clamp(v, 0, 1);

/** makeImpulse as an AudioBuffer. @tr makeImpulse'ın AudioBuffer hâli. */
export function impulseBuffer(ctx: BaseAudioContext, o: ImpulseOptions = {}): AudioBuffer {
  const ir = makeImpulse(ctx, o);
  const b = ctx.createBuffer(2, ir.left.length, ir.sampleRate);
  b.copyToChannel(ir.left, 0);
  b.copyToChannel(ir.right, 1);
  return b;
}

type Space = ReverbSpace | "own";
const SPACE_LIST: readonly Space[] = ["room", "hall", "cathedral", "plate", "spring", "own"];
const decoded = new WeakMap<ArrayBuffer, Promise<AudioBuffer>>();

export const reverb = defineAudioEffect({
  type: "reverb",
  label: "Reverb",
  group: "space",
  mix: 0.3,
  desc: "Places the sound in a room, hall, cathedral, plate or spring, or in your own impulse response.",
  defaults: { space: "hall" as Space, size: 0.6, decay: 2.2, predelay: 20, damping: 0.4, early: 0.5, width: 1, seed: 1, ir: null as AudioBuffer | ArrayBuffer | null },
  params: {
    space: { kind: "choice", options: SPACE_LIST, labels: ["Room", "Hall", "Cathedral", "Plate", "Spring", "Own IR"] },
    size: { min: 0, max: 1, step: 0.01 },
    decay: { min: 0.1, max: 12, step: 0.05, unit: "s", log: true },
    predelay: { min: 0, max: 250, step: 1, unit: "ms", label: "Pre-delay" },
    damping: { min: 0, max: 1, step: 0.01 },
    early: { min: 0, max: 1, step: 0.01, label: "Early reflections" },
    width: { min: 0, max: 1, step: 0.01 },
    seed: { min: 1, max: 99, step: 1, label: "Variation" },
    ir: { kind: "file", accept: "audio/*", label: "Impulse response" },
  },
  tail: (p) => (p.space === "own" && p.ir && "duration" in p.ir ? p.ir.duration : p.decay) + p.predelay / 1000,
  create(ctx, p) {
    const input = ctx.createGain(), pre = ctx.createDelay(1), out = ctx.createGain();
    const conv = [ctx.createConvolver(), ctx.createConvolver()] as const, gains = [ctx.createGain(), ctx.createGain()] as const;
    input.connect(pre);
    for (let i = 0; i < 2; i++) { pre.connect(conv[i]!); conv[i]!.connect(gains[i]!); gains[i]!.connect(out); }
    gains[1].gain.value = 0;
    let active = -1, key = "", token = 0, timer: ReturnType<typeof setTimeout> | undefined, disposed = false;

    const keyOf = (q: typeof p): string => q.space === "own" && q.ir ? `own|${q.damping}|${irId(q.ir)}` : [q.space, q.size, q.decay, q.damping, q.early, q.width, q.seed].join("|");
    const bufferFor = async (q: typeof p): Promise<AudioBuffer> => {
      if (q.space !== "own" || !q.ir) return impulseBuffer(ctx, { ...q, space: q.space === "own" ? "hall" : q.space });
      let b: AudioBuffer;
      if ("getChannelData" in q.ir) b = q.ir;
      else {
        const raw = q.ir;
        if (!decoded.has(raw)) decoded.set(raw, ctx.decodeAudioData(raw.slice(0)));
        b = await decoded.get(raw)!;
      }
      if (q.damping <= 0) return b;
      const c = ctx.createBuffer(b.numberOfChannels, b.length, b.sampleRate);
      for (let ch = 0; ch < b.numberOfChannels; ch++) {
        const d = new Float32Array(b.getChannelData(ch));
        dampen(d, b.sampleRate, q.damping, Math.max(0.1, b.duration), false);
        c.copyToChannel(d, ch);
      }
      return c;
    };
    const load = async (q: typeof p): Promise<void> => {
      const mine = ++token;
      let buf: AudioBuffer;
      try { buf = await bufferFor(q); } catch { return; } // an undecodable file keeps the current IR
      if (disposed || mine !== token) return;
      if (active < 0) { conv[0].buffer = buf; gains[0].gain.value = 1; active = 0; return; }
      // load the idle convolver, then cross-fade to it
      const next = 1 - active;
      conv[next]!.buffer = buf;
      glide(gains[next]!.gain, 1, ctx, 0.08);
      glide(gains[active]!.gain, 0, ctx, 0.08);
      active = next;
    };
    const set = (q: typeof p, r = 0): void => {
      glide(pre.delayTime, clamp(q.predelay / 1000, 0, 1), ctx, r);
      const k = keyOf(q);
      if (k === key) return;
      key = k;
      if (timer !== undefined) clearTimeout(timer);
      // a slider being dragged regenerates once it rests; first build and offline renders are immediate
      if (active < 0 || "startRendering" in ctx || typeof setTimeout !== "function") void load(q);
      else timer = setTimeout(() => { timer = undefined; void load(q); }, 150);
    };
    set(p);
    return {
      input, output: out, set,
      read: () => ({ ir: active < 0 ? null : conv[active as 0 | 1].buffer }),
      dispose: () => {
        disposed = true;
        if (timer !== undefined) clearTimeout(timer);
        for (const n of [input, pre, out, ...conv, ...gains]) { try { n.disconnect(); } catch { /* idle */ } }
      },
    };
  },
});

const ids = new WeakMap<object, number>();
let nextId = 0;
const irId = (o: object): number => { let i = ids.get(o); if (i === undefined) ids.set(o, (i = ++nextId)); return i; };
