// march/studio/sounds: procedural sounds, all synthesized at runtime (no files, nothing recorded, nothing licensed).
//   whoosh(ctx, { direction: "up" }).play()            one-shots: whoosh, swipe, pop, click, tick, success, error, notify, toggle
//   renderSound("pop", {}, 44100) → Float32Array      the same sound as plain samples (no Web Audio: tests, WAV export)
//   encodeWav({ channels: [samples], sampleRate })      a WAV file of them (march/media-out/wav)
//   noise(ctx, "pink").start()                         white / pink (Paul Kellet) / brown (integrated) looping noise
//   ambient(ctx, "rain", { intensity: 0.6 }).start()   rain, forest, café, waves, fire, night soundscapes
//   binaural(ctx, { preset: "alpha" }).start()         stereo focus beats (headphones; relaxation, not medicine)
//   granular(ctx, buffer, { density: 24 }).start()     a grain cloud scheduled ahead on the audio clock
//   sleepTimer(30, { gain: master, fade: 60 })         fades a gain to silence, then ends; reactive remaining time
// One-shots are rendered once per (name, options, sample rate) by a few lines of plain DSP into a Float32Array, then
// copied into one AudioBuffer per context (both cached). Soundscapes are short loops baked the same way (events such as
// raindrops, birds, cup clinks, crackles and crickets are in the loop), so nothing is scheduled by a timer: they keep
// playing in a hidden tab, which a sleep sound must. Only the granular engine schedules ahead, on the motion engine's
// essential frame clock (`onFrame(…, { essential: true })`): no private loop.
//
// Semantic pseudocode (docs/internal/semantic-map.md vocabulary):
//   STATE intensity, playing, granular params, read head, timer remaining
//   DERIVE grain amplitude (density × size), binaural right frequency (base + beat), timer progress
//   TIMER frame (granular lookahead: onFrame essential)      TIMER delay (sleep timer tick: later)
//   CLEANUP stop (sources stopped on the audio clock, frame and timers released)
import { signal, computed, type Accessor } from "../core/reactive.ts";
import { onFrame } from "../motion/engine/clock.ts";
import { later } from "../core/util.ts";

