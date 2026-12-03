// Ready-made effect chains (plain JSON, like any chain): voice cleanup and mastering. Every step has an id, so a chain
// edited from a preset keeps its running effects. Importing this module registers the effects it uses.
//   effectChain(ctx, { input, output, effects: PODCAST_VOICE });
import type { AudioEffect } from "./effect.ts";
import { eq, type EqBand } from "./effects/eq.ts";
import { compressor } from "./effects/compressor.ts";
import { deesser } from "./effects/deesser.ts";
import { limiter } from "./effects/limiter.ts";
import { loudness, LOUDNESS_TARGETS } from "./effects/loudness.ts";
import { noiseReduction } from "./effects/noise-reduction.ts";
import { leveler } from "./effects/leveler.ts";
import { breath } from "./effects/breath.ts";
import { hum } from "./effects/hum.ts";
import { declick } from "./effects/declick.ts";
import { multibandCompressor, type MbBand } from "./effects/multiband-compressor.ts";
import { exciter } from "./effects/exciter.ts";
import { stereoImage } from "./effects/stereo-image.ts";

/** A named chain. @tr Adlı bir zincir. */
export interface ChainPreset { id: string; label: string; desc: string; chain: readonly AudioEffect[] }

const list = (...xs: { type: string; params: object; id?: string | undefined }[]): AudioEffect[] => xs as AudioEffect[];
const b = (type: EqBand["type"], freq: number, gain = 0, q = 0.7071): EqBand => ({ type, freq, gain, q });
const target = (id: string): { lufs: number; truePeak: number } => LOUDNESS_TARGETS.find((t) => t.id === id) ?? { lufs: -14, truePeak: -1 };

/** Podcast voice: noise reduction, voice EQ, compression, de-essing, −16 LUFS, −1 dBTP. @tr Podcast sesi. */
export const PODCAST_VOICE: AudioEffect[] = list(
  noiseReduction({ amount: 12, oversub: 2, smoothing: 0.8 }, { id: "noise" }),
  eq({ bands: [b("highpass", 80), b("peaking", 300, -2.5, 1.2), b("peaking", 3500, 2.5, 1), b("highshelf", 10000, 1.5)], output: 0 }, { id: "eq" }),
  compressor({ threshold: -22, ratio: 3, knee: 6, attack: 0.008, release: 0.15, makeup: 3 }, { id: "comp" }),
  deesser({ frequency: 6500, threshold: -28, range: 8 }, { id: "deess" }),
  loudness({ target: -16, mode: "integrated", maxGain: 12, speed: 3 }, { id: "loudness" }),
  limiter({ ceiling: -1, truePeak: true }, { id: "limit" }),
);

/** Voice chains. @tr Ses zincirleri. */
export const VOICE_PRESETS: readonly ChainPreset[] = [
  { id: "podcast-voice", label: "Podcast voice", desc: "Clean, present and even, at −16 LUFS.", chain: PODCAST_VOICE },
  {
    id: "clean-voice", label: "Clean voice", desc: "Light cleanup that keeps the voice natural.",
    chain: list(
      noiseReduction({ amount: 8, oversub: 1.5, smoothing: 0.85 }, { id: "noise" }),
      eq({ bands: [b("highpass", 70), b("peaking", 250, -1.5, 1.2), b("highshelf", 9000, 1)], output: 0 }, { id: "eq" }),
      breath({ amount: 8 }, { id: "breath" }),
      compressor({ threshold: -20, ratio: 2, knee: 10, attack: 0.01, release: 0.2, makeup: 2 }, { id: "comp" }),
    ),
  },
  {
    id: "broadcast", label: "Broadcast", desc: "Even, dense and clear speech at −23 LUFS (EBU R128).",
    chain: list(
      noiseReduction({ amount: 14 }, { id: "noise" }),
      eq({ bands: [b("highpass", 90), b("lowshelf", 160, 1.5), b("peaking", 400, -2.5, 1.5), b("peaking", 4500, 2, 1.2), b("highshelf", 12000, 2)], output: 0 }, { id: "eq" }),
      leveler({ target: -20, range: 10, speed: 0.5 }, { id: "level" }),
      compressor({ threshold: -24, ratio: 4, knee: 6, attack: 0.005, release: 0.12, makeup: 4 }, { id: "comp" }),
      deesser({ frequency: 6000, threshold: -30, range: 8 }, { id: "deess" }),
      loudness({ target: target("broadcast").lufs, mode: "integrated", maxGain: 15, speed: 3 }, { id: "loudness" }),
      limiter({ ceiling: target("broadcast").truePeak, truePeak: true }, { id: "limit" }),
    ),
  },
  {
    id: "phone-call", label: "Phone call cleanup", desc: "Hum, clicks and line noise out; the narrow band made clear and steady.",
    chain: list(
      hum({ mains: "50", harmonics: 6, q: 25 }, { id: "hum" }),
      declick({ sensitivity: 0.6 }, { id: "declick" }),
      noiseReduction({ amount: 18, oversub: 2.5, smoothing: 0.85 }, { id: "noise" }),
      eq({ bands: [b("highpass", 200), b("peaking", 1000, 1.5, 0.8), b("peaking", 2500, 3, 1), b("lowpass", 3800)], output: 0 }, { id: "eq" }),
      leveler({ target: -20, range: 15, speed: 0.4 }, { id: "level" }),
      compressor({ threshold: -26, ratio: 3, knee: 8, attack: 0.005, release: 0.15, makeup: 4 }, { id: "comp" }),
      loudness({ target: target("speech").lufs, mode: "short-term", maxGain: 18, speed: 2 }, { id: "loudness" }),
      limiter({ ceiling: target("speech").truePeak }, { id: "limit" }),
    ),
  },
];

