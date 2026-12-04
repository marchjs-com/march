// march/studio/synth: a polyphonic Web Audio synth, a sampler, note names and an opt-in Web MIDI input.
//   const s = synth(audioContext()!, PRESETS["Warm Pad"]); s.noteOn(60, 0.8); s.noteOff(60); s.set({ filter: { cutoff: 900 } })
//   const kit = await kitBuffers(ctx)                 // 16 drum / synth hits rendered offline: no files
//   <StepSequencer voice={kitVoice(audioContext())} />  // the kit as a sequencer voice (opt-in: the sequencer never imports this)
//   const smp = sampler(ctx, { zones: [{ buffer: kit.kick, root: 36, lo: 36, hi: 36, oneShot: true }] })
//   const midi = midiInput({ onNoteOn: (n, v) => s.noteOn(n, v), onNoteOff: (n) => s.noteOff(n) })  // asks for MIDI here
// A voice is oscillators (unison, detune, octave) → filter (own envelope, key tracking) → amp envelope → tremolo / pan;
// one LFO per synth modulates pitch, filter, amp or pan. Envelopes are AudioParam automation on the audio clock (no
// script per sample, nothing on the motion engine: sound is not animation). Every function takes its context, so a
// test hands in a fake one and an OfflineAudioContext renders the same voice into a buffer. Nothing here touches
// `AudioContext` itself: without Web Audio the caller simply has no context to give.
//
// Semantic pseudocode (docs/internal/semantic-map.md vocabulary):
//   STATE voices, held notes, patch          DERIVE note frequency, filter cutoff (key tracking), LFO rate (bpm sync)
//   EMIT activeNotes (accessor)              CLEANUP dispose (stop sources, disconnect)
//   FETCH sample (loadBuffer)                LISTEN midimessage, statechange (Web MIDI, only after midiInput())
import { clamp } from "../core/util.ts";
import { signal, type Accessor } from "../core/reactive.ts";
import { midiToHz, nameToMidi } from "../av/pitch.ts";

// ------------------------------------------------------------------ notes
// Note maths is march/av/pitch's (midiToHz, midiToName, nameToMidi, isBlackKey): one module for every note name.

const midiToFreq = midiToHz;
/** "C#4" / "Db4" / "do#4" / 60 → MIDI (no octave: 4); null when it is not a note. */
const toNote = (n: number | string): number | null => { const m = typeof n === "number" ? Math.round(n) : nameToMidi(n, 4); return Number.isFinite(m) ? m : null; };

// ------------------------------------------------------------------ patch

/** An oscillator wave; "noise" is white noise (no pitch). @tr Osilatör dalgası; "noise" beyaz gürültüdür (perdesiz). */
export type Wave = "sine" | "square" | "sawtooth" | "triangle" | "noise";
export type FilterType = "lowpass" | "highpass" | "bandpass" | "notch";
export type LfoTarget = "pitch" | "filter" | "amp" | "pan";
/** Note length of a tempo-synced LFO cycle. @tr Tempoya bağlı LFO döngüsünün nota uzunluğu. */
export type LfoSync = "1/1" | "1/2" | "1/4" | "1/8" | "1/16";

export interface OscPatch {
  wave: Wave;
  /** Cents (−1200…1200). */ detune: number;
  /** Octaves (−3…3). */ octave: number;
  /** 0–1. */ level: number;
  /** Unison voices (1–7). */ unison: number;
  /** Detune spread of the unison voices in cents (0–100); also their stereo width. */ spread: number;
}
/** Attack, decay and release in seconds, sustain 0–1. @tr Saniye cinsinden atak, düşüş, bırakma; sürme 0–1. */
export interface Envelope { attack: number; decay: number; sustain: number; release: number }
export interface FilterPatch {
  type: FilterType;
  /** Hz (20–20000). */ cutoff: number;
  /** Q (0.1–30). */ resonance: number;
  /** Octaves the filter envelope opens it (−8…8). */ envAmount: number;
  /** 0–1: how much the cutoff follows the note (1: a full octave per octave). */ keyTrack: number;
}
export interface LfoPatch {
  wave: Exclude<Wave, "noise">;
  /** Hz (0.01–40), unless `sync`. */ rate: number;
  /** 0–1 (pitch ±2 semitones, filter ±2 octaves, amp: tremolo, pan: full width). */ depth: number;
  target: LfoTarget;
  /** A note length at `bpm` instead of `rate`; null: free. */ sync: LfoSync | null;
}
/** A synth sound as plain JSON. @tr Bir synth sesi, düz JSON olarak. */
export interface SynthPatch {
  name?: string | undefined;
  /** 1–3 oscillators. */ oscillators: OscPatch[];
  filter: FilterPatch;
  ampEnv: Envelope;
  filterEnv: Envelope;
  lfo: LfoPatch;
  /** Portamento in seconds (0: none). */ glide: number;
  mode: "poly" | "mono";
  /** Voice limit (1–32); the oldest voice is stolen past it. */ voices: number;
  /** Master gain 0–1. */ gain: number;
  /** Tempo for a synced LFO. */ bpm: number;
}
/** A partial patch: every part optional (merged over the current one). @tr Kısmi yama: her parça isteğe bağlı (geçerli yamanın üstüne birleşir). */
export interface PatchInput {
  name?: string | undefined; oscillators?: Partial<OscPatch>[] | undefined; filter?: Partial<FilterPatch> | undefined;
  ampEnv?: Partial<Envelope> | undefined; filterEnv?: Partial<Envelope> | undefined; lfo?: Partial<LfoPatch> | undefined;
  glide?: number | undefined; mode?: "poly" | "mono" | undefined; voices?: number | undefined; gain?: number | undefined; bpm?: number | undefined;
}