type Ctx = BaseAudioContext;
const TAU = Math.PI * 2;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** A seeded random source 0–1 (renders are the same every time, so they can be cached and tested). */
export function seeded(seed = 1): () => number {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** A state-variable filter run per sample (cutoff may change every sample: sweeps). Returns low / band / high pass. */
function svf(rate: number): (x: number, cutoff: number, damping: number) => { lp: number; bp: number; hp: number } {
  let lp = 0, bp = 0;
  const out = { lp: 0, bp: 0, hp: 0 };
  return (x, fc, q) => {
    const f = 2 * Math.sin((Math.PI * Math.min(fc, rate / 6)) / rate);
    const hp = x - lp - q * bp;
    bp += f * hp; lp += f * bp;
    out.lp = lp; out.bp = bp; out.hp = hp;
    return out;
  };
}

// ------------------------------------------------------------------ one-shots

/** Names of the one-shot sounds. @tr Tek atımlık seslerin adları. */
export type OneShotName = "whoosh" | "swipe" | "pop" | "click" | "tick" | "success" | "error" | "notify" | "toggle";
/** Every one-shot, in a calm display order. @tr Her tek atımlık ses, sakin bir gösterim sırasıyla. */
export const ONE_SHOTS: readonly OneShotName[] = ["whoosh", "swipe", "pop", "click", "tick", "toggle", "success", "notify", "error"];

/** Options of a one-shot (each sound reads the ones it knows). @tr Tek atımlık sesin seçenekleri (her ses bildiklerini okur). */
export interface OneShotOptions {
  /** Length in seconds (whoosh 0.45, swipe 0.18; others have their own). @tr Saniye cinsinden uzunluk. */
  duration?: number | undefined;
  /** Sweep direction of a whoosh / swipe. @tr Whoosh / swipe süpürmesinin yönü. */
  direction?: "up" | "down" | undefined;
  /** 0–1: darker to brighter (filter range, overtones). Default 0.5. @tr 0–1: koyudan parlağa. Varsayılan 0,5. */
  brightness?: number | undefined;
  /** Base pitch in Hz (each sound has its own default). @tr Hz cinsinden temel perde. */
  pitch?: number | undefined;
  /** Loudness 0–1 baked into the samples (default 0.8). @tr Örneklere işlenen ses düzeyi 0–1 (varsayılan 0,8). */
  volume?: number | undefined;
  /** toggle: the on sound (rising) or the off sound (falling). Default true. @tr toggle: açılma (yükselen) ya da kapanma (düşen) sesi. */
  on?: boolean | undefined;
  /** Seed of the noise (the same seed, the same sound). @tr Gürültünün tohumu (aynı tohum, aynı ses). */
  seed?: number | undefined;
}

/** A one-shot ready on a context. @tr Bir bağlamda hazır tek atımlık ses. */
export interface OneShot {
  /** The rendered sound. @tr Çizilmiş ses. */
  readonly buffer: AudioBuffer;
  /** Play it at `time` (context seconds; default now) into `destination` (default the speakers). Returns the source. @tr `time` anında çal. */
  play(time?: number, o?: { volume?: number | undefined; destination?: AudioNode | undefined }): AudioBufferSourceNode;
}

// a decaying partial: sin at `f` Hz from `t0` with an exponential decay `k` (1/s) and a short attack
const partial = (d: Float32Array, rate: number, t0: number, f: number, amp: number, k: number, attack = 0.002, glide = 0): void => {
  const i0 = Math.floor(t0 * rate);
  let ph = 0;
  for (let i = i0; i < d.length; i++) {
    const t = (i - i0) / rate, env = Math.min(1, t / attack) * Math.exp(-k * t);
    if (env < 1e-4 && t > attack) break;
    ph += (TAU * f * (1 + glide * Math.exp(-t * 60))) / rate;
    d[i] = d[i]! + amp * env * Math.sin(ph);
  }
};

const shotLength: Record<OneShotName, number> = { whoosh: 0.45, swipe: 0.18, pop: 0.12, click: 0.03, tick: 0.03, success: 0.6, error: 0.36, notify: 0.9, toggle: 0.1 };

/**
 * The samples of a one-shot (mono, −1…1), rendered by plain DSP: no Web Audio needed (tests, WAV export, a worker).
 * @tr Tek atımlık sesin örnekleri (tek kanal, −1…1), düz DSP ile çizilir: Web Audio gerekmez.
 */
export function renderSound(name: OneShotName, o: OneShotOptions = {}, rate = 44100): Float32Array {
  const dur = clamp(o.duration ?? shotLength[name] ?? 0.2, 0.005, 4);
  const d = new Float32Array(Math.max(1, Math.round(dur * rate)));
  const bright = clamp(o.brightness ?? 0.5, 0, 1), rnd = seeded(o.seed ?? 7);
  const vol = clamp(o.volume ?? 0.8, 0, 1);
  if (name === "whoosh" || name === "swipe") {
    // noise through a resonant band-pass whose centre sweeps; the loudness swells to 60 % and falls away
    const f = svf(rate), up = (o.direction ?? "up") === "up";
    const lo = name === "swipe" ? 900 : 250, hi = (name === "swipe" ? 4000 : 2200) * (0.5 + bright * 1.5);
    for (let i = 0; i < d.length; i++) {
      const x = i / d.length, sweep = up ? x : 1 - x;
      const fc = lo * (hi / lo) ** (sweep * sweep * (3 - 2 * sweep));
      const env = x < 0.6 ? Math.sin((x / 0.6) * Math.PI * 0.5) ** 2 : Math.cos(((x - 0.6) / 0.4) * Math.PI * 0.5) ** 2;
      d[i] = f(rnd() * 2 - 1, fc, 0.35).bp * env * 1.6;
    }
  } else if (name === "pop") {
    const p = o.pitch ?? 520;
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate;
      ph += (TAU * p * (1 + 1.4 * Math.exp(-t * 55))) / rate;
      d[i] = Math.sin(ph) * Math.min(1, t / 0.001) * Math.exp(-t * (30 + 20 * (1 - bright)));
    }
  } else if (name === "click" || name === "tick") {
    const f = svf(rate), p = o.pitch ?? (name === "tick" ? 3200 : 1800);
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, env = Math.exp(-t * (name === "tick" ? 420 : 260));
      d[i] = (f(rnd() * 2 - 1, p * (0.7 + bright), 0.5).bp * 0.9 + Math.sin(TAU * p * t) * 0.5) * env;
    }
  } else if (name === "success") {
    // a rising two-note chime: the base and its fifth, a bell overtone on each
    const p = o.pitch ?? 660;
    for (const [at, f] of [[0, p], [0.09, p * 1.5]] as const) {
      partial(d, rate, at, f, 0.55, 7);
      partial(d, rate, at, f * 2, 0.12 + 0.2 * bright, 14);
    }
  } else if (name === "error") {
    // two soft low buzzes: odd partials (a rounded square), gentle attack, no harshness
    const p = o.pitch ?? 190;
    for (const at of [0, 0.17]) for (const [k, a] of [[1, 0.5], [3, 0.16 * (0.5 + bright)], [5, 0.06 * bright]] as const) {
      const i0 = Math.floor(at * rate), n = Math.floor(0.13 * rate);
      for (let i = 0; i < n && i0 + i < d.length; i++) {
        const t = i / rate, env = Math.sin((Math.PI * i) / n) ** 1.5;
        d[i0 + i] = d[i0 + i]! + a * env * Math.sin(TAU * p * k * t);
      }
    }
  } else if (name === "notify") {
    // a bell: a grace note a fourth below, then the main tone with an inharmonic partial
    const p = o.pitch ?? 880;
    partial(d, rate, 0, p * 0.75, 0.25, 12);
    partial(d, rate, 0.07, p, 0.5, 4.5);
    partial(d, rate, 0.07, p * 2.76, 0.1 + 0.15 * bright, 9);
  } else {
    // toggle: two quick ticks, rising when it turns on, falling when it turns off
    const p = o.pitch ?? 900, on = o.on !== false, a = on ? p : p * 1.5, b = on ? p * 1.5 : p;
    partial(d, rate, 0, a, 0.45, 90, 0.001);
    partial(d, rate, 0.045, b, 0.5, 80, 0.001);
  }
  // normalize to the volume and fade the last 3 ms (no click at the end)
  let top = 0; for (let i = 0; i < d.length; i++) top = Math.max(top, Math.abs(d[i]!));
  const g = top > 0 ? vol / top : 0, tail = Math.min(d.length, Math.round(0.003 * rate));
  for (let i = 0; i < d.length; i++) d[i] = d[i]! * g * (i >= d.length - tail ? (d.length - i) / tail : 1);
  return d;
}

