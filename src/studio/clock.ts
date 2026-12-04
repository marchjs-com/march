// march/studio/clock: a sample-accurate musical scheduler (drum machines, metronomes, arpeggiators, count-ins).
//
//   const clock = musicClock(audioContext(), { bpm: 96, swing: 0.2, signature: [4, 4] })
//   clock.onStep((step, time) => kick.trigger(time))        // `time` is AudioContext time: schedule the sound AT it
//   clock.onBeat((beat, bar, time) => click(time, beat === 0))
//   clock.start(); clock.position().beat; clock.tap(); clock.countIn(1); clock.stop()
//
// Why this is not an animation loop: nothing here moves on screen. Sound must start on the audio hardware clock
// (`ctx.currentTime`), sample-accurately, whatever the main thread is doing, so every event is handed to Web Audio a
// little AHEAD of time (the `lookahead` window, default 120 ms) with its exact start time. The motion engine's frame
// clock is only the wake-up that tops the window up; it runs as essential work, so global animation speed, "pause all"
// and reduced motion (which act on animations) never slow down or stop the music. A late frame costs nothing: the events
// were already scheduled. The reactive `position` (bar / beat / step) is for the UI only: it follows what is audible
// now (an event's time has passed), not what was scheduled. In a background tab the browser stops frames, so the
// scheduler waits; when it wakes it skips the missed steps instead of firing them in a burst.
import { signal, computed, onCleanup, getOwner, untrack, type Accessor } from "../core/reactive.ts";
import { onFrame } from "../motion/engine/clock.ts";

/** Anything with an audio clock in seconds (an AudioContext, an OfflineAudioContext, a fake in tests). @tr Saniye cinsinden ses saati olan her şey (AudioContext, OfflineAudioContext, testlerde sahte bir bağlam). */
export interface ClockContext { readonly currentTime: number }
/** Time signature: beats per bar and the note value of one beat (4 = quarter, 8 = eighth). @tr Ölçü: ölçüdeki vuruş sayısı ve bir vuruşun nota değeri (4 = dörtlük, 8 = sekizlik). */
export type Signature = readonly [beats: number, unit: number];

export interface MusicClockOptions {
  /** Tempo in beats (of the signature's unit) per minute, 20–400. Default 120. @tr Dakikadaki vuruş (ölçünün birimi) cinsinden tempo, 20–400. Varsayılan 120. */
  bpm?: number | undefined;
  /** Swing 0 (straight) – 1: every second step is late by up to half a step. Default 0. @tr Swing 0 (düz) – 1: her ikinci adım yarım adıma kadar gecikir. Varsayılan 0. */
  swing?: number | undefined;
  /** Time signature, default [4, 4]. @tr Ölçü, varsayılan [4, 4]. */
  signature?: Signature | undefined;
  /** Steps per beat (2 eighths, 3 triplets, 4 sixteenths…). Default: sixteenth notes (4 for /4, 2 for /8). @tr Vuruş başına adım (2 sekizlik, 3 üçleme, 4 onaltılık…). Varsayılan: onaltılık (/4'te 4, /8'de 2). */
  steps?: number | undefined;
  /** How far ahead events are scheduled, s. Default 0.12. @tr Olayların ne kadar önceden planlandığı, sn. Varsayılan 0.12. */
  lookahead?: number | undefined;
}

/** Where the clock is (what is audible now). Bars are negative during a count-in. @tr Saatin yeri (şu an duyulan). Sayıp girişte ölçüler eksidir. */
export interface MusicPosition {
  /** Bar, from 0 (negative while counting in). @tr Ölçü, 0'dan (sayıp girişte eksi). */
  bar: number;
  /** Beat in the bar, from 0. @tr Ölçüdeki vuruş, 0'dan. */
  beat: number;
  /** Step in the beat, from 0. @tr Vuruştaki adım, 0'dan. */
  step: number;
  /** Steps since bar 0 (negative while counting in). @tr 0. ölçüden beri adım sayısı (sayıp girişte eksi). */
  tick: number;
  /** Audio time of this step, s. @tr Bu adımın ses zamanı, sn. */
  time: number;
  /** True during a count-in. @tr Sayıp giriş sırasında true. */
  counting: boolean;
}

