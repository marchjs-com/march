// Metronome: clicks mixed into the sound passing through. Clicks are scheduled on the audio clock (AudioBufferSource
// .start(time)), a look-ahead window at a time from a light timer, so timing is sample-exact whatever the main thread
// does; tick k is at t0 + k·60/bpm (multiplied, never accumulated). A tempo change re-anchors at the next unscheduled
// tick (no jump). Offline contexts get every tick up front. The first beat of each bar is accented (higher, louder).
import { defineAudioEffect, glide, dbToGain } from "../effect.ts";
import { release } from "../lfo.ts";

export type ClickSound = "beep" | "wood" | "click";
export interface MetronomeParams { bpm: number; meter: number; volume: number; accent: boolean; sound: ClickSound }
/** A scheduled tick: time (s, audio clock), beat in the bar (0 = downbeat), accented. @tr Planlanmış bir vuruş. */
export interface Tick { time: number; beat: number; accent: boolean }

/**
 * Ticks t0 + k·60/bpm (k ≥ 0) falling in [from, to); `first` is the bar position of tick 0. Pure.
 * @tr [from, to) aralığına düşen vuruşlar.
 */
export function metronomeTicks(t0: number, bpm: number, meter: number, from: number, to: number, first = 0, accent = true): Tick[] {
  const P = 60 / Math.max(1, bpm), m = Math.max(1, Math.round(meter)), out: Tick[] = [];
  for (let k = Math.max(0, Math.ceil((from - t0) / P - 1e-9)); ; k++) {
    const time = t0 + k * P;
    if (time >= to) break;
    if (time < from) continue;
    const beat = (first + k) % m;
    out.push({ time, beat, accent: accent && m > 1 && beat === 0 });
  }
  return out;
}

/** The samples of one click (accented: higher and louder). Pure. @tr Bir tıklamanın örnekleri. */
export function clickSamples(sound: ClickSound, accent: boolean, sampleRate: number): Float32Array<ArrayBuffer> {
  const sr = sampleRate, n = Math.round(sr * 0.05), x = new Float32Array(n), a = accent ? 1 : 0.6;
  let s = 12345;
  for (let i = 0; i < n; i++) {
    const t = i / sr, att = Math.min(1, t / 0.0008);
    if (sound === "beep") x[i] = a * att * Math.exp(-t / 0.012) * Math.sin(2 * Math.PI * (accent ? 1760 : 1320) * t);
    else if (sound === "wood") {
      const f = accent ? 1250 : 950;
      x[i] = a * att * Math.exp(-t / 0.007) * (0.7 * Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.6 * t));
    } else {
      s = (s * 1664525 + 1013904223) >>> 0;
      x[i] = a * att * Math.exp(-t / 0.0025) * ((s / 2 ** 32) * 2 - 1 + (accent ? 0.5 * Math.sin(2 * Math.PI * 3000 * t) : 0));
    }
  }
  return x;
}

const PERIOD = 0.025, AHEAD = 0.2;

export const metronome = defineAudioEffect<MetronomeParams>({
  type: "metronome",
  label: "Metronome",
  group: "music",
  desc: "Mixes a steady click into the sound, with an accented first beat.",
  defaults: { bpm: 120, meter: 4, volume: -12, accent: true, sound: "beep" },
  params: {
    bpm: { min: 30, max: 300, step: 0.1, unit: "BPM" },
    meter: { min: 1, max: 12, step: 1, label: "Beats per bar" },
    volume: { min: -40, max: 0, step: 0.5, unit: "dB" },
    accent: { kind: "bool", label: "Accent first beat" },
    sound: { kind: "choice", options: ["beep", "wood", "click"], labels: ["Beep", "Wood block", "Click"] },
  },
  create(ctx, p) {
    const io = ctx.createGain(), bus = ctx.createGain();
    bus.gain.value = dbToGain(p.volume);
    bus.connect(io);
    const bufs = new Map<string, AudioBuffer>();
    const buf = (sound: ClickSound, accent: boolean): AudioBuffer => {
      const k = `${sound}${accent ? 1 : 0}`;
      let b = bufs.get(k);
      if (!b) { const x = clickSamples(sound, accent, ctx.sampleRate); b = ctx.createBuffer(1, x.length, ctx.sampleRate); b.copyToChannel(x, 0); bufs.set(k, b); }
      return b;
    };
    let cur = p, t0 = ctx.currentTime + 0.05, base = 0, k = 0, done = false;
    const live = new Set<AudioBufferSourceNode>();
    const schedule = (until: number): void => {
      const P = 60 / Math.max(1, cur.bpm), m = Math.max(1, Math.round(cur.meter));
      for (let time = t0 + k * P; time < until; time = t0 + ++k * P) {
        const beat = (base + k) % m, accent = cur.accent && m > 1 && beat === 0;
        const s = ctx.createBufferSource();
        s.buffer = buf(cur.sound, accent);
        s.connect(bus);
        s.onended = () => { live.delete(s); s.disconnect(); };
        live.add(s);
        s.start(Math.max(time, ctx.currentTime));
      }
    };
    const offline = "startRendering" in ctx && "length" in ctx;
    let timer: ReturnType<typeof setInterval> | undefined;
    if (offline) schedule((ctx as OfflineAudioContext).length / ctx.sampleRate);
    else {
      schedule(ctx.currentTime + AHEAD);
      timer = setInterval(() => { if (!done) schedule(ctx.currentTime + AHEAD); }, PERIOD * 1000);
      (timer as unknown as { unref?: () => void }).unref?.();
    }
    const set = (q: MetronomeParams, r = 0): void => {
      glide(bus.gain, dbToGain(q.volume), ctx, r);
      if (q.bpm !== cur.bpm) {
        // re-anchor at the next unscheduled tick: no jump, the bar count carries on
        t0 += k * (60 / Math.max(1, cur.bpm)); base += k; k = 0;
      }
      cur = q;
    };
    return {
      input: io, output: io, set,
      read: () => {
        const P = 60 / Math.max(1, cur.bpm), j = Math.floor((ctx.currentTime - t0) / P), m = Math.max(1, Math.round(cur.meter));
        return { bpm: cur.bpm, beat: (((base + j) % m) + m) % m };
      },
      dispose: () => {
        done = true;
        if (timer !== undefined) clearInterval(timer);
        for (const s of live) release(s);
        live.clear();
        release(io, bus);
      },
    };
  },
});