const rendered = new Map<string, Float32Array>();
const buffers = new WeakMap<object, Map<string, AudioBuffer>>();
/** One AudioBuffer per context and key, filled once from `make(rate)`. */
function cachedBuffer(ctx: Ctx, key: string, make: (rate: number) => Float32Array | Float32Array[]): AudioBuffer {
  let m = buffers.get(ctx);
  if (!m) buffers.set(ctx, (m = new Map()));
  let b = m.get(key);
  if (b) return b;
  const made = make(ctx.sampleRate), chans = Array.isArray(made) ? made : [made];
  b = ctx.createBuffer(chans.length, chans[0]!.length, ctx.sampleRate);
  chans.forEach((c, i) => b!.getChannelData(i).set(c));
  m.set(key, b);
  return b;
}

/**
 * A one-shot on `ctx`: rendered once (per name, options and sample rate) and cached; `play()` as often as you like.
 * @tr `ctx` üzerinde tek atımlık ses: bir kez çizilir ve saklanır; `play()` istediğin kadar.
 */
export function oneShot(ctx: Ctx, name: OneShotName, o: OneShotOptions = {}): OneShot {
  const key = `${name} ${JSON.stringify(o)}`;
  const buffer = cachedBuffer(ctx, key, (rate) => {
    const k = `${key} ${rate}`;
    let d = rendered.get(k);
    if (!d) { d = renderSound(name, o, rate); if (rendered.size > 64) rendered.clear(); rendered.set(k, d); }
    return d;
  });
  return {
    buffer,
    play(time, p = {}) {
      const src = ctx.createBufferSource(); src.buffer = buffer;
      let out: AudioNode = src;
      if (p.volume != null && p.volume !== 1) { const g = ctx.createGain(); g.gain.value = p.volume; src.connect(g); out = g; }
      out.connect(p.destination ?? ctx.destination);
      src.start(time ?? 0);
      return src;
    },
  };
}
/** A whoosh: band-passed noise sweeping up or down. @tr Yukarı ya da aşağı süpüren bant geçiren gürültü. */
export const whoosh = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "whoosh", o);
/** A short bright swipe. @tr Kısa, parlak bir kaydırma sesi. */
export const swipe = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "swipe", o);
/** A round pop (a sine with a falling pitch). @tr Yuvarlak bir pop (perdesi düşen sinüs). */
export const pop = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "pop", o);
/** A soft click. @tr Yumuşak bir tık. */
export const click = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "click", o);
/** A tiny high tick. @tr Küçük, tiz bir tik. */
export const tick = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "tick", o);
/** A rising two-note chime. @tr Yükselen iki notalı çan. */
export const success = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "success", o);
/** A soft low double buzz. @tr Yumuşak, pes, çift vızıltı. */
export const error = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "error", o);
/** A bell with a grace note. @tr Süs notalı bir çan. */
export const notify = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "notify", o);
/** Two ticks: rising (`on`, default) or falling. @tr İki tik: yükselen (`on`, varsayılan) ya da düşen. */
export const toggle = (ctx: Ctx, o?: OneShotOptions): OneShot => oneShot(ctx, "toggle", o);

// ------------------------------------------------------------------ noise

/** Noise colours. @tr Gürültü renkleri. */
export type NoiseColor = "white" | "pink" | "brown";

/**
 * `length` samples of noise that loop without a seam (the end is cross-faded into the start). Pink: Paul Kellet's
 * filter; brown: integrated white noise (leaky). @tr Dikişsiz dönen `length` örneklik gürültü.
 */