export interface MusicClock {
  readonly bpm: Accessor<number>;
  readonly swing: Accessor<number>;
  readonly signature: Accessor<Signature>;
  /** Steps per beat in use. @tr Kullanılan vuruş başına adım. */
  readonly steps: Accessor<number>;
  readonly playing: Accessor<boolean>;
  /** Bar, beat, step of what is audible now; updated on the frame clock (UI only). @tr Şu an duyulanın ölçü, vuruş, adımı; kare saatinde güncellenir (yalnız arayüz). */
  readonly position: Accessor<MusicPosition>;
  /** Start at audio time `at` (default: now + 50 ms). @tr `at` ses zamanında başla (varsayılan: şimdi + 50 ms). */
  start(at?: number): void;
  /** Start after `bars` bars of count-in (only onBeat runs during it); returns the audio time of bar 0. @tr `bars` ölçü sayıp girişten sonra başla (bu sırada yalnız onBeat çalışır); 0. ölçünün ses zamanını döndürür. */
  countIn(bars: number, at?: number): number;
  stop(): void;
  setBpm(bpm: number): void;
  set(o: Pick<MusicClockOptions, "bpm" | "swing" | "signature" | "steps">): void;
  /** One tap of tap tempo (call it on each tap): sets and returns the tempo once 2+ taps came in time. @tr Tempo vuruşunun bir dokunuşu: zamanında 2+ dokunuş gelince tempoyu ayarlar ve döndürür. */
  tap(nowMs?: number): number | null;
  /** Each step: its number since bar 0 and its audio time (schedule the sound at `time`). @tr Her adım: 0. ölçüden beri numarası ve ses zamanı (sesi `time`da planlayın). */
  onStep(fn: (step: number, time: number, pos: MusicPosition) => void): () => void;
  /** Each beat (count-in beats too: `bar` < 0). @tr Her vuruş (sayıp giriş vuruşları da: `bar` < 0). */
  onBeat(fn: (beat: number, bar: number, time: number) => void): () => void;
  /** Length of one step, s, at the current tempo. @tr Geçerli tempoda bir adımın uzunluğu, sn. */
  stepDuration(): number;
  dispose(): void;
}

const clampBpm = (v: number): number => Math.max(20, Math.min(400, Number(v) || 120));
const clamp01 = (v: number): number => Math.max(0, Math.min(1, Number(v) || 0));
const normSig = (s: Signature | undefined): Signature => {
  const b = Math.max(1, Math.min(32, Math.round(s?.[0] ?? 4))), u = s?.[1] && [1, 2, 4, 8, 16].includes(s[1]) ? s[1] : 4;
  return [b, u];
};

/** A clock without Web Audio: wall time in seconds (silent, visual-only use). @tr Web Audio olmadan bir saat: saniye cinsinden duvar saati (sessiz, yalnız görsel kullanım). */
export const wallClock = (): ClockContext => ({ get currentTime() { return (globalThis.performance?.now?.() ?? Date.now()) / 1000; } });

/** Tap tempo: the average of the last taps (a pause longer than `reset` ms starts over). @tr Tempo vuruşu: son dokunuşların ortalaması (`reset` ms'den uzun ara baştan başlatır). */
export function tapTempo(o: { reset?: number | undefined; keep?: number | undefined } = {}): { tap(nowMs?: number): number | null; clear(): void } {
  let taps: number[] = [];
  return {
    tap(nowMs) {
      const now = nowMs ?? globalThis.performance?.now?.() ?? Date.now();
      if (taps.length && now - taps[taps.length - 1]! > (o.reset ?? 2000)) taps = [];
      taps.push(now);
      if (taps.length > (o.keep ?? 5)) taps.shift();
      if (taps.length < 2) return null;
      const avg = (taps[taps.length - 1]! - taps[0]!) / (taps.length - 1);
      return avg > 0 ? Math.round(clampBpm(60000 / avg) * 10) / 10 : null;
    },
    clear() { taps = []; },
  };
}

const ZERO: MusicPosition = { bar: 0, beat: 0, step: 0, tick: 0, time: 0, counting: false };