const OSC: OscPatch = { wave: "sawtooth", detune: 0, octave: 0, level: 0.7, unison: 1, spread: 0 };
/** The patch every missing value comes from. @tr Eksik her değerin geldiği yama. */
export const DEFAULT_PATCH: SynthPatch = {
  name: "Init", oscillators: [{ ...OSC }],
  filter: { type: "lowpass", cutoff: 2400, resonance: 1, envAmount: 1.5, keyTrack: 0.4 },
  ampEnv: { attack: 0.005, decay: 0.3, sustain: 0.7, release: 0.3 },
  filterEnv: { attack: 0.01, decay: 0.4, sustain: 0.4, release: 0.4 },
  lfo: { wave: "sine", rate: 5, depth: 0, target: "pitch", sync: null },
  glide: 0, mode: "poly", voices: 8, gain: 0.6, bpm: 120,
};

const cl = (v: unknown, lo: number, hi: number, d: number): number => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const pick = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const WAVES = ["sine", "square", "sawtooth", "triangle", "noise"] as const;
const env = (e: Partial<Envelope> | undefined, b: Envelope): Envelope => ({
  attack: cl(e?.attack, 0, 20, b.attack), decay: cl(e?.decay, 0, 20, b.decay), sustain: cl(e?.sustain, 0, 1, b.sustain), release: cl(e?.release, 0, 30, b.release),
});

/** A full, clamped patch from a partial one over `base` (default DEFAULT_PATCH). @tr Kısmi yamadan `base` üstüne tam, sınırlanmış bir yama. */
export function normalizePatch(p: PatchInput = {}, base: SynthPatch = DEFAULT_PATCH): SynthPatch {
  const oscs = (p.oscillators ?? base.oscillators).slice(0, 3).map((o, i) => {
    const b = base.oscillators[i] ?? OSC;
    return {
      wave: pick(o.wave, WAVES, b.wave), detune: cl(o.detune, -1200, 1200, b.detune), octave: Math.round(cl(o.octave, -3, 3, b.octave)),
      level: cl(o.level, 0, 1, b.level), unison: Math.round(cl(o.unison, 1, 7, b.unison)), spread: cl(o.spread, 0, 100, b.spread),
    };
  });
  const f = p.filter, l = p.lfo;
  return {
    name: p.name ?? base.name,
    oscillators: oscs.length ? oscs : [{ ...OSC }],
    filter: {
      type: pick(f?.type, ["lowpass", "highpass", "bandpass", "notch"] as const, base.filter.type), cutoff: cl(f?.cutoff, 20, 20000, base.filter.cutoff),
      resonance: cl(f?.resonance, 0.1, 30, base.filter.resonance), envAmount: cl(f?.envAmount, -8, 8, base.filter.envAmount), keyTrack: cl(f?.keyTrack, 0, 1, base.filter.keyTrack),
    },
    ampEnv: env(p.ampEnv, base.ampEnv), filterEnv: env(p.filterEnv, base.filterEnv),
    lfo: {
      wave: pick(l?.wave, ["sine", "square", "sawtooth", "triangle"] as const, base.lfo.wave), rate: cl(l?.rate, 0.01, 40, base.lfo.rate), depth: cl(l?.depth, 0, 1, base.lfo.depth),
      target: pick(l?.target, ["pitch", "filter", "amp", "pan"] as const, base.lfo.target),
      sync: l && "sync" in l ? (l.sync == null ? null : pick(l.sync, SYNCS, "1/4")) : base.lfo.sync,
    },
    glide: cl(p.glide, 0, 5, base.glide), mode: pick(p.mode, ["poly", "mono"] as const, base.mode), voices: Math.round(cl(p.voices, 1, 32, base.voices)),
    gain: cl(p.gain, 0, 1, base.gain), bpm: cl(p.bpm, 20, 400, base.bpm),
  };
}
const SYNCS = ["1/1", "1/2", "1/4", "1/8", "1/16"] as const;
/** Hz of a tempo-synced LFO: one cycle per note length at `bpm` ("1/4" at 120 bpm → 2 Hz). @tr Tempoya bağlı LFO'nun Hz değeri. */
export const syncRate = (sync: LfoSync, bpm: number): number => (bpm / 60) * (Number(sync.split("/")[1]) / 4);

const o = (wave: Wave, more: Partial<OscPatch> = {}): Partial<OscPatch> => ({ wave, ...more });
/** Built-in sounds, by name (plain JSON; `normalizePatch` fills the rest). @tr Yerleşik sesler, ada göre (düz JSON). */
export const PRESETS: Record<string, PatchInput> = {
  "Warm Pad": {
    oscillators: [o("sawtooth", { detune: -6, unison: 3, spread: 18, level: 0.5 }), o("triangle", { octave: -1, level: 0.35 })],
    filter: { cutoff: 1400, resonance: 1.2, envAmount: 1.5, keyTrack: 0.3 }, ampEnv: { attack: 0.8, decay: 1, sustain: 0.8, release: 1.8 },
    filterEnv: { attack: 1.2, decay: 1.5, sustain: 0.5, release: 1.5 }, lfo: { wave: "sine", rate: 0.25, depth: 0.25, target: "filter" }, voices: 10, gain: 0.5,
  },
  "Bright Lead": {
    oscillators: [o("sawtooth", { level: 0.6 }), o("square", { detune: 7, level: 0.4 })],
    filter: { cutoff: 3200, resonance: 4, envAmount: 2 }, ampEnv: { attack: 0.005, decay: 0.2, sustain: 0.85, release: 0.25 },
    filterEnv: { attack: 0.005, decay: 0.3, sustain: 0.4, release: 0.3 }, lfo: { wave: "sine", rate: 5.5, depth: 0.12, target: "pitch" }, mode: "mono", glide: 0.06, gain: 0.45,
  },
  "Sub Bass": {
    oscillators: [o("sine", { octave: -1, level: 0.9 }), o("triangle", { level: 0.3 })],
    filter: { cutoff: 400, resonance: 0.8, envAmount: 0.5, keyTrack: 0.2 }, ampEnv: { attack: 0.005, decay: 0.3, sustain: 0.9, release: 0.15 }, mode: "mono", glide: 0.03, gain: 0.7,
  },
  "Pluck": {
    oscillators: [o("sawtooth", { level: 0.6 }), o("square", { octave: 1, level: 0.2 })],
    filter: { cutoff: 900, resonance: 5, envAmount: 3.5 }, ampEnv: { attack: 0.002, decay: 0.35, sustain: 0, release: 0.3 },
    filterEnv: { attack: 0.001, decay: 0.18, sustain: 0, release: 0.2 },
  },
  "Glass Keys": {
    oscillators: [o("sine", { level: 0.6 }), o("triangle", { octave: 1, detune: 3, level: 0.35 }), o("sine", { octave: 2, level: 0.15 })],
    filter: { cutoff: 6000, resonance: 0.7, envAmount: 0 }, ampEnv: { attack: 0.003, decay: 1.4, sustain: 0.2, release: 1 },
    lfo: { wave: "triangle", rate: 4, depth: 0.08, target: "amp" },
  },
  "Retro Square": {
    oscillators: [o("square", { level: 0.6 }), o("square", { octave: -1, detune: -5, level: 0.3 })],
    filter: { cutoff: 2400, resonance: 2, envAmount: 1 }, ampEnv: { attack: 0.002, decay: 0.15, sustain: 0.6, release: 0.12 },
    lfo: { wave: "square", rate: 8, depth: 0.5, target: "amp", sync: "1/16" },
  },
};