export function noiseSamples(color: NoiseColor, length: number, seed = 3): Float32Array {
  const fade = Math.min(2048, Math.floor(length / 4)), all = new Float32Array(length + fade), rnd = seeded(seed);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < all.length; i++) {
    const w = rnd() * 2 - 1;
    if (color === "pink") {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      all[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else if (color === "brown") { last = (last + 0.02 * w) / 1.02; all[i] = last * 3.5; }
    else all[i] = w * 0.5;
  }
  return loopable(all, fade);
}
/** Fold the extra `fade` samples at the end into the start: the loop point is continuous. */
function loopable(all: Float32Array, fade: number): Float32Array {
  const n = all.length - fade, d = all.subarray(0, n);
  for (let i = 0; i < fade; i++) { const a = i / fade; d[i] = d[i]! * a + all[n + i]! * (1 - a); }
  return d;
}

/** A playing (or ready) sound layer. @tr Çalan (ya da hazır) bir ses katmanı. */
export interface SoundLayer {
  /** Its output gain (connected to the destination; connect it elsewhere if you like). @tr Çıkış kazancı. */
  readonly output: GainNode;
  /** True between start() and stop(). @tr start() ile stop() arasında true. */
  readonly playing: Accessor<boolean>;
  /** Start, fading in over `fade` seconds (default 0.6). @tr Başlat, `fade` saniyede yükselerek. */
  start(fade?: number): void;
  /** Fade out over `fade` seconds (default 0.6), then stop. @tr `fade` saniyede kısarak durdur. */
  stop(fade?: number): void;
}
/** A noise source. @tr Bir gürültü kaynağı. */
export interface NoiseLayer extends SoundLayer {
  /** Loudness 0–1 (glides). @tr Ses düzeyi 0–1 (kayarak). */
  set(gain: number): void;
}

const ramp = (p: AudioParam, ctx: Ctx, to: number, sec: number): void => {
  const t = ctx.currentTime;
  p.cancelScheduledValues(t); p.setValueAtTime(p.value, t);
  if (sec > 0) p.linearRampToValueAtTime(to, t + sec); else p.setValueAtTime(to, t);
};

/** Starts loop sources into a gain on start(), fades and stops them on stop(). */
function layerOf(ctx: Ctx, destination: AudioNode | undefined, build: (into: GainNode) => AudioScheduledSourceNode[], level: () => number): SoundLayer & { out: GainNode } {
  const output = ctx.createGain(); output.gain.value = 0;
  output.connect(destination ?? ctx.destination);
  const playing = signal(false);
  let live: AudioScheduledSourceNode[] = [];
  return {
    output, out: output, playing,
    start(fade = 0.6) {
      if (playing.peek()) return;
      live = build(output);
      for (const s of live) s.start(ctx.currentTime);
      ramp(output.gain, ctx, level(), fade);
      playing.set(true);
    },
    stop(fade = 0.6) {
      if (!playing.peek()) return;
      ramp(output.gain, ctx, 0, fade);
      const end = ctx.currentTime + Math.max(0, fade) + 0.05;
      for (const s of live) { try { s.stop(end); } catch { /* already stopped */ } }
      live = [];
      playing.set(false);
    },
  };
}
const loopSource = (ctx: Ctx, buffer: AudioBuffer, into: AudioNode, offset = 0): AudioBufferSourceNode => {
  const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.connect(into);
  // a random-looking but fixed start inside the loop, so two layers on one buffer do not line up
  const st = s.start.bind(s);
  s.start = ((when?: number) => st(when ?? 0, offset % (buffer.duration || 1))) as typeof s.start;
  return s;
};

/**
 * Looping noise: `noise(ctx, "pink", { gain: 0.4 }).start()`. Four seconds of seamless noise, cached per context.
 * @tr Dönen gürültü: dört saniyelik dikişsiz gürültü, bağlam başına saklanır.
 */
export function noise(ctx: Ctx, color: NoiseColor = "white", o: { gain?: number | undefined; destination?: AudioNode | undefined } = {}): NoiseLayer {
  let gain = clamp(o.gain ?? 0.5, 0, 1);
  const buf = cachedBuffer(ctx, `noise ${color}`, (rate) => noiseSamples(color, Math.floor(rate * 4), color.length));
  const l = layerOf(ctx, o.destination, (into) => [loopSource(ctx, buf, into)], () => gain);
  return { ...l, set(g) { gain = clamp(g, 0, 1); if (l.playing.peek()) ramp(l.out.gain, ctx, gain, 0.15); } };
}

// ------------------------------------------------------------------ soundscapes

/** The soundscapes. @tr Ses manzaraları. */
export type AmbientKind = "rain" | "forest" | "cafe" | "waves" | "fire" | "night";
/** Every soundscape. @tr Her ses manzarası. */
export const AMBIENTS: readonly AmbientKind[] = ["rain", "forest", "cafe", "waves", "fire", "night"];

/** A soundscape. @tr Bir ses manzarası. */
export interface Ambient extends SoundLayer {
  readonly kind: AmbientKind;
  /** 0–1 (reactive). @tr 0–1 (tepkisel). */
  readonly intensity: Accessor<number>;
  /** Change the intensity (glides). @tr Yoğunluğu değiştir (kayarak). */
  set(intensity: number): void;
}

// baked loop layers: (rate, seconds) → samples; events are placed by a seeded random source
type Baker = (rate: number) => Float32Array;
const bake = (sec: number, seed: number, fn: (d: Float32Array, rate: number, rnd: () => number) => void): Baker => (rate) => {
  const fade = Math.floor(rate * 0.25), all = new Float32Array(Math.floor(sec * rate) + fade);
  fn(all, rate, seeded(seed));
  return loopable(all, fade);
};
// a raindrop: a short "plink" (rising sine) under a tick of noise
const drops = bake(7, 11, (d, rate, rnd) => {
  for (let k = 0; k < 7 * 70; k++) {
    const at = rnd() * (d.length / rate - 0.05), f = 1800 + rnd() * 3200, a = 0.04 + rnd() * rnd() * 0.25;
    partial(d, rate, at, f, a, 120 + rnd() * 120, 0.0005, -0.3);
  }
});
// wind: brown noise whose loudness drifts (slow sines whose periods divide the loop)
const wind = (sec: number, seed: number, depth: number): Baker => bake(sec, seed, (d, rate, rnd) => {
  const f = svf(rate); let last = 0;
  const p1 = rnd() * TAU, p2 = rnd() * TAU;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02;
    const x = i / rate, env = 1 - depth + depth * (0.5 + 0.3 * Math.sin((TAU * x) / sec + p1) + 0.2 * Math.sin((TAU * 3 * x) / sec + p2));
    d[i] = f(last * 3.5, 500 + 700 * env, 0.8).lp * env * 1.6;
  }
});
// a bird: a few syllables, each a sine sweeping up with a little vibrato
const birds = bake(13, 23, (d, rate, rnd) => {
  for (let k = 0; k < 6; k++) {
    let at = rnd() * 11.5;
    const base = 2400 + rnd() * 1800, n = 2 + Math.floor(rnd() * 5), a = 0.15 + rnd() * 0.15;
    for (let s = 0; s < n; s++, at += 0.09 + rnd() * 0.08) {
      const i0 = Math.floor(at * rate), len = Math.floor((0.05 + rnd() * 0.05) * rate);
      let ph = 0;
      for (let i = 0; i < len && i0 + i < d.length; i++) {
        const x = i / len, f = base * (1 + 0.35 * x) + 120 * Math.sin(TAU * 32 * (i / rate));
        ph += (TAU * f) / rate;
        d[i0 + i] = d[i0 + i]! + a * Math.sin(Math.PI * x) ** 2 * Math.sin(ph);
      }
    }
  }
});
// café murmur: pink noise band-passed around the voice range, with a syllable-like wobble
const murmur = bake(10, 31, (d, rate, rnd) => {
  const f = svf(rate), g = svf(rate);
  let b0 = 0, b1 = 0, b2 = 0;
  const ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU];
  for (let i = 0; i < d.length; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
    const pink = (b0 + b1 + b2 + w * 0.1848) * 0.2, x = i / rate;
    const talk = 0.55 + 0.25 * Math.sin(TAU * 0.4 * x + ph[0]!) * Math.sin(TAU * 3.7 * x + ph[1]!) + 0.2 * Math.sin(TAU * 0.1 * x + ph[2]!);
    d[i] = g(f(pink, 650, 1.1).bp, 2200, 0.9).lp * talk * 2.2;
  }
});
// cup clinks: inharmonic partials of porcelain
const clinks = bake(9, 41, (d, rate, rnd) => {
  for (let k = 0; k < 7; k++) {
    const at = rnd() * 8.5, base = 2600 + rnd() * 1400, a = 0.05 + rnd() * 0.07;
    for (const [m, g] of [[1, 1], [1.73, 0.6], [2.82, 0.35]] as const) partial(d, rate, at, base * m, a * g, 9 + 6 * m, 0.0008);
  }
});
// waves: noise swelling and drawing back twice per loop, brighter as it breaks
const waves = bake(16, 53, (d, rate, rnd) => {
  const f = svf(rate); let last = 0;
  for (let i = 0; i < d.length; i++) {
    const x = (i / rate) % 8, rise = x < 3 ? (x / 3) ** 2 : Math.exp(-(x - 3) * 0.7);
    last = (last + 0.02 * (rnd() * 2 - 1)) / 1.02;
    const n = (rnd() * 2 - 1) * 0.35 + last * 2.5;
    d[i] = f(n, 250 + 2600 * rise, 0.7).lp * (0.15 + 0.85 * rise);
  }
});
// fire: crackles (tiny noise bursts in clusters) and the odd pop
const crackles = bake(6, 61, (d, rate, rnd) => {
  for (let k = 0; k < 6 * 9; k++) {
    const at = rnd() * 5.9, burst = 1 + Math.floor(rnd() * 4);
    for (let b = 0; b < burst; b++) {
      const i0 = Math.floor((at + b * rnd() * 0.03) * rate), len = Math.floor((0.0015 + rnd() * 0.004) * rate), a = 0.1 + rnd() * rnd() * 0.6;
      for (let i = 0; i < len && i0 + i < d.length; i++) d[i0 + i] = d[i0 + i]! + a * (rnd() * 2 - 1) * (1 - i / len);
    }
  }
});
// crickets: a 4.6 kHz tone in pulse trains (three pulses, then a rest), two crickets out of step
const crickets = bake(10, 71, (d, rate, rnd) => {
  for (const [f, every, a, off] of [[4600, 0.62, 0.22, 0], [4300, 0.83, 0.14, 0.3]] as const) {
    for (let at = off + rnd() * 0.2; at < 9.8; at += every * (0.9 + rnd() * 0.2)) {
      for (let p = 0; p < 3; p++) {
        const i0 = Math.floor((at + p * 0.034) * rate), len = Math.floor(0.022 * rate);
        for (let i = 0; i < len && i0 + i < d.length; i++) d[i0 + i] = d[i0 + i]! + a * Math.sin(Math.PI * (i / len)) * Math.sin((TAU * f * i) / rate);
      }
    }
  }
});