/** A musical clock on an audio context (null: a silent wall clock). See the top of this file. @tr Bir ses bağlamında müzik saati (null: sessiz duvar saati). Dosyanın başına bakın. */
export function musicClock(ctx: ClockContext | null | undefined, o: MusicClockOptions = {}): MusicClock {
  const c = ctx ?? wallClock();
  const bpm = signal(clampBpm(o.bpm ?? 120)), swing = signal(clamp01(o.swing ?? 0)), signature = signal<Signature>(normSig(o.signature));
  const ownSteps = signal(o.steps ?? 0);
  const steps = computed((): number => { const s = ownSteps(); return s > 0 ? Math.round(s) : Math.max(1, Math.round(16 / signature()[1])); });
  const playing = signal(false), position = signal<MusicPosition>(ZERO, { equals: false });
  const lookahead = Math.max(0.02, o.lookahead ?? 0.12);
  const stepFns = new Set<(step: number, time: number, pos: MusicPosition) => void>();
  const beatFns = new Set<(beat: number, bar: number, time: number) => void>();
  const tapper = tapTempo();
  let tick = 0, grid = 0, stopFrame: (() => void) | null = null, queue: MusicPosition[] = [];

  const dur = (): number => 60 / untrack(bpm) / untrack(steps);
  function posAt(k: number, time: number): MusicPosition {
    const spb = untrack(steps), perBar = spb * untrack(signature)[0];
    const bar = Math.floor(k / perBar), inBar = k - bar * perBar;
    return { bar, beat: Math.floor(inBar / spb), step: inBar % spb, tick: k, time, counting: k < 0 };
  }
  // top up the lookahead window: every step whose (unswung) time falls inside it is dispatched with its exact time
  function schedule(): void {
    const now = c.currentTime;
    // woke up late (a background tab): skip the missed steps silently instead of a burst
    for (let g = 0; grid < now - 0.2 && g < 1e5; g++) { grid += dur(); tick++; }
    for (let g = 0; grid < now + lookahead && g < 512; g++) {
      const p = posAt(tick, grid);
      const spb = untrack(steps);
      if (spb % 2 === 0 && p.step % 2 === 1) p.time = grid + untrack(swing) * dur() * 0.5;
      if (p.step === 0) for (const fn of beatFns) fn(p.beat, p.bar, p.time);
      if (!p.counting) for (const fn of stepFns) fn(tick, p.time, p);
      queue.push(p);
      tick++; grid += dur();
    }
  }
  // the UI position: the last step whose time has come
  function frame(): void {
    schedule();
    const now = c.currentTime;
    let last: MusicPosition | null = null;
    while (queue.length && queue[0]!.time <= now) last = queue.shift()!;
    if (last) position.set(last);
  }
  function run(at: number | undefined, from: number): void {
    if (stopFrame) stopFrame();
    grid = at ?? c.currentTime + 0.05; tick = from; queue = [];
    playing.set(true);
    position.set(posAt(from, grid));
    stopFrame = onFrame(frame, { essential: true });
    frame();
  }
  const clock: MusicClock = {
    bpm, swing, signature, steps, playing, position,
    start: (at) => run(at, 0),
    countIn(bars, at) {
      const perBar = untrack(steps) * untrack(signature)[0], n = Math.max(0, Math.round(bars)) * perBar;
      const t0 = at ?? c.currentTime + 0.05;
      run(t0, -n);
      return t0 + n * dur();
    },
    stop() {
      stopFrame?.(); stopFrame = null; queue = [];
      if (playing.peek()) { playing.set(false); position.set(ZERO); }
    },
    setBpm: (v) => bpm.set(clampBpm(v)),
    set(n) {
      if (n.bpm != null) bpm.set(clampBpm(n.bpm));
      if (n.swing != null) swing.set(clamp01(n.swing));
      if (n.signature) signature.set(normSig(n.signature));
      if (n.steps != null) ownSteps.set(n.steps);
    },
    tap(nowMs) { const v = tapper.tap(nowMs); if (v != null) bpm.set(v); return v; },
    onStep(fn) { stepFns.add(fn); return () => { stepFns.delete(fn); }; },
    onBeat(fn) { beatFns.add(fn); return () => { beatFns.delete(fn); }; },
    stepDuration: dur,
    dispose() { clock.stop(); stepFns.clear(); beatFns.clear(); },
  };
  if (getOwner()) onCleanup(() => clock.dispose());
  return clock;
}
