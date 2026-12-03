// Demo sounds for the audio effects, made here from Web Audio nodes only: no files, no samples, no borrowed music.
// Every random choice comes from a seeded generator (mulberry32), so the same seed gives the same sound.
//   const s = demoSound(ctx, "music"); s.output.connect(chain.input); s.start();
//   const buf = await renderDemo("noisy-voice", 6);   // offline (browser only)
// Each sound has a `score` (what is played, in seconds inside one cycle): the ground truth for tempo, key, onset and
// syllable analysis demos. "music" is A minor at exactly 100 BPM, "drums" exactly 120 BPM.

export type DemoSoundKind = "music" | "voice" | "noisy-voice" | "drums" | "tone" | "sweep" | "pink";
/** The demo sounds, in menu order. @tr Örnek sesler. */
export const demoSounds: readonly { id: DemoSoundKind; label: string }[] = [
  { id: "music", label: "Music (A minor, 100 BPM)" },
  { id: "voice", label: "Voice" },
  { id: "noisy-voice", label: "Noisy voice (hiss, hum, echo, clicks)" },
  { id: "drums", label: "Drum groove (120 BPM)" },
  { id: "tone", label: "1 kHz tone (−18 dBFS)" },
  { id: "sweep", label: "Sine sweep 20 Hz–20 kHz" },
  { id: "pink", label: "Pink noise" },
];

/** Tempo of the "music" demo sound, beats per minute. @tr "music" demo sesinin temposu (dakikada vuruş). */
export const MUSIC_BPM = 100;
/** Tempo of the "drums" demo sound, beats per minute. @tr "drums" demo sesinin temposu (dakikada vuruş). */
export const DRUMS_BPM = 120;
/** Seconds per beat at `bpm`. */
export const beatSeconds = (bpm: number): number => 60 / bpm;

