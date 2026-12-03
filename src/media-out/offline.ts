// renderOffline(input, effects): a whole sound through an effect chain, faster than real time, with an
// OfflineAudioContext (browsers only). The render is as long as the input plus the chain's tail (reverb, delay), so
// nothing is cut off; a different sampleRate resamples on the way.
import { effectChain } from "../afx/chain.ts";
import { audioEffectDef, ensureAudioEffects, type AudioEffect } from "../afx/effect.ts";
import { pcmOf, type AudioBufferLike, type PcmData } from "./wav.ts";

/** Options of renderOffline(). @tr renderOffline() seçenekleri. */
export interface RenderOfflineOptions {
  /** Seconds added after the input (default: the chain's own tail). */
  tail?: number | undefined;
  /** Output sample rate (default: the input's). */
  sampleRate?: number | undefined;
  /** Called with 0–1 while rendering (where the browser can suspend an offline render). */
  onProgress?: ((done: number) => void) | undefined;
}

// the same sum effectChain().tail() makes, needed before the context (its length is fixed at creation)
const tailOf = (list: readonly AudioEffect[]): number => list.reduce((t, f) => {
  const d = audioEffectDef(f.type);
  return f.on === false || !d?.tail ? t : t + d.tail({ ...d.defaults, ...f.params } as never);
}, 0);

/** Render a sound through effects offline; resolves the processed AudioBuffer. @tr Bir sesi efektlerden çevrimdışı geçir. */
export async function renderOffline(input: AudioBufferLike | PcmData, effects: readonly AudioEffect[], o: RenderOfflineOptions = {}): Promise<AudioBuffer> {
  if (typeof OfflineAudioContext === "undefined") throw new Error("renderOffline: needs a browser with OfflineAudioContext");
  const pcm = pcmOf(input);
  const nch = Math.max(1, pcm.channels.length);
  const frames = pcm.channels.reduce((n, c) => Math.max(n, c.length), 0);
  const rate = o.sampleRate ?? pcm.sampleRate;
  await ensureAudioEffects(effects);
  const tail = Math.max(0, o.tail ?? tailOf(effects));
  const seconds = frames / pcm.sampleRate + tail;
  const length = Math.max(1, Math.ceil(seconds * rate));
  const ctx = new OfflineAudioContext({ numberOfChannels: nch, length, sampleRate: rate });

  const src = ctx.createBufferSource();
  const buf = ctx.createBuffer(nch, Math.max(1, frames), pcm.sampleRate); // played at its own rate: the context resamples
  pcm.channels.forEach((c, i) => buf.copyToChannel(c as Float32Array<ArrayBuffer>, i));
  src.buffer = buf;
  // ramp 0: every step is at its level from the first sample (no fade-in on a render)
  const chain = effectChain(ctx, { output: ctx.destination, ramp: 0 });
  await chain.set(effects);
  src.connect(chain.input);
  src.start(0);

  const progress = o.onProgress;
  if (progress) {
    // suspend points on render-quantum boundaries; a browser without offline suspend just renders without them
    const q = 128 / rate, steps = 20;
    for (let i = 1; i < steps; i++) {
      const t = Math.ceil((seconds * i) / steps / q) * q;
      if (t >= seconds) break;
      try { void ctx.suspend(t).then(() => { progress(Math.min(1, t / seconds)); void ctx.resume(); }); } catch { /* unsupported or duplicate */ }
    }
  }
  try {
    const out = await ctx.startRendering();
    progress?.(1);
    return out;
  } finally {
    chain.dispose();
    try { src.disconnect(); } catch { /* idle */ }
  }
}