// each soundscape: layers of (baker or noise colour, gain at full intensity, a filter)
type Layer = { bake?: Baker; key: string; color?: NoiseColor; gain: number; hp?: number; lp?: number; lpOpen?: number };
const RECIPES: Record<AmbientKind, Layer[]> = {
  rain: [{ key: "pink", color: "pink", gain: 0.5, hp: 300, lp: 2500, lpOpen: 7000 }, { key: "drops", bake: drops, gain: 0.55 }, { key: "brown", color: "brown", gain: 0.2 }],
  forest: [{ key: "wind-a", bake: wind(12, 5, 0.6), gain: 0.5 }, { key: "birds", bake: birds, gain: 0.35 }],
  cafe: [{ key: "murmur", bake: murmur, gain: 0.6 }, { key: "clinks", bake: clinks, gain: 0.4 }, { key: "brown", color: "brown", gain: 0.12 }],
  waves: [{ key: "waves", bake: waves, gain: 0.8 }, { key: "pink", color: "pink", gain: 0.05, hp: 3000 }],
  fire: [{ key: "brown", color: "brown", gain: 0.45, lp: 220, lpOpen: 400 }, { key: "crackles", bake: crackles, gain: 0.5, hp: 900 }],
  night: [{ key: "crickets", bake: crickets, gain: 0.3 }, { key: "wind-b", bake: wind(11, 9, 0.4), gain: 0.18 }],
};
const BAKE_RATE = 24000;

/**
 * A procedural soundscape: `ambient(ctx, "rain", { intensity: 0.6 })` → { start, stop(fade), set(intensity), output }.
 * Its loops are baked once per context (about a second of work in all), then cost nothing but playback.
 * @tr Yordamsal bir ses manzarası: döngüleri bağlam başına bir kez çizilir, sonra yalnız çalınır.
 */