const mb = (threshold: number, ratio: number, attack: number, release: number, gain = 0): MbBand => ({ threshold, ratio, attack, release, gain });

/** A mastering chain: EQ, multiband compression, exciter, stereo image, loudness to a delivery target, true-peak limiter. */
function master(t: string, style: { eq: EqBand[]; bands: MbBand[]; drive: number; mix: number; width: [number, number, number] }): AudioEffect[] {
  const tg = target(t);
  return list(
    eq({ bands: style.eq, output: 0 }, { id: "eq" }),
    multibandCompressor({ crossovers: [180, 3500], bands: style.bands, knee: 6, output: 0 }, { id: "multiband" }),
    exciter({ frequency: 4000, drive: style.drive, even: 0.3, mix: style.mix }, { id: "exciter" }),
    stereoImage({ low: style.width[0], mid: style.width[1], high: style.width[2], lowFreq: 200, highFreq: 4500 }, { id: "image" }),
    loudness({ target: tg.lufs, mode: "integrated", maxGain: 12, speed: 3 }, { id: "loudness" }),
    limiter({ ceiling: tg.truePeak, release: 0.08, lookahead: 5, truePeak: true }, { id: "limit" }),
  );
}

const BALANCED = { eq: [b("highpass", 25), b("lowshelf", 90, 1), b("peaking", 350, -1, 1), b("highshelf", 11000, 1.5)], bands: [mb(-22, 2, 0.03, 0.25), mb(-20, 1.8, 0.015, 0.18), mb(-24, 2, 0.005, 0.12)], drive: 0.4, mix: 0.2, width: [0.7, 1.05, 1.2] as [number, number, number] };

/** Mastering chains for common delivery targets (loudness from LOUDNESS_TARGETS). @tr Yaygın teslim hedefleri için mastering zincirleri. */
export const MASTERING_PRESETS: readonly ChainPreset[] = [
  { id: "streaming", label: "Streaming — balanced", desc: "Clear and open, −14 LUFS, −1 dBTP.", chain: master("streaming", BALANCED) },
  {
    id: "streaming-punchy", label: "Streaming — punchy", desc: "Tighter low end, more density and sparkle, −14 LUFS.",
    chain: master("streaming", { eq: [b("highpass", 30), b("lowshelf", 80, 2), b("peaking", 300, -1.5, 1), b("peaking", 3000, 1, 0.8), b("highshelf", 10000, 2)], bands: [mb(-24, 3, 0.02, 0.2, 1), mb(-22, 2.5, 0.01, 0.15), mb(-26, 2.5, 0.003, 0.1, 0.5)], drive: 0.55, mix: 0.3, width: [0.5, 1.1, 1.3] }),
  },
  {
    id: "gentle", label: "Gentle — acoustic", desc: "Light touch for acoustic and classical music, −16 LUFS.",
    chain: master("podcast", { eq: [b("highpass", 20), b("highshelf", 12000, 1)], bands: [mb(-18, 1.5, 0.04, 0.3), mb(-18, 1.4, 0.02, 0.25), mb(-20, 1.5, 0.01, 0.2)], drive: 0.25, mix: 0.12, width: [0.9, 1, 1.1] }),
  },
  { id: "podcast", label: "Podcast master", desc: "Spoken word with music, −16 LUFS.", chain: master("podcast", { ...BALANCED, width: [0.6, 1, 1.1] }) },
  { id: "broadcast", label: "Broadcast", desc: "EBU R128: −23 LUFS, −1 dBTP, generous dynamics.", chain: master("broadcast", { ...BALANCED, drive: 0.3, mix: 0.15 }) },
];