// ------------------------------------------------------------------ shared voice parts

/** What a playable instrument offers (synth and sampler alike). @tr Çalınabilir bir enstrümanın sunduğu (synth ve sampler için aynı). */
export interface Instrument {
  /** Start a note (number or "C#4"), velocity 0–1 (default 0.8), at a context time (default now). */
  noteOn(note: number | string, velocity?: number, time?: number): void;
  /** Release a note. */
  noteOff(note: number | string, time?: number): void;
  /** Release every note at once. */
  allOff(): void;
  /** The instrument's last node (connected to the destination unless told otherwise). */
  readonly output: AudioNode;
  /** Send the output to `dest` instead (disconnects the default). */
  connect(dest: AudioNode): void;
  /** Stop everything and let the nodes go. */
  dispose(): void;
  /** Notes held now (keys down), low to high. */
  readonly activeNotes: Accessor<number[]>;
}
export interface InstrumentOptions {
  /** Where the output goes (default the context's destination; null: nowhere until `connect`). */
  destination?: AudioNode | null | undefined;
}

type Param = AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
const MIN = 0.0001;
// attack (linear, or exponential where both ends are above 0) → decay toward the sustain level
function envOn(p: AudioParam, t: number, from: number, peak: number, e: Envelope, exp = false): void {
  const a = Math.max(0.001, e.attack);
  p.cancelScheduledValues(t);
  p.setValueAtTime(from, t);
  if (exp && from > 0 && peak > 0) p.exponentialRampToValueAtTime(peak, t + a); else p.linearRampToValueAtTime(peak, t + a);
  p.setTargetAtTime(from + (peak - from) * e.sustain, t + a, Math.max(0.001, e.decay) / 4);
}
// release: hold where it is, then an exponential approach toward `to`
function envOff(p: Param, t: number, to: number, release: number): void {
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
  p.setTargetAtTime(to, t, Math.max(0.001, release) / 5);
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Two seconds of white noise for `ctx` (made once). */
function noise(ctx: BaseAudioContext): AudioBuffer {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}
const panner = (ctx: BaseAudioContext, v: number): StereoPannerNode | null => {
  if (typeof ctx.createStereoPanner !== "function") return null;
  const p = ctx.createStereoPanner(); p.pan.value = v; return p;
};
const chain = (...nodes: (AudioNode | null)[]): void => { const list = nodes.filter((n): n is AudioNode => !!n); for (let i = 0; i < list.length - 1; i++) list[i]!.connect(list[i + 1]!); };
const quiet = (n: AudioNode): void => { try { n.disconnect(); } catch { /* already */ } };
const stopAt = (s: AudioScheduledSourceNode, t: number): void => { try { s.stop(t); } catch { /* already stopped */ } };

function outputOf(ctx: BaseAudioContext, gain: number, o: InstrumentOptions): GainNode {
  const out = ctx.createGain();
  out.gain.value = gain;
  const dest = o.destination === undefined ? ctx.destination : o.destination;
  if (dest) out.connect(dest);
  return out;
}

// ------------------------------------------------------------------ synth

/** A synth: notes in, sound out. @tr Bir synth: nota girer, ses çıkar. */
export interface Synth extends Instrument {
  /** Change the sound (merged over the current patch; live where it can, next notes otherwise). */
  set(patch: PatchInput): void;
  /** The current patch (full, normalized). */
  patch(): SynthPatch;
}

interface Voice {
  note: number; start: number; released: boolean; end: number;
  srcs: AudioScheduledSourceNode[]; freq: { p: AudioParam; mul: number }[]; detunes: AudioParam[];
  filter: BiquadFilterNode; amp: GainNode; trem: GainNode; pan: StereoPannerNode | null; nodes: AudioNode[];
}

/** A polyphonic synth on `ctx`: `synth(ctx, PRESETS["Pluck"]).noteOn("C4")`. @tr `ctx` üzerinde çok sesli bir synth. */
export function synth(ctx: BaseAudioContext, initial: PatchInput = {}, opts: InstrumentOptions = {}): Synth {
  let P = normalizePatch(initial);
  const out = outputOf(ctx, P.gain, opts);
  const held = signal<number[]>([]);
  let voices: Voice[] = [];
  const stack: number[] = []; // mono: keys down, last on top
  let lastNote: number | null = null;

  // one LFO for the synth; its depth gain is wired to each voice's target param
  const lfo = ctx.createOscillator(), lfoAmt = ctx.createGain();
  lfo.connect(lfoAmt);
  lfo.start();
  const lfoScale = (): number => P.lfo.depth * ({ pitch: 200, filter: 2400, amp: 0.5, pan: 1 } as const)[P.lfo.target];
  const lfoParams = (v: Voice): AudioParam[] => {
    switch (P.lfo.target) {
      case "pitch": return v.detunes;
      case "filter": return [v.filter.detune];
      case "amp": return [v.trem.gain];
      case "pan": return v.pan ? [v.pan.pan] : [];
    }
  };
  const tremBase = (): number => (P.lfo.target === "amp" ? 1 - P.lfo.depth * 0.5 : 1);
  function applyLfo(): void {
    const t = ctx.currentTime;
    lfo.type = P.lfo.wave;
    lfo.frequency.setValueAtTime(P.lfo.sync ? syncRate(P.lfo.sync, P.bpm) : P.lfo.rate, t);
    lfoAmt.gain.setValueAtTime(lfoScale(), t);
  }
  function rewire(): void {
    quiet(lfoAmt);
    for (const v of voices) { v.trem.gain.setValueAtTime(tremBase(), ctx.currentTime); for (const p of lfoParams(v)) lfoAmt.connect(p); }
  }
  applyLfo();

  const cutoffFor = (note: number): number => Math.min(20000, Math.max(20, P.filter.cutoff * 2 ** (((note - 60) / 12) * P.filter.keyTrack)));
  const done = (v: Voice): void => { voices = voices.filter((x) => x !== v); for (const n of v.nodes) quiet(n); };
  const prune = (): void => { const now = ctx.currentTime; for (const v of voices) if (v.released && v.end <= now) done(v); };
  const publish = (): void => {
    held.set(P.mode === "mono" ? [...new Set(stack)].sort((a, b) => a - b) : [...new Set(voices.filter((v) => !v.released).map((v) => v.note))].sort((a, b) => a - b));
  };

  function glideTo(v: Voice, note: number, t: number, time: number): void {
    for (const f of v.freq) {
      const target = midiToFreq(note) * f.mul;
      if (time > 0) { f.p.cancelScheduledValues(t); f.p.setValueAtTime(f.p.value || target, t); f.p.exponentialRampToValueAtTime(target, t + time); } else f.p.setValueAtTime(target, t);
    }
    v.note = note;
  }

  function release(v: Voice, t: number, fast = false): void {
    if (v.released && !fast) return;
    const r = fast ? 0.01 : P.ampEnv.release;
    v.released = true;
    envOff(v.amp.gain as Param, t, 0, r);
    if (!fast) envOff(v.filter.frequency as Param, t, cutoffFor(v.note), P.filterEnv.release);
    v.end = t + r * 1.2 + 0.05;
    for (const s of v.srcs) stopAt(s, v.end);
  }

  function voice(note: number, vel: number, t: number, from: number | null): Voice {
    const filter = ctx.createBiquadFilter(), amp = ctx.createGain(), trem = ctx.createGain(), pan = panner(ctx, 0);
    filter.type = P.filter.type; filter.Q.value = P.filter.resonance;
    amp.gain.value = 0; trem.gain.value = tremBase();
    chain(filter, amp, trem, pan, out);
    const v: Voice = { note, start: t, released: false, end: Infinity, srcs: [], freq: [], detunes: [], filter, amp, trem, pan, nodes: [filter, amp, trem] };
    if (pan) v.nodes.push(pan);
    for (const oc of P.oscillators) {
      if (oc.level <= 0) continue;
      const n = oc.unison;
      for (let k = 0; k < n; k++) {
        const off = n > 1 ? (k / (n - 1)) * 2 - 1 : 0;
        const g = ctx.createGain();
        g.gain.value = oc.level / Math.sqrt(n);
        const sp = n > 1 && oc.spread > 0 ? panner(ctx, off * Math.min(1, oc.spread / 50) * 0.8) : null;
        let src: AudioScheduledSourceNode;
        if (oc.wave === "noise") {
          const b = ctx.createBufferSource();
          b.buffer = noise(ctx); b.loop = true;
          src = b;
        } else {
          const osc = ctx.createOscillator(), mul = 2 ** oc.octave;
          osc.type = oc.wave;
          osc.detune.value = oc.detune + off * oc.spread;
          const f = midiToFreq(note) * mul;
          if (from != null && P.glide > 0) { osc.frequency.setValueAtTime(midiToFreq(from) * mul, t); osc.frequency.exponentialRampToValueAtTime(f, t + P.glide); } else osc.frequency.setValueAtTime(f, t);
          v.freq.push({ p: osc.frequency, mul });
          v.detunes.push(osc.detune);
          src = osc;
        }
        chain(src, g, sp, filter);
        v.nodes.push(src, g); if (sp) v.nodes.push(sp);
        src.start(t);
        v.srcs.push(src);
      }
    }
    const first = v.srcs[0];
    if (first) first.onended = () => done(v);
    envOn(amp.gain, t, 0, Math.max(MIN, vel), P.ampEnv);
    const base = cutoffFor(note), top = Math.min(20000, Math.max(20, base * 2 ** P.filter.envAmount));
    envOn(filter.frequency, t, base, top, P.filterEnv, true);
    for (const p of lfoParams(v)) lfoAmt.connect(p);
    voices.push(v);
    return v;
  }

  // past the voice limit: the oldest released voice goes first, else the oldest one
  function steal(t: number): void {
    const live = voices.filter((v) => v.end > t);
    while (live.length >= P.voices) {
      const i = Math.max(0, live.findIndex((v) => v.released));
      const v = live.splice(i, 1)[0]!;
      release(v, t, true);
    }
  }

  const s: Synth = {
    output: out,
    activeNotes: held,
    noteOn(n, velocity = 0.8, time) {
      const note = toNote(n);
      if (note == null) return;
      const t = Math.max(time ?? 0, ctx.currentTime), vel = Math.min(1, Math.max(0, velocity));
      prune();
      if (P.mode === "mono") {
        const cur = voices.find((v) => !v.released);
        stack.splice(0, stack.length, ...stack.filter((x) => x !== note), note);
        if (cur) glideTo(cur, note, t, Math.max(P.glide, 0.005)); // legato: no new attack
        else { steal(t); voice(note, vel, t, P.glide > 0 ? lastNote : null); }
      } else {
        for (const v of voices) if (v.note === note && !v.released) release(v, t, true);
        steal(t);
        voice(note, vel, t, P.glide > 0 ? lastNote : null);
      }
      lastNote = note;
      publish();
    },
    noteOff(n, time) {
      const note = toNote(n);
      if (note == null) return;
      const t = Math.max(time ?? 0, ctx.currentTime);
      if (P.mode === "mono") {
        const top = stack[stack.length - 1];
        const i = stack.lastIndexOf(note);
        if (i >= 0) stack.splice(i, 1);
        const cur = voices.find((v) => !v.released);
        if (cur && note === top) {
          const back = stack[stack.length - 1];
          if (back != null) { glideTo(cur, back, t, Math.max(P.glide, 0.005)); lastNote = back; } else release(cur, t);
        }
      } else for (const v of voices) if (v.note === note && !v.released) release(v, t);
      publish();
    },
    allOff() {
      const t = ctx.currentTime;
      stack.length = 0;
      for (const v of voices) release(v, t);
      publish();
    },
    set(p) {
      const prev = P;
      P = normalizePatch(p, P);
      const t = ctx.currentTime;
      out.gain.setTargetAtTime(P.gain, t, 0.02);
      applyLfo();
      for (const v of voices) {
        v.filter.type = P.filter.type;
        v.filter.Q.setTargetAtTime(P.filter.resonance, t, 0.02);
      }
      if (prev.lfo.target !== P.lfo.target || prev.lfo.depth !== P.lfo.depth) rewire();
      if (prev.mode !== P.mode) { stack.length = 0; for (const v of voices) release(v, t); publish(); }
    },
    patch: () => P,
    connect(dest) { quiet(out); out.connect(dest); },
    dispose() {
      for (const v of [...voices]) { for (const src of v.srcs) stopAt(src, ctx.currentTime); done(v); }
      stopAt(lfo, ctx.currentTime); quiet(lfo); quiet(lfoAmt); quiet(out);
      stack.length = 0; held.set([]);
    },
  };
  return s;
}

// ------------------------------------------------------------------ sampler

/** One sample mapped over a key and velocity range. @tr Bir tuş ve hız aralığına eşlenmiş bir örnek. */
export interface SampleZone {
  /** The sound (null: silent until loaded). */ buffer: AudioBuffer | null;
  /** The note the sample is recorded at (default 60). */ root?: number | undefined;
  /** Lowest / highest note (default 0–127). */ lo?: number | undefined; hi?: number | undefined;
  /** Velocity range 0–1 (default 0–1). */ velLo?: number | undefined; velHi?: number | undefined;
  /** Start and end of the part played, seconds (trim). */ start?: number | undefined; end?: number | undefined;
  /** Loop between loopStart and loopEnd (seconds) while held. */ loop?: boolean | undefined; loopStart?: number | undefined; loopEnd?: number | undefined;
  /** Plays to its end; note-off does nothing (drums). */ oneShot?: boolean | undefined;
  /** Gain 0–2 (default 1). */ gain?: number | undefined;
  /** Transpose in semitones (fractions are cents). */ tune?: number | undefined;
  /** Pan −1…1. */ pan?: number | undefined;
  /** Amplitude envelope (default: 2 ms attack, full sustain, 60 ms release). */ env?: Partial<Envelope> | undefined;
  /** Choke group: a zone of the same group cuts this one off (open / closed hat). */ choke?: string | number | null | undefined;
}
export interface Sampler extends Instrument {
  /** The zones. */ zones(): SampleZone[];
  /** Replace the zones. */ setZones(zones: SampleZone[]): void;
  /** Fetch and decode a file; with `zone`, add it as a zone. */ load(url: string, zone?: Omit<SampleZone, "buffer">): Promise<AudioBuffer>;
}
export interface SamplerOptions extends InstrumentOptions {
  zones?: SampleZone[] | undefined;
  /** Voice limit (default 32). */ voices?: number | undefined;
  /** Master gain 0–1 (default 0.8). */ gain?: number | undefined;
}

/** Fetch an audio file and decode it on `ctx`. @tr Bir ses dosyasını indirip `ctx` üzerinde çöz. */
export async function loadBuffer(ctx: BaseAudioContext, url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

interface SVoice { note: number; zone: SampleZone; src: AudioBufferSourceNode; amp: GainNode; nodes: AudioNode[]; released: boolean; end: number; start: number }
const ZENV: Envelope = { attack: 0.002, decay: 0, sustain: 1, release: 0.06 };

/** Zones of samples played by note: `sampler(ctx, { zones: [{ buffer, root: 60 }] }).noteOn(64)`. @tr Notaya göre çalınan örnek bölgeleri. */
export function sampler(ctx: BaseAudioContext, opts: SamplerOptions = {}): Sampler {
  let zones = [...(opts.zones ?? [])];
  const out = outputOf(ctx, opts.gain ?? 0.8, opts);
  const held = signal<number[]>([]);
  let voices: SVoice[] = [];
  const publish = (): void => { held.set([...new Set(voices.filter((v) => !v.released).map((v) => v.note))].sort((a, b) => a - b)); };
  const done = (v: SVoice): void => { voices = voices.filter((x) => x !== v); for (const n of v.nodes) quiet(n); };
  const release = (v: SVoice, t: number, r: number): void => {
    v.released = true;
    envOff(v.amp.gain as Param, t, 0, r);
    v.end = t + r * 1.2 + 0.02;
    stopAt(v.src, v.end);
  };
  const matches = (z: SampleZone, note: number, vel: number): boolean =>
    !!z.buffer && note >= (z.lo ?? 0) && note <= (z.hi ?? 127) && vel >= (z.velLo ?? 0) && vel <= (z.velHi ?? 1);

  const s: Sampler = {
    output: out,
    activeNotes: held,
    noteOn(n, velocity = 0.8, time) {
      const note = toNote(n);
      if (note == null) return;
      const t = Math.max(time ?? 0, ctx.currentTime), vel = Math.min(1, Math.max(0, velocity));
      const now = ctx.currentTime;
      for (const v of [...voices]) if (v.released && v.end <= now) done(v);
      for (const z of zones) {
        if (!matches(z, note, vel)) continue;
        // a choke group cuts the others; the same note retriggers
        for (const v of voices) if (v.end > t && ((z.choke != null && v.zone.choke === z.choke) || (v.zone === z && v.note === note))) release(v, t, 0.01);
        const live = voices.filter((v) => v.end > t);
        while (live.length >= (opts.voices ?? 32)) release(live.shift()!, t, 0.01);
        const buf = z.buffer!, src = ctx.createBufferSource(), amp = ctx.createGain(), p = z.pan ? panner(ctx, z.pan) : null;
        src.buffer = buf;
        src.playbackRate.value = 2 ** ((note - (z.root ?? 60) + (z.tune ?? 0)) / 12);
        const a = clamp(z.start ?? 0, 0, buf.duration), b = clamp(z.end ?? buf.duration, a, buf.duration);
        if (z.loop && !z.oneShot) { src.loop = true; src.loopStart = z.loopStart ?? a; src.loopEnd = z.loopEnd ?? b; }
        amp.gain.value = 0;
        chain(src, amp, p, out);
        const e = env(z.env, ZENV), level = Math.max(MIN, vel * (z.gain ?? 1));
        envOn(amp.gain, t, 0, level, e);
        if (src.loop) src.start(t, a); else src.start(t, a, b - a);
        const v: SVoice = { note, zone: z, src, amp, nodes: [src, amp], released: false, end: src.loop ? Infinity : t + (b - a) / src.playbackRate.value, start: t };
        if (p) v.nodes.push(p);
        if (z.oneShot) v.released = true; // plays out; it is no longer "held"
        src.onended = () => done(v);
        voices.push(v);
      }
      publish();
    },
    noteOff(n, time) {
      const note = toNote(n);
      if (note == null) return;
      const t = Math.max(time ?? 0, ctx.currentTime);
      for (const v of voices) if (v.note === note && !v.released) release(v, t, env(v.zone.env, ZENV).release);
      publish();
    },
    allOff() { const t = ctx.currentTime; for (const v of voices) if (!v.released) release(v, t, env(v.zone.env, ZENV).release); publish(); },
    zones: () => zones,
    setZones(z) { zones = [...z]; },
    async load(url, zone) {
      const buffer = await loadBuffer(ctx, url);
      if (zone) zones = [...zones, { ...zone, buffer }];
      return buffer;
    },
    connect(dest) { quiet(out); out.connect(dest); },
    dispose() { for (const v of [...voices]) { stopAt(v.src, ctx.currentTime); done(v); } quiet(out); held.set([]); },
  };
  return s;
}

// ------------------------------------------------------------------ default kit (rendered offline, no files)

/** The sounds of the built-in kit, in pad order. @tr Yerleşik setin sesleri, ped sırasıyla. */
export const KIT_SOUNDS = ["kick", "snare", "clap", "hat", "openHat", "tomLow", "tomMid", "tomHigh", "rim", "cowbell", "shaker", "crash", "stab", "bass", "zap", "blip"] as const;
export type KitSound = (typeof KIT_SOUNDS)[number];

// a layer: [wave, f0, f1 (pitch drop target), sweep s, decay s, level, filter?, at offsets?]
type Layer = [w: Wave, f0: number, f1: number, sweep: number, decay: number, level: number, filter?: [FilterType, number, number?], at?: number[]];
const KIT: Record<KitSound, Layer[] | [preset: string, notes: number[], length: number]> = {
  kick: [["sine", 150, 42, 0.12, 0.45, 1], ["triangle", 2400, 200, 0.01, 0.015, 0.4]],
  snare: [["noise", 0, 0, 0, 0.2, 0.7, ["highpass", 1500]], ["triangle", 220, 160, 0.06, 0.1, 0.6]],
  clap: [["noise", 0, 0, 0, 0.22, 0.8, ["bandpass", 1200, 1.4], [0, 0.012, 0.024]]],
  hat: [["noise", 0, 0, 0, 0.05, 0.5, ["highpass", 7500]]],
  openHat: [["noise", 0, 0, 0, 0.35, 0.45, ["highpass", 7000]]],
  tomLow: [["sine", 110, 75, 0.3, 0.4, 0.9]],
  tomMid: [["sine", 160, 110, 0.25, 0.35, 0.9]],
  tomHigh: [["sine", 230, 160, 0.2, 0.3, 0.9]],
  rim: [["triangle", 1700, 1600, 0.02, 0.03, 0.6], ["noise", 0, 0, 0, 0.02, 0.3, ["highpass", 4000]]],
  cowbell: [["square", 540, 540, 0, 0.3, 0.35, ["bandpass", 800, 2]], ["square", 800, 800, 0, 0.3, 0.3, ["bandpass", 800, 2]]],
  shaker: [["noise", 0, 0, 0, 0.08, 0.4, ["bandpass", 5500, 1.2]]],
  crash: [["noise", 0, 0, 0, 1.3, 0.45, ["highpass", 4000]]],
  stab: ["Pluck", [60, 64, 67, 71], 0.25],
  bass: ["Sub Bass", [36], 0.35],
  zap: [["square", 1400, 70, 0.16, 0.18, 0.4]],
  blip: [["sine", 1320, 1320, 0, 0.09, 0.6]],
};

function hit(oc: BaseAudioContext, layers: Layer[], out: AudioNode): number {
  let len = 0;
  for (const [w, f0, f1, sweep, decay, level, filt, at] of layers) {
    for (const t of at ?? [0]) {
      let src: AudioScheduledSourceNode;
      if (w === "noise") { const b = oc.createBufferSource(); b.buffer = noise(oc); src = b; } else {
        const osc = oc.createOscillator(); osc.type = w;
        osc.frequency.setValueAtTime(f0, t);
        if (sweep > 0 && f1 > 0 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + sweep);
        src = osc;
      }
      const g = oc.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.001);
      g.gain.exponentialRampToValueAtTime(MIN, t + decay);
      const f = filt ? oc.createBiquadFilter() : null;
      if (f && filt) { f.type = filt[0]; f.frequency.value = filt[1]; f.Q.value = filt[2] ?? 0.7; }
      chain(src, f, g, out);
      src.start(t); src.stop(t + decay + 0.02);
      len = Math.max(len, t + decay + 0.05);
    }
  }
  return len;
}
const kitLength = (k: KitSound): number => {
  const r = KIT[k];
  return typeof r[0] === "string" ? (r[2] as number) + 0.6 : Math.max(...(r as Layer[]).map((l) => Math.max(...(l[7] ?? [0])) + l[4] + 0.05));
};

export interface KitOptions {
  /** Makes the offline context (default `new OfflineAudioContext`); tests hand in a fake. */
  offline?: ((channels: number, length: number, sampleRate: number) => OfflineAudioContext) | undefined;
  /** Only these sounds (default all of KIT_SOUNDS). */
  sounds?: readonly KitSound[] | undefined;
}
/**
 * The built-in kit, rendered with an OfflineAudioContext from oscillators, noise and the synth (no files, no network).
 * Resolves to {} without OfflineAudioContext. @tr Yerleşik set: osilatör, gürültü ve synth ile çevrimdışı çizilir (dosya yok).
 */
export async function kitBuffers(ctx: { sampleRate: number }, o: KitOptions = {}): Promise<Partial<Record<KitSound, AudioBuffer>>> {
  const OAC = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
  const make = o.offline ?? (OAC ? (c: number, l: number, r: number) => new OAC(c, l, r) : null);
  if (!make) return {};
  const rate = ctx.sampleRate || 44100;
  const entries = await Promise.all((o.sounds ?? KIT_SOUNDS).map(async (k) => {
    const oc = make(1, Math.ceil(kitLength(k) * rate), rate);
    const r = KIT[k];
    if (typeof r[0] === "string") {
      const [name, notes, len] = r as [string, number[], number];
      const s = synth(oc, PRESETS[name] ?? {}, { destination: oc.destination });
      for (const n of notes) s.noteOn(n, 0.9, 0);
      for (const n of notes) s.noteOff(n, len);
    } else hit(oc, r as Layer[], oc.destination);
    return [k, await oc.startRendering()] as const;
  }));
  return Object.fromEntries(entries);
}

/** The sequencer's default row ids → kit sounds (StepSequencer DEFAULT_TRACKS). @tr Sıralayıcının varsayılan satır kimlikleri → set sesleri. */
export const KIT_ROWS: Readonly<Record<string, KitSound>> = { kick: "kick", snare: "snare", clap: "clap", hat: "hat", open: "openHat", tom: "tomMid", rim: "rim" };

export interface KitVoiceOptions extends KitOptions {
  /** Row id → kit sound, merged over KIT_ROWS (a row id that is itself a kit sound plays that sound). @tr Satır kimliği → set sesi, KIT_ROWS'un üzerine. */
  map?: Readonly<Record<string, KitSound>> | undefined;
  /** Where the hits go (default the context's destination). @tr Vuruşların gittiği yer (varsayılan bağlamın çıkışı). */
  destination?: AudioNode | undefined;
  /** Overall level 0–1 (default 0.9). @tr Genel seviye 0–1 (varsayılan 0.9). */
  gain?: number | undefined;
}
/** A voice that plays the built-in kit: `(row, time, velocity)`; `ready` resolves once the kit is rendered. @tr Yerleşik seti çalan bir ses; `ready` set çizilince çözülür. */
export interface KitVoice {
  (row: { id: string; volume?: number | undefined }, time: number, velocity: number): void;
  readonly ready: Promise<void>;
}
/**
 * An opt-in voice for StepSequencer (or any `(row, time, velocity)` caller) on the built-in kit: renders it once with
 * kitBuffers, then plays a buffer per hit at its audio time. Rows map by id (kick, snare, clap, hat, open, tom, rim, or
 * any KIT_SOUNDS name); hits before the kit is ready, unknown rows and a null context are silent.
 * `<StepSequencer voice={kitVoice(audioContext())} />`
 * @tr StepSequencer için isteğe bağlı, yerleşik setle çalan ses: set bir kez çizilir, her vuruş kendi ses zamanında bir arabellek çalar.
 */
export function kitVoice(ctx: BaseAudioContext | null | undefined, o: KitVoiceOptions = {}): KitVoice {
  let kit: Partial<Record<KitSound, AudioBuffer>> = {}, loaded = false;
  // hits that arrive while the kit is still rendering wait for it; those whose time has not passed then still sound
  // (the clock schedules ahead, so the first beats after the first Play are not lost)
  let waiting: [row: Parameters<KitVoice>[0], time: number, velocity: number][] = [];
  const map: Record<string, KitSound> = { ...KIT_ROWS, ...o.map };
  const ready = ctx ? kitBuffers(ctx, o).then((k) => { kit = k; }, () => {}).then(() => {
    loaded = true;
    const late = waiting; waiting = [];
    for (const [row, time, v] of late) if (time >= ctx.currentTime - 0.01) voice(row, time, v);
  }) : Promise.resolve();
  const voice = ((row, time, velocity) => {
    if (ctx && !loaded) { if (velocity > 0 && waiting.length < 256) waiting.push([row, time, velocity]); return; }
    const name = map[row.id] ?? ((KIT_SOUNDS as readonly string[]).includes(row.id) ? row.id as KitSound : undefined);
    const buf = name && kit[name];
    if (!ctx || !buf || velocity <= 0) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    g.gain.value = clamp(velocity, 0, 1) * (row.volume ?? 1) * (o.gain ?? 0.9);
    src.connect(g); g.connect(o.destination ?? ctx.destination);
    src.onended = () => { src.disconnect(); g.disconnect(); };
    src.start(Math.max(time, ctx.currentTime));
  }) as KitVoice;
  Object.defineProperty(voice, "ready", { value: ready });
  return voice;
}

// ------------------------------------------------------------------ Web MIDI (off unless called)

/** A MIDI input device. @tr Bir MIDI giriş aygıtı. */
export interface MidiDevice { id: string; name: string; manufacturer: string }
/** A decoded MIDI message (note on with velocity 0 is a note off). @tr Çözülmüş MIDI iletisi. */
export interface MidiMessage { type: "on" | "off" | "cc" | "other"; channel: number; a: number; b: number }
/** Decode the bytes of a MIDI message. @tr Bir MIDI iletisinin baytlarını çöz. */
export function parseMidi(data: ArrayLike<number>): MidiMessage {
  const st = data[0] ?? 0, a = data[1] ?? 0, b = data[2] ?? 0, kind = st & 0xf0, channel = (st & 0x0f) + 1;
  const type = kind === 0x90 ? (b > 0 ? "on" : "off") : kind === 0x80 ? "off" : kind === 0xb0 ? "cc" : "other";
  return { type, channel, a, b };
}
export interface MidiInputOptions {
  /** A key went down: note, velocity 0–1, channel 1–16. */ onNoteOn?: ((note: number, velocity: number, channel: number) => void) | undefined;
  /** A key came up. */ onNoteOff?: ((note: number, channel: number) => void) | undefined;
  /** A control change: number, value 0–1, channel. */ onCC?: ((cc: number, value: number, channel: number) => void) | undefined;
  /** Only this device (id, name, or a test); default every input. */ device?: string | ((d: MidiDevice) => boolean) | undefined;
  /** Where `requestMIDIAccess` lives (default `navigator`; tests hand in a fake). */ navigator?: { requestMIDIAccess?: (o?: { sysex?: boolean }) => Promise<unknown> } | undefined;
}
export interface MidiInput {
  /** The connected inputs. */ devices: Accessor<MidiDevice[]>;
  /** null, or "unsupported" / "denied" / the error's message. */ error: Accessor<string | null>;
  /** Settles once access was granted or refused. */ ready: Promise<void>;
  /** Stop listening. */ stop(): void;
}
interface MidiPortLike extends EventTarget { id: string; name?: string | null; manufacturer?: string | null; state?: string }
interface MidiAccessLike extends EventTarget { inputs: { forEach(fn: (p: MidiPortLike) => void): void } }

/**
 * Listen to MIDI keyboards (asks the browser for MIDI access; call it from a click). Without Web MIDI, or when the
 * user refuses, `error()` says why and nothing else happens. @tr MIDI klavyeleri dinle (tarayıcıdan izin ister).
 */
export function midiInput(o: MidiInputOptions = {}): MidiInput {
  const devices = signal<MidiDevice[]>([]), error = signal<string | null>(null);
  let stopped = false, access: MidiAccessLike | null = null;
  const bound: MidiPortLike[] = [];
  const nav = o.navigator ?? (globalThis as { navigator?: MidiInputOptions["navigator"] }).navigator;
  const onMsg = (e: Event): void => {
    const m = parseMidi((e as Event & { data?: Uint8Array }).data ?? []);
    if (m.type === "on") o.onNoteOn?.(m.a, m.b / 127, m.channel);
    else if (m.type === "off") o.onNoteOff?.(m.a, m.channel);
    else if (m.type === "cc") o.onCC?.(m.a, m.b / 127, m.channel);
  };
  const wanted = (d: MidiDevice): boolean => !o.device || (typeof o.device === "function" ? o.device(d) : d.id === o.device || d.name === o.device);
  const unbind = (): void => { for (const p of bound.splice(0)) p.removeEventListener("midimessage", onMsg); };
  const refresh = (): void => {
    if (!access || stopped) return;
    unbind();
    const list: MidiDevice[] = [];
    access.inputs.forEach((p) => {
      if (p.state === "disconnected") return;
      const d = { id: p.id, name: p.name ?? p.id, manufacturer: p.manufacturer ?? "" };
      list.push(d);
      if (wanted(d)) { p.addEventListener("midimessage", onMsg); bound.push(p); }
    });
    devices.set(list);
  };
  const ready = (async () => {
    if (typeof nav?.requestMIDIAccess !== "function") { error.set("unsupported"); return; }
    try {
      access = (await nav.requestMIDIAccess({ sysex: false })) as MidiAccessLike;
      if (stopped) return;
      access.addEventListener("statechange", refresh);
      refresh();
    } catch (e) {
      const name = (e as { name?: string })?.name;
      error.set(name === "SecurityError" || name === "NotAllowedError" ? "denied" : String((e as Error)?.message ?? e));
    }
  })();
  return {
    devices, error, ready,
    stop() { stopped = true; unbind(); access?.removeEventListener("statechange", refresh); access = null; },
  };
}