export function ambient(ctx: Ctx, kind: AmbientKind, o: { intensity?: number | undefined; destination?: AudioNode | undefined } = {}): Ambient {
  const intensity = signal(clamp(o.intensity ?? 0.6, 0, 1));
  const recipe = RECIPES[kind];
  const gains: GainNode[] = [], filters: [BiquadFilterNode, Layer][] = [];
  const shape = (v: number): number => (v <= 0 ? 0 : v ** 0.8);
  const l = layerOf(ctx, o.destination, (into) => {
    gains.length = 0; filters.length = 0;
    return recipe.map((layer, i) => {
      const g = ctx.createGain(); g.gain.value = layer.gain; gains.push(g);
      let head: AudioNode = g;
      for (const [type, f] of [["highpass", layer.hp], ["lowpass", layer.lp]] as const) {
        if (!f) continue;
        const bq = ctx.createBiquadFilter(); bq.type = type; bq.frequency.value = type === "lowpass" && layer.lpOpen ? f + (layer.lpOpen - f) * intensity.peek() : f;
        if (type === "lowpass") filters.push([bq, layer]);
        bq.connect(head); head = bq;
      }
      g.connect(into);
      const buf = layer.color
        ? cachedBuffer(ctx, `noise ${layer.color}`, (rate) => noiseSamples(layer.color!, Math.floor(rate * 4), layer.color!.length))
        : bakedBuffer(ctx, layer);
      return loopSource(ctx, buf, head, i * 1.37);
    });
  }, () => shape(intensity.peek()));
  return {
    ...l, kind, intensity,
    set(v) {
      const x = clamp(v, 0, 1);
      intensity.set(x);
      if (!l.playing.peek()) return;
      ramp(l.out.gain, ctx, shape(x), 0.4);
      for (const [bq, layer] of filters) ramp(bq.frequency, ctx, layer.lp! + (layer.lpOpen! - layer.lp!) * x, 0.4);
    },
  };
}
function bakedBuffer(ctx: Ctx, layer: Layer): AudioBuffer {
  let m = buffers.get(ctx);
  if (!m) buffers.set(ctx, (m = new Map()));
  const key = `bake ${layer.key}`;
  let b = m.get(key);
  if (!b) {
    const d = layer.bake!(BAKE_RATE);
    b = ctx.createBuffer(1, d.length, BAKE_RATE);
    b.getChannelData(0).set(d);
    m.set(key, b);
  }
  return b;
}

// ------------------------------------------------------------------ binaural beats

/** Beat presets (Hz): delta 2, theta 6, alpha 10, beta 20, gamma 40. @tr Vuru hazır ayarları (Hz). */
export const BINAURAL_PRESETS = { delta: 2, theta: 6, alpha: 10, beta: 20, gamma: 40 } as const;
export type BinauralPreset = keyof typeof BINAURAL_PRESETS;
/** Options of binaural(). @tr binaural() seçenekleri. */
export interface BinauralOptions {
  /** Left ear frequency, Hz (default 200). @tr Sol kulak frekansı, Hz (varsayılan 200). */
  base?: number | undefined;
  /** Difference of the right ear, Hz (default 10, alpha). @tr Sağ kulağın farkı, Hz (varsayılan 10, alfa). */
  beat?: number | undefined;
  /** A named beat instead of `beat`. @tr `beat` yerine adlı bir vuru. */
  preset?: BinauralPreset | undefined;
  /** Loudness 0–1 (default 0.25: quiet is enough). @tr Ses düzeyi 0–1 (varsayılan 0,25). */
  volume?: number | undefined;
  destination?: AudioNode | undefined;
}
/** A binaural beat. @tr Bir binaural vuru. */
export interface Binaural extends SoundLayer {
  /** Current beat in Hz (reactive). @tr Güncel vuru, Hz (tepkisel). */
  readonly beat: Accessor<number>;
  set(o: Omit<BinauralOptions, "destination">): void;
}
/**
 * Binaural focus beats: a sine of `base` Hz in the left ear and `base + beat` in the right; the brain hears the
 * difference as a slow pulse. Needs headphones. For relaxation and focus only: not a medical treatment.
 * @tr Binaural odak vuruları: solda `base`, sağda `base + beat` Hz. Kulaklık gerekir. Yalnız rahatlama ve odak için: tıbbi bir tedavi değildir.
 */
export function binaural(ctx: Ctx, o: BinauralOptions = {}): Binaural {
  const beatOf = (x: BinauralOptions): number | undefined => (x.preset ? BINAURAL_PRESETS[x.preset] : x.beat);
  let base = o.base ?? 200, vol = clamp(o.volume ?? 0.25, 0, 1);
  const beat = signal(beatOf(o) ?? 10);
  let osc: [OscillatorNode, OscillatorNode] | null = null;
  const l = layerOf(ctx, o.destination, (into) => {
    const merger = ctx.createChannelMerger(2); merger.connect(into);
    osc = [ctx.createOscillator(), ctx.createOscillator()];
    osc.forEach((s, ch) => { s.type = "sine"; s.frequency.value = base + (ch ? beat.peek() : 0); s.connect(merger, 0, ch); });
    return osc;
  }, () => vol);
  return {
    ...l, beat,
    set(x) {
      if (x.base != null) base = x.base;
      const b = beatOf(x); if (b != null) beat.set(b);
      if (x.volume != null) { vol = clamp(x.volume, 0, 1); if (l.playing.peek()) ramp(l.out.gain, ctx, vol, 0.2); }
      if (osc) { ramp(osc[0].frequency, ctx, base, 0.3); ramp(osc[1].frequency, ctx, base + beat.peek(), 0.3); }
    },
  };
}