export type Vowel = "a" | "e" | "i" | "o" | "u";
/** One event of a demo sound: `t` and `dur` in seconds from the cycle start. */
export interface DemoNote {
  t: number;
  dur: number;
  voice: "kick" | "snare" | "hat" | "open-hat" | "pad" | "bass" | "lead" | "syllable" | "click";
  vel: number;
  midi?: number;
  vowel?: Vowel;
  /** Voice pitch (Hz) at the syllable start and end. */
  f0?: number;
  f1?: number;
  /** Consonant before the vowel. */
  cons?: "s" | "t" | "";
}
export interface DemoSoundOptions { loop?: boolean; seed?: number }
export interface DemoSound {
  output: AudioNode;
  /** Start at context time `at` (default: now). */
  start(at?: number): void;
  stop(): void;
  /** Seconds in one cycle (a looping sound repeats it). */
  duration: number;
  score: readonly DemoNote[];
  bpm?: number;
  key?: string;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
const dB = (d: number): number => Math.pow(10, d / 20);

// ---------- scores ----------
// A minor: Am – F – C – G, one bar each. [midi notes of the pad], bass root.
const CHORDS: readonly (readonly [readonly number[], number])[] = [
  [[57, 60, 64], 45], [[53, 57, 60], 41], [[55, 60, 64], 48], [[55, 59, 62], 43],
];
// our own melody: [beat in bar, midi, length in beats]
const MELODY: readonly (readonly (readonly [number, number, number])[])[] = [
  [[0, 76, 1], [1, 72, 0.5], [1.5, 74, 0.5], [2, 76, 1.5], [3.5, 69, 0.5]],
  [[0, 72, 1], [1, 69, 0.5], [1.5, 72, 0.5], [2, 77, 1], [3, 76, 1]],
  [[0, 79, 1], [1, 76, 0.5], [1.5, 72, 0.5], [2, 74, 1], [3, 72, 1]],
  [[0, 71, 1.5], [1.5, 74, 0.5], [2, 79, 1], [3, 74, 0.5], [3.5, 71, 0.5]],
];

/** The "music" score: 4 bars of 4/4 at 100 BPM (9.6 s), A minor. */
export function musicScore(seed = 1): DemoNote[] {
  const rnd = mulberry32(seed), beat = beatSeconds(MUSIC_BPM), out: DemoNote[] = [];
  CHORDS.forEach(([pad, root], b) => {
    const t0 = b * 4 * beat;
    for (const m of pad) out.push({ t: t0, dur: 4 * beat, voice: "pad", midi: m, vel: 0.6 });
    for (let e = 0; e < 8; e++) out.push({ t: t0 + e * beat / 2, dur: beat / 2 * 0.85, voice: "bass", midi: e === 6 ? root + 12 : root, vel: e % 2 ? 0.7 : 0.95 });
    for (const [at, m, len] of MELODY[b]!) out.push({ t: t0 + at * beat, dur: len * beat * 0.92, voice: "lead", midi: m, vel: 0.75 + rnd() * 0.2 });
    const kicks = b % 2 ? [0, 2, 2.5] : [0, 2];
    for (const k of kicks) out.push({ t: t0 + k * beat, dur: 0.4, voice: "kick", vel: 1 });
    for (const s of [1, 3]) out.push({ t: t0 + s * beat, dur: 0.2, voice: "snare", vel: 0.85 + rnd() * 0.1 });
    for (let e = 0; e < 8; e++) out.push({ t: t0 + e * beat / 2, dur: 0.05, voice: "hat", vel: (e % 2 ? 0.35 : 0.6) + rnd() * 0.1 });
  });
  return out.sort((a, b) => a.t - b.t);
}

/** The "drums" score: 4 bars at 120 BPM (8 s) with a fill in the last bar. */
export function drumScore(seed = 1): DemoNote[] {
  const rnd = mulberry32(seed + 7), six = beatSeconds(DRUMS_BPM) / 4, out: DemoNote[] = [];
  for (let b = 0; b < 4; b++) {
    const t0 = b * 16 * six, fill = b === 3;
    for (const s of b % 2 ? [0, 3, 8, 10] : [0, 8, 10]) out.push({ t: t0 + s * six, dur: 0.4, voice: "kick", vel: s ? 0.85 : 1 });
    for (const s of [4, 12]) if (!(fill && s === 12)) out.push({ t: t0 + s * six, dur: 0.2, voice: "snare", vel: 0.9 });
    for (const s of [7, 15]) if (!fill) out.push({ t: t0 + s * six, dur: 0.1, voice: "snare", vel: 0.22 + rnd() * 0.08 });
    if (fill) for (const s of [12, 13, 14, 15]) out.push({ t: t0 + s * six, dur: 0.15, voice: "snare", vel: 0.5 + (s - 12) * 0.15 });
    for (let s = 0; s < 16; s += 2) {
      if (s === 6) out.push({ t: t0 + s * six, dur: 0.25, voice: "open-hat", vel: 0.5 });
      else out.push({ t: t0 + s * six, dur: 0.05, voice: "hat", vel: (s % 4 ? 0.4 : 0.65) + rnd() * 0.1 });
    }
    if (b % 2) out.push({ t: t0 + 15 * six, dur: 0.04, voice: "hat", vel: 0.3 });
  }
  return out.sort((a, b) => a.t - b.t);
}

/** The "voice" score: three phrases of syllables (~4.5 per second) with a falling pitch line and pauses. */
export function voiceScore(seed = 1): DemoNote[] {
  const rnd = mulberry32(seed + 3), vowels: Vowel[] = ["a", "e", "i", "o", "u"], out: DemoNote[] = [];
  let t = 0.15;
  for (let p = 0; p < 3; p++) {
    const n = 7 + Math.floor(rnd() * 5), base = 128 - p * 6;
    for (let i = 0; i < n; i++) {
      const dur = 0.17 + rnd() * 0.1, k = i / (n - 1);
      const accent = i === 1 || i === Math.floor(n * 0.6) ? 22 : 0;
      const f0 = base * (1.08 - 0.25 * k) + accent + (rnd() - 0.5) * 8;
      const r = rnd(), cons: "s" | "t" | "" = r < 0.25 ? "s" : r < 0.5 ? "t" : "";
      out.push({ t, dur, voice: "syllable", vel: 0.75 + rnd() * 0.25, vowel: vowels[Math.floor(rnd() * 5)]!, f0, f1: f0 * (0.92 + rnd() * 0.04), cons });
      t += dur;
    }
    t += 0.35 + rnd() * 0.2;
  }
  return out;
}

// formant frequencies (Hz) and gains of each vowel
const FORMANTS: Record<Vowel, readonly [number, number, number]> = {
  a: [730, 1090, 2440], e: [530, 1840, 2480], i: [270, 2290, 3010], o: [570, 840, 2410], u: [300, 870, 2240],
};
const F_BW = [80, 100, 140], F_GAIN = [2.2, 1.3, 0.8];

// ---------- the sound ----------
type Src = AudioScheduledSourceNode;
const isOffline = (ctx: BaseAudioContext): boolean => typeof (ctx as { startRendering?: unknown }).startRendering === "function";

/** A demo sound built from Web Audio nodes. Connect `output` somewhere, then `start()`. @tr Örnek ses. */
export function demoSound(ctx: BaseAudioContext, kind: DemoSoundKind, o: DemoSoundOptions = {}): DemoSound {
  const loop = o.loop ?? true, seed = o.seed ?? 1, rnd = mulberry32(seed * 977 + 13);
  const out = ctx.createGain();
  const live: { n: Src; end: number }[] = [];
  const sr = ctx.sampleRate;

  // seeded white noise (1 s, looped where needed)
  let noiseBuf: AudioBuffer | null = null;
  const noise = (): AudioBuffer => {
    if (noiseBuf) return noiseBuf;
    const b = ctx.createBuffer(1, sr, sr), d = b.getChannelData(0), r = mulberry32(seed * 31 + 5);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    return (noiseBuf = b);
  };
  const play = <T extends Src>(n: T, t: number, end: number, offset?: number): T => {
    if (offset !== undefined) (n as unknown as AudioBufferSourceNode).start(t, offset); else n.start(t);
    if (Number.isFinite(end)) n.stop(end);
    live.push({ n, end });
    return n;
  };
  const noiseSrc = (loopIt = true): AudioBufferSourceNode => { const s = ctx.createBufferSource(); s.buffer = noise(); s.loop = loopIt; return s; };
  const gainNode = (v = 0): GainNode => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filter = (type: BiquadFilterType, f: number, q = 0.7): BiquadFilterNode => {
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b;
  };
  // percussive envelope: up in `a`, down to silence in `d`
  const perc = (g: AudioParam, t: number, peak: number, a: number, d: number): void => {
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(peak, t + a); g.exponentialRampToValueAtTime(0.0001, t + a + d);
  };

  // ---------- instruments ----------
  const kick = (dest: AudioNode, t: number, v: number): void => {
    const osc = ctx.createOscillator(), g = gainNode();
    osc.frequency.setValueAtTime(150, t); osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    perc(g.gain, t, 0.9 * v, 0.002, 0.33);
    osc.connect(g).connect(dest); play(osc, t, t + 0.4);
  };
  const snare = (dest: AudioNode, t: number, v: number): void => {
    const n = noiseSrc(false), hp = filter("highpass", 1200), g = gainNode();
    perc(g.gain, t, 0.5 * v, 0.001, 0.17);
    n.connect(hp).connect(g).connect(dest); play(n, t, t + 0.22, rnd() * 0.7);
    const osc = ctx.createOscillator(), og = gainNode();
    osc.type = "triangle"; osc.frequency.setValueAtTime(190, t);
    perc(og.gain, t, 0.4 * v, 0.001, 0.08);
    osc.connect(og).connect(dest); play(osc, t, t + 0.12);
  };
  const hat = (dest: AudioNode, t: number, v: number, open: boolean): void => {
    const n = noiseSrc(false), hp = filter("highpass", 7000), g = gainNode(), d = open ? 0.25 : 0.045;
    perc(g.gain, t, 0.3 * v, 0.001, d);
    n.connect(hp).connect(g).connect(dest); play(n, t, t + d + 0.03, rnd() * 0.7);
  };
  const pad = (dest: AudioNode, t: number, note: DemoNote): void => {
    const lp = filter("lowpass", 1400), g = gainNode(), f = mtof(note.midi ?? 57), end = t + note.dur;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045 * note.vel, t + 0.35);
    g.gain.setValueAtTime(0.045 * note.vel, end - 0.3); g.gain.linearRampToValueAtTime(0, end + 0.1);
    for (const det of [-7, 7]) {
      const osc = ctx.createOscillator(); osc.type = "sawtooth"; osc.frequency.value = f; osc.detune.value = det;
      osc.connect(lp); play(osc, t, end + 0.15);
    }
    lp.connect(g).connect(dest);
  };
  const bass = (dest: AudioNode, t: number, note: DemoNote): void => {
    const osc = ctx.createOscillator(), lp = filter("lowpass", 520, 2), g = gainNode(), end = t + note.dur;
    osc.type = "sawtooth"; osc.frequency.value = mtof(note.midi ?? 45);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32 * note.vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.18 * note.vel, t + 0.12); g.gain.linearRampToValueAtTime(0, end + 0.04);
    osc.connect(lp).connect(g).connect(dest); play(osc, t, end + 0.06);
  };
  const lead = (dest: AudioNode, t: number, note: DemoNote): void => {
    const osc = ctx.createOscillator(), g = gainNode(), end = t + note.dur;
    osc.type = "triangle"; osc.frequency.value = mtof(note.midi ?? 69);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * note.vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.12 * note.vel, t + 0.2); g.gain.linearRampToValueAtTime(0, end + 0.08);
    osc.connect(g).connect(dest); play(osc, t, end + 0.1);
  };
  const click = (dest: AudioNode, t: number, v: number): void => {
    const len = 3 + Math.floor(rnd() * 4), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (i % 2 ? -1 : 1) * v * (1 - i / len);
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(dest); play(s, t, t + len / sr + 0.01);
  };
  const drums = (dest: AudioNode, t0: number, n: DemoNote): void => {
    const t = t0 + n.t;
    if (n.voice === "kick") kick(dest, t, n.vel);
    else if (n.voice === "snare") snare(dest, t, n.vel);
    else if (n.voice === "hat" || n.voice === "open-hat") hat(dest, t, n.vel, n.voice === "open-hat");
  };

  // speech: a glottal pulse train through three formant band-passes, with sibilants and plosive bursts
  let glottal: PeriodicWave | null = null;
  const voice = (dest: AudioNode, t0: number, score: readonly DemoNote[], dur: number): void => {
    const src = ctx.createOscillator(), amp = gainNode(), end = t0 + dur;
    if (!glottal) {
      const N = 48, re = new Float32Array(N), im = new Float32Array(N);
      for (let k = 1; k < N; k++) im[k] = 1 / Math.pow(k, 1.4);
      glottal = ctx.createPeriodicWave(re, im);
    }
    src.setPeriodicWave(glottal);
    const breath = noiseSrc(), bg = gainNode(0.05);
    breath.connect(bg);
    const bands = F_BW.map((bw, k) => {
      const f = FORMANTS.a[k]!, bp = filter("bandpass", f, f / bw), g = gainNode(F_GAIN[k]!);
      src.connect(bp); bg.connect(bp); bp.connect(g).connect(amp);
      return bp;
    });
    amp.connect(dest);
    amp.gain.setValueAtTime(0, t0);
    src.frequency.setValueAtTime(score[0]?.f0 ?? 120, t0);
    for (const n of score) {
      const t = t0 + n.t, cl = n.cons === "s" ? 0.09 : n.cons === "t" ? 0.035 : 0, vt = t + cl;
      const F = FORMANTS[n.vowel ?? "a"];
      src.frequency.setTargetAtTime(n.f0 ?? 120, t, 0.02);
      src.frequency.linearRampToValueAtTime(n.f1 ?? n.f0 ?? 110, t + n.dur);
      bands.forEach((bp, k) => { bp.frequency.setTargetAtTime(F[k]!, vt - 0.01, 0.018); bp.Q.setTargetAtTime(F[k]! / F_BW[k]!, vt - 0.01, 0.018); });
      amp.gain.setTargetAtTime(cl ? 0 : 0.05, t, 0.008);
      amp.gain.setTargetAtTime(0.55 * n.vel, vt, 0.014);
      amp.gain.setTargetAtTime(0.04, t + n.dur - 0.035, 0.012);
      if (n.cons === "s") {
        const s = noiseSrc(false), hp = filter("highpass", 4500), bp = filter("bandpass", 6800, 1.2), g = gainNode();
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.6 * n.vel, t + 0.03);
        g.gain.setValueAtTime(0.6 * n.vel, t + cl - 0.025); g.gain.linearRampToValueAtTime(0, t + cl + 0.01);
        s.connect(hp).connect(bp).connect(g).connect(dest); play(s, t, t + cl + 0.02, rnd() * 0.8);
      } else if (n.cons === "t") {
        const s = noiseSrc(false), bp = filter("bandpass", 2600, 1.4), g = gainNode();
        perc(g.gain, t + 0.015, 0.7 * n.vel, 0.002, 0.03);
        s.connect(bp).connect(g).connect(dest); play(s, t, t + 0.06, rnd() * 0.8);
      }
    }
    const last = score[score.length - 1];
    if (last) amp.gain.setTargetAtTime(0, t0 + last.t + last.dur, 0.01);
    play(src, t0, end); play(breath, t0, end, rnd() * 0.5);
  };

  // generated room: seeded noise under an exponential decay plus a few early reflections
  const roomIR = (): AudioBuffer => {
    const len = Math.floor(sr * 0.7), b = ctx.createBuffer(2, len, sr), r = mulberry32(seed * 53 + 1);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * Math.exp(-i / (sr * 0.12)) * 0.5;
      for (const ms of [11, 17, 23, 31, 43]) { const i = Math.floor(sr * (ms + c * 2) / 1000); if (i < len) d[i] = (d[i] ?? 0) + 0.6 * Math.exp(-ms / 40); }
    }
    return b;
  };
  // pink noise (Paul Kellet's filter) at about −18 dBFS RMS
  const pinkBuf = (): AudioBuffer => {
    const len = sr * 4, b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), r = mulberry32(seed * 71 + 9);
    let b0 = 0, b1 = 0, b2 = 0, sum = 0;
    for (let i = 0; i < len; i++) {
      const w = r() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913;
      const p = b0 + b1 + b2 + w * 0.1848; d[i] = p; sum += p * p;
    }
    const k = dB(-18) / Math.sqrt(sum / len || 1);
    for (let i = 0; i < len; i++) d[i] = d[i]! * k;
    return b;
  };

  // ---------- per kind ----------
  let score: DemoNote[] = [], duration = 5, cycle: (t0: number) => void = () => {};
  let steady: (t0: number, end: number) => void = () => {};
  let level = 1, bpm: number | undefined, key: string | undefined;
  const voiceBus = gainNode(1);

  if (kind === "music") {
    score = musicScore(seed); duration = 16 * beatSeconds(MUSIC_BPM); bpm = MUSIC_BPM; key = "A minor"; level = 0.8;
    cycle = (t0) => {
      for (const n of score) {
        if (n.voice === "pad") pad(out, t0 + n.t, n);
        else if (n.voice === "bass") bass(out, t0 + n.t, n);
        else if (n.voice === "lead") lead(out, t0 + n.t, n);
        else drums(out, t0, n);
      }
    };
  } else if (kind === "drums") {
    score = drumScore(seed); duration = 16 * beatSeconds(DRUMS_BPM); bpm = DRUMS_BPM; level = 0.9;
    cycle = (t0) => { for (const n of score) drums(out, t0, n); };
  } else if (kind === "voice" || kind === "noisy-voice") {
    score = voiceScore(seed);
    const last = score[score.length - 1]!;
    duration = Math.ceil((last.t + last.dur + 0.45) * 10) / 10;
    voiceBus.connect(out);
    if (kind === "noisy-voice") {
      const room = ctx.createConvolver(), wet = gainNode(0.3);
      room.buffer = roomIR();
      voiceBus.connect(room).connect(wet).connect(out);
      // occasional clicks, at seeded times
      const cr = mulberry32(seed * 19 + 4), clicks = 4 + Math.floor(cr() * 3);
      for (let i = 0; i < clicks; i++) score.push({ t: cr() * (duration - 0.1), dur: 0.001, voice: "click", vel: 0.5 + cr() * 0.4 });
      score.sort((a, b) => a.t - b.t);
      steady = (t0, end) => {
        const h = noiseSrc(), hg = gainNode(dB(-38));
        h.connect(hg).connect(out); play(h, t0, end, 0);
        [0.05, 0.022, 0.03, 0.01, 0.012].forEach((a, k) => {
          const osc = ctx.createOscillator(), g = gainNode(a);
          osc.frequency.value = 50 * (k + 1); osc.connect(g).connect(out); play(osc, t0, end);
        });
      };
    }
    const syl = score.filter((n) => n.voice === "syllable"), cl = score.filter((n) => n.voice === "click");
    cycle = (t0) => { voice(voiceBus, t0, syl, duration); for (const n of cl) click(out, t0 + n.t, n.vel); };
  } else if (kind === "tone") {
    level = dB(-18);
    steady = (t0, end) => { const osc = ctx.createOscillator(); osc.frequency.value = 1000; osc.connect(out); play(osc, t0, end); };
  } else if (kind === "sweep") {
    duration = 10; level = dB(-12);
    cycle = (t0) => {
      const osc = ctx.createOscillator(), g = gainNode(), e = t0 + duration;
      osc.frequency.setValueAtTime(20, t0); osc.frequency.exponentialRampToValueAtTime(20000, e - 0.02);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + 0.02);
      g.gain.setValueAtTime(1, e - 0.04); g.gain.linearRampToValueAtTime(0, e - 0.01);
      osc.connect(g).connect(out); play(osc, t0, e);
    };
  } else if (kind === "pink") {
    steady = (t0, end) => { const s = ctx.createBufferSource(); s.buffer = pinkBuf(); s.loop = true; s.connect(out); play(s, t0, end, 0); };
  } else throw new Error(`demoSound: unknown kind "${String(kind)}"`);
  out.gain.value = level;

  // ---------- scheduling: whole cycles, a little ahead of the playhead ----------
  let next = 0, t0 = 0, timer: ReturnType<typeof setInterval> | 0 = 0, running = false;
  const fill = (until: number): void => {
    const nowT = ctx.currentTime;
    for (let i = live.length - 1; i >= 0; i--) if (live[i]!.end < nowT - 0.5) live.splice(i, 1);
    while (running && next < until && (loop || next === t0)) { cycle(next); next += duration; }
  };
  const stopTimer = (): void => { if (timer) clearInterval(timer); timer = 0; };
  return {
    output: out, duration, score, ...(bpm ? { bpm } : {}), ...(key ? { key } : {}),
    start(at) {
      if (running) this.stop();
      running = true;
      t0 = next = Math.max(at ?? ctx.currentTime + 0.05, ctx.currentTime);
      out.gain.cancelScheduledValues(t0);
      out.gain.setValueAtTime(level, t0);
      const offline = isOffline(ctx);
      const endAll = loop ? (offline ? (ctx as OfflineAudioContext).length / sr : Infinity) : t0 + duration;
      steady(t0, endAll);
      if (offline) { fill(endAll); return; }
      fill(t0 + 1.5);
      if (loop) {
        timer = setInterval(() => fill(ctx.currentTime + 1.5), 250);
        (timer as unknown as { unref?: () => void }).unref?.();
      }
    },
    stop() {
      stopTimer();
      if (!running) return;
      running = false;
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setTargetAtTime(0, t, 0.01);
      for (const { n } of live) { try { n.stop(t + 0.06); } catch { /* not started or already stopped */ } }
      live.length = 0;
    },
  };
}

/** Render `seconds` of a demo sound offline (browser only): before/after previews and analysis. @tr Örnek sesi çevrimdışı oluştur. */
export async function renderDemo(kind: DemoSoundKind, seconds = 6, sampleRate = 48000, seed = 1): Promise<AudioBuffer> {
  const OAC = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
  if (typeof OAC !== "function") throw new Error("renderDemo needs OfflineAudioContext (a browser)");
  const ctx = new OAC(2, Math.max(1, Math.round(seconds * sampleRate)), sampleRate);
  const s = demoSound(ctx, kind, { loop: true, seed });
  s.output.connect(ctx.destination);
  s.start(0);
  return ctx.startRendering();
}
