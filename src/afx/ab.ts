// A/B comparison at matched loudness: louder always sounds "better", so a fair comparison (a master against a reference
// track, an effect chain on / off) plays both equally loud. `matchLoudness(a, b)` measures both (integrated LUFS,
// BS.1770, the shared lufsMeter) and gives the gain for B; `abSwitch(ctx, a, b)` crossfades live between two nodes
// (equal power) with a trim on B for that gain.
//   const m = matchLoudness(masterBuffer, referenceBuffer);
//   const ab = abSwitch(ctx, masterNode, referenceNode); ab.trim(m.db); ab.output.connect(ctx.destination); ab.select("b");
import { glide, dbToGain } from "./effect.ts";
import { lufsMeter } from "./effects/loudness.ts";
import { release } from "./lfo.ts";
import { clamp } from "../core/util.ts";

/** Something with channels of samples (an AudioBuffer, or plain channels). @tr Örnek kanalları olan bir şey. */
export type LoudnessSource =
  | { numberOfChannels: number; sampleRate: number; getChannelData(c: number): Float32Array }
  | { channels: readonly Float32Array[]; sampleRate: number };

/** Integrated loudness (LUFS) of a whole buffer (mono: one channel, as BS.1770). @tr Bütün bir arabelleğin bütünleşik ses yüksekliği. */
export function integratedLoudness(x: LoudnessSource): number {
  const ch = "channels" in x ? x.channels : Array.from({ length: Math.min(2, x.numberOfChannels) }, (_, c) => x.getChannelData(c));
  const m = lufsMeter(x.sampleRate);
  if (ch[0]) m.push(ch[0], ch[1]);
  return m.integrated();
}

/** The gain that makes B as loud as A (integrated LUFS). @tr B'yi A kadar yüksek yapan kazanç. */
export interface LoudnessMatch { /** Gain for B in dB. */ db: number; /** The same, linear. */ gain: number; /** A's loudness, LUFS. */ a: number; /** B's loudness, LUFS. */ b: number }

/** Gain to apply to B so its integrated loudness equals A's (0 dB when either is silent). @tr B'ye uygulanacak, A ile eşit ses yüksekliği kazancı. */
export function matchLoudness(a: LoudnessSource, b: LoudnessSource): LoudnessMatch {
  const la = integratedLoudness(a), lb = integratedLoudness(b);
  const db = Number.isFinite(la) && Number.isFinite(lb) ? la - lb : 0;
  return { db, gain: dbToGain(db), a: la, b: lb };
}

/** A live A/B crossfader. @tr Canlı bir A/B geçişi. */
export interface AbSwitch {
  output: GainNode;
  /** Which side plays now ("a", "b", or a mix while between). */
  readonly current: "a" | "b" | "mix";
  /** Fade to one side (default 50 ms). */
  select(side: "a" | "b", fade?: number): void;
  /** Equal-power position: 0 = A only, 1 = B only. */
  mix(x: number, fade?: number): void;
  /** Gain on B in dB (matchLoudness(…).db). */
  trim(db: number, ramp?: number): void;
  dispose(): void;
}

/** Crossfade between two nodes, equal power, B trimmed to match. Starts on A. @tr İki düğüm arasında eşit güçle geçiş. */
export function abSwitch(ctx: BaseAudioContext, a: AudioNode, b: AudioNode, o: { fade?: number | undefined } = {}): AbSwitch {
  const output = ctx.createGain(), ga = ctx.createGain(), gb = ctx.createGain(), tb = ctx.createGain();
  a.connect(ga); b.connect(tb); tb.connect(gb); ga.connect(output); gb.connect(output);
  ga.gain.value = 1; gb.gain.value = 0;
  const fade0 = o.fade ?? 0.05;
  let pos = 0;
  const mix = (x: number, fade = fade0): void => {
    pos = clamp(x, 0, 1);
    glide(ga.gain, Math.cos(pos * Math.PI / 2), ctx, fade); glide(gb.gain, Math.sin(pos * Math.PI / 2), ctx, fade);
  };
  return {
    output,
    get current() { return pos <= 0 ? "a" : pos >= 1 ? "b" : "mix"; },
    select: (side, fade) => mix(side === "b" ? 1 : 0, fade),
    mix,
    trim: (db, ramp = 0.02) => glide(tb.gain, dbToGain(db), ctx, ramp),
    dispose: () => { try { a.disconnect(ga); } catch { /* gone */ } try { b.disconnect(tb); } catch { /* gone */ } release(ga, gb, tb, output); },
  };
}