// ------------------------------------------------------------------ granular

/** Granular parameters. @tr Granüler parametreler. */
export interface GranularParams {
  /** Grain length in seconds (default 0.12). @tr Tane uzunluğu, saniye (varsayılan 0,12). */
  grainSize: number;
  /** Grains per second (default 18). @tr Saniyedeki tane sayısı (varsayılan 18). */
  density: number;
  /** Stereo spread 0–1 (default 0.5). @tr Stereo yayılım 0–1 (varsayılan 0,5). */
  spread: number;
  /** Pitch in semitones (default 0). @tr Yarım ton cinsinden perde (varsayılan 0). */
  pitch: number;
  /** Where grains are read, 0–1 of the buffer (default 0.3). @tr Tanelerin okunduğu yer, arabelleğin 0–1'i (varsayılan 0,3). */
  position: number;
  /** Hold the read head (otherwise it moves on through the sound). @tr Okuma başını tut (yoksa ses boyunca ilerler). */
  freeze: boolean;
  /** Scatter of the read position 0–1 (up to half a second each side; default 0.15). @tr Okuma konumunun saçılması 0–1 (varsayılan 0,15). */
  cloud: number;
  /** Loudness 0–1 (default 0.7). @tr Ses düzeyi 0–1 (varsayılan 0,7). */
  volume: number;
}
/** One scheduled grain (for a view). @tr Planlanmış bir tane (bir görünüm için). */
export interface Grain { at: number; position: number; pan: number; pitch: number; size: number }
/** A granular engine. @tr Granüler motor. */
export interface Granular extends SoundLayer {
  readonly params: Accessor<GranularParams>;
  /** The read head 0–1 (reactive, moves unless frozen). @tr Okuma başı 0–1 (tepkisel). */
  readonly head: Accessor<number>;
  set(p: Partial<GranularParams>): void;
}
/** The starting parameters of a grain cloud. @tr Bir tane bulutunun başlangıç parametreleri. */
export const GRANULAR_DEFAULTS: GranularParams = { grainSize: 0.12, density: 18, spread: 0.5, pitch: 0, position: 0.3, freeze: false, cloud: 0.15, volume: 0.7 };
let hann: Float32Array | null = null;
const hannCurve = (): Float32Array => hann ?? (hann = Float32Array.from({ length: 32 }, (_, i) => Math.sin((Math.PI * i) / 31) ** 2));

/**
 * A grain cloud from `buffer`: short windowed slices, scheduled 120 ms ahead on the audio clock from the motion engine's
 * essential frame clock (keeps running when motion is paused; stops with the page). `onGrain` sees each grain (views).
 * @tr `buffer`'dan bir tane bulutu: kısa pencereli dilimler, ses saatinde 120 ms önceden planlanır.
 */
export function granular(ctx: Ctx, buffer: AudioBuffer, o: Partial<GranularParams> & { destination?: AudioNode | undefined; onGrain?: ((g: Grain) => void) | undefined; random?: (() => number) | undefined } = {}): Granular {
  const params = signal<GranularParams>({ ...GRANULAR_DEFAULTS, ...strip(o) });
  const head = signal(params.peek().position);
  const rnd = o.random ?? Math.random;
  let next = 0, last = -1, stopFrame: (() => void) | null = null;
  const l = layerOf(ctx, o.destination, () => [], () => params.peek().volume);
  const grain = (at: number): void => {
    const p = params.peek(), dur = buffer.duration || 1;
    const size = clamp(p.grainSize, 0.01, 1), pos = clamp(head.peek() + (rnd() * 2 - 1) * p.cloud * (0.5 / dur), 0, 1);
    const pan = (rnd() * 2 - 1) * clamp(p.spread, 0, 1), rate = 2 ** (p.pitch / 12);
    const src = ctx.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate;
    const env = ctx.createGain(); env.gain.value = 0;
    // loudness stays even when grains overlap: scale by the expected overlap
    const amp = 1 / Math.sqrt(Math.max(1, p.density * size));
    env.gain.setValueCurveAtTime(hannCurve().map((v) => v * amp), at, size);
    src.connect(env);
    const panner = (ctx as AudioContext).createStereoPanner?.();
    if (panner) { panner.pan.value = pan; env.connect(panner).connect(l.out); } else env.connect(l.out);
    src.start(at, Math.min(pos * dur, Math.max(0, dur - size * rate)), size * rate);
    src.stop(at + size + 0.02);
    o.onGrain?.({ at, position: pos, pan, pitch: p.pitch, size });
  };
  const schedule = (): void => {
    const now = ctx.currentTime, p = params.peek();
    if (!p.freeze && last >= 0) head.set((head.peek() + (now - last) / (buffer.duration || 1)) % 1);
    last = now;
    if (next < now) next = now + 0.01;
    const gap = 1 / clamp(p.density, 0.5, 200);
    for (let n = 0; next < now + 0.12 && n < 64; n++) { grain(next); next += gap * (0.75 + rnd() * 0.5); }
  };
  return {
    ...l, params, head,
    start(fade = 0.3) {
      if (l.playing.peek()) return;
      l.start(fade);
      next = 0; last = -1;
      schedule();
      stopFrame = onFrame(schedule, { essential: true, phase: "update" });
    },
    stop(fade = 0.4) { stopFrame?.(); stopFrame = null; l.stop(fade); },
    set(p) {
      const cur = params.peek(), nextP = { ...cur, ...strip(p) };
      params.set(nextP);
      if (p.position != null) head.set(clamp(p.position, 0, 1));
      if (p.volume != null && l.playing.peek()) ramp(l.out.gain, ctx, nextP.volume, 0.1);
    },
  };
}
const strip = (o: Partial<GranularParams>): Partial<GranularParams> => {
  const out: Partial<GranularParams> = {};
  for (const k of Object.keys(GRANULAR_DEFAULTS) as (keyof GranularParams)[]) if (o[k] !== undefined) (out as Record<string, unknown>)[k] = o[k];
  return out;
};

