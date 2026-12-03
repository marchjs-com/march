// Multiband compressor: the sound is split into 2–4 bands (Linkwitz-Riley crossovers that sum flat), each band has
// the browser's own DynamicsCompressor with its threshold, ratio, attack, release and make-up gain, and the bands are
// summed again. `solo` on a band plays only the soloed bands (to hear what a band holds). A changed band count builds
// a new split and crossfades to it; every other change glides in place.
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { lr4Bands, type Crossover } from "../crossover.ts";
import { release } from "../lfo.ts";
import { clamp } from "../../core/util.ts";

/** One band's compression. @tr Bir bandın sıkıştırması. */
export interface MbBand { threshold: number; ratio: number; attack: number; release: number; gain: number; solo?: boolean | undefined }
export interface MultibandParams { crossovers: number[]; bands: MbBand[]; knee: number; output: number }

const band = (threshold: number, ratio: number, attack: number, rel: number): MbBand => ({ threshold, ratio, attack, release: rel, gain: 0 });
/** Crossover frequencies used when a list is short. */
const XO = [120, 1000, 6000];
const DEFAULT_BAND: MbBand = { threshold: 0, ratio: 1, attack: 0.01, release: 0.1, gain: 0 };
const count = (p: MultibandParams): number => clamp(p.bands.length, 2, 4);
const freqsOf = (p: MultibandParams): number[] => {
  const n = count(p) - 1, src = p.crossovers.length >= n ? p.crossovers : n === 2 ? [200, 3000] : XO.slice(0, n);
  return src.slice(0, n).map((f) => Math.min(18000, Math.max(30, f)));
};

export const multibandCompressor = defineAudioEffect<MultibandParams>({
  type: "multiband-compressor",
  label: "Multiband compressor",
  group: "mastering",
  desc: "Compresses lows, mids and highs separately: tight bass, steady mids, smooth highs.",
  defaults: {
    crossovers: [200, 3000],
    bands: [band(-24, 2.5, 0.03, 0.25), band(-22, 2, 0.015, 0.18), band(-26, 2, 0.005, 0.12)],
    knee: 6,
    output: 0,
  },
  params: {
    crossovers: { kind: "data", label: "Crossovers" },
    bands: { kind: "data", label: "Bands" },
    knee: { min: 0, max: 40, step: 0.5, unit: "dB" },
    output: { min: -24, max: 24, step: 0.1, unit: "dB", centered: true },
  },
  identity: (p) => !p.output && p.bands.every((b) => b.ratio <= 1 && !b.gain && !b.solo),
  create(ctx, p) {
    const input = ctx.createGain(), output = ctx.createGain();
    interface Split { xo: Crossover; comps: DynamicsCompressorNode[]; gains: GainNode[]; fade: GainNode; n: number }
    const write = (s: Split, q: MultibandParams, r: number): void => {
      s.xo.set(freqsOf(q), r);
      const solo = q.bands.some((b) => b.solo);
      s.comps.forEach((c, i) => {
        const b = q.bands[Math.min(i, q.bands.length - 1)] ?? DEFAULT_BAND;
        glide(c.threshold, b.threshold, ctx, r); glide(c.ratio, Math.max(1, b.ratio), ctx, r); glide(c.knee, q.knee, ctx, r);
        glide(c.attack, b.attack, ctx, r); glide(c.release, b.release, ctx, r);
        glide(s.gains[i]!.gain, solo && !b.solo ? 0 : dbToGain(b.gain), ctx, r);
      });
    };
    const split = (q: MultibandParams, start: number): Split => {
      const xo = lr4Bands(ctx, freqsOf(q)), fade = ctx.createGain(), comps: DynamicsCompressorNode[] = [], gains: GainNode[] = [];
      fade.gain.value = start;
      input.connect(xo.input);
      for (const out of xo.bands) {
        const c = ctx.createDynamicsCompressor(), g = ctx.createGain();
        out.connect(c); c.connect(g); g.connect(fade);
        comps.push(c); gains.push(g);
      }
      fade.connect(output);
      const s = { xo, comps, gains, fade, n: xo.bands.length };
      write(s, q, 0);
      return s;
    };
    const drop = (s: Split): void => {
      try { input.disconnect(s.xo.input); } catch { /* gone */ }
      s.xo.dispose(); release(...s.comps, ...s.gains, s.fade);
    };
    let cur = split(p, 1);
    output.gain.value = dbToGain(p.output);
    const old = new Map<ReturnType<typeof setTimeout>, Split>();
    return {
      input, output,
      set(q, r = 0) {
        glide(output.gain, dbToGain(q.output), ctx, r);
        if (count(q) === cur.n) { write(cur, q, r); return; }
        const x = Math.max(0.03, r), prev = cur;
        cur = split(q, 0);
        glide(cur.fade.gain, 1, ctx, x); glide(prev.fade.gain, 0, ctx, x);
        const t = setTimeout(() => { old.delete(t); drop(prev); }, x * 1000 + 40);
        old.set(t, prev);
      },
      reduction: () => Math.min(0, ...cur.comps.map((c) => c.reduction)),
      read: () => ({ bands: cur.comps.map((c) => c.reduction) }),
      dispose: () => { for (const [t, s] of old) { clearTimeout(t); drop(s); } old.clear(); drop(cur); input.disconnect(); output.disconnect(); },
    };
  },
});