/**
 * A warm pad tone (a minor-ninth chord of soft saw-like voices with a slow swell), the default granular source.
 * @tr Sıcak bir pad tonu (yumuşak testere benzeri seslerden bir akor, yavaş kabarma); varsayılan granüler kaynak.
 */
export function renderPadTone(rate = 44100, seconds = 4): Float32Array {
  const d = new Float32Array(Math.floor(rate * seconds)), notes = [110, 130.81, 164.81, 196, 246.94];
  notes.forEach((f, n) => {
    for (const det of [-0.004, 0.004]) {
      const fr = f * (1 + det);
      for (let k = 1; k <= 6; k++) {
        const a = (0.16 / k) * (n === 0 ? 1.2 : 1), w = (TAU * fr * k) / rate;
        for (let i = 0; i < d.length; i++) d[i] = d[i]! + a * Math.sin(w * i + n + k);
      }
    }
  });
  let top = 0;
  for (let i = 0; i < d.length; i++) { const x = i / d.length, env = Math.sin(Math.PI * x) ** 0.6 * (0.8 + 0.2 * Math.sin(TAU * 2 * x)); d[i] = d[i]! * env; top = Math.max(top, Math.abs(d[i]!)); }
  if (top) for (let i = 0; i < d.length; i++) d[i] = (d[i]! / top) * 0.8;
  return d;
}
/** The pad tone as an AudioBuffer on `ctx` (cached). @tr Pad tonu `ctx` üzerinde AudioBuffer olarak (saklanır). */
export const padTone = (ctx: Ctx): AudioBuffer => cachedBuffer(ctx, "pad", (rate) => renderPadTone(rate));

// ------------------------------------------------------------------ sleep timer

/** A running sleep timer. @tr Çalışan bir uyku zamanlayıcısı. */
export interface SleepTimer {
  /** Seconds left (reactive; updates every second). @tr Kalan saniye (tepkisel; her saniye). */
  readonly remaining: Accessor<number>;
  /** 0 (just started) … 1 (ended) (reactive). @tr 0 (yeni başladı) … 1 (bitti) (tepkisel). */
  readonly progress: Accessor<number>;
  /** True until it ends or is cancelled. @tr Bitene ya da iptal edilene dek true. */
  readonly running: Accessor<boolean>;
  /** Total length in seconds. @tr Toplam uzunluk, saniye. */
  readonly total: number;
  /** Stop it and restore the gain. @tr Durdur, kazancı geri getir. */
  cancel(): void;
}
/** Options of sleepTimer(). @tr sleepTimer() seçenekleri. */
export interface SleepTimerOptions {
  /** Seconds of the fade at the end (default 30). @tr Sondaki kısılmanın saniyesi (varsayılan 30). */
  fade?: number | undefined;
  /** The gain to fade (on the audio clock: it fades in a hidden tab too). @tr Kısılacak kazanç (ses saatinde: gizli sekmede de kısılır). */
  gain?: GainNode | undefined;
  /** Called when the time is up (stop your sound here). @tr Süre dolunca çağrılır (sesi burada durdur). */
  onEnd?: (() => void) | undefined;
}
/**
 * `sleepTimer(30, { gain: master, fade: 60, onEnd: stopAll })`: fades `gain` to silence over the last `fade` seconds
 * and calls `onEnd`; `remaining()` counts down. Timers are cleared with the current owner.
 * @tr `gain`'i son `fade` saniyede sessizliğe indirir ve `onEnd`'i çağırır; `remaining()` geri sayar.
 */
export function sleepTimer(minutes: number, o: SleepTimerOptions = {}): SleepTimer {
  const total = Math.max(0, minutes * 60), fade = clamp(o.fade ?? 30, 0, total);
  const endAt = Date.now() + total * 1000;
  const remaining = signal(total), running = signal(total > 0);
  const progress = computed(() => (total ? 1 - remaining() / total : 1));
  const g = o.gain, ctx = g?.context, start = g?.gain.value ?? 1;
  if (g && ctx) {
    const t0 = ctx.currentTime;
    g.gain.cancelScheduledValues(t0);
    g.gain.setValueAtTime(start, t0 + total - fade);
    g.gain.linearRampToValueAtTime(0, t0 + total);
  }
  let id: ReturnType<typeof setTimeout> | null = null;
  const tick = (): void => {
    const ms = endAt - Date.now(), left = Math.max(0, Math.ceil(ms / 1000 - 1e-6));
    remaining.set(left);
    if (left <= 0) { running.set(false); id = null; o.onEnd?.(); return; }
    id = later(tick, Math.min(1000, Math.max(16, ms)));
  };
  if (total > 0) id = later(tick, Math.min(1000, total * 1000)); else o.onEnd?.();
  return {
    remaining, progress, running, total,
    cancel() {
      if (id != null) clearTimeout(id);
      id = null;
      if (!running.peek()) return;
      running.set(false);
      if (g && ctx) { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(start, ctx.currentTime); }
    },
  };
}
