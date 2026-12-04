// march/studio/audio: the Web Audio engine of a studio project. It builds the mixing graph from the project JSON and
// keeps it in step (volume, pan, mute / solo, sends, buses, inserts, the master limiter), plays the clips of audio
// tracks (offsets, speed, gain, fades, crossfades), gives meter taps for march/audio, renders a project offline (export)
// (march/media-out/wav writes the file). zeroCrossing() is a pure helper for click-free cuts; silences and tempo come from
// march/afx/effects/silence-skip (silenceSpans) and march/afx/analysis/bpm (detectBpm).
//
//   const engine = audioEngine(s, { effects: afxEffects })         // inserts from march/afx (import the effect modules you use)
//   const tp = transport({ duration: s.duration, clock: engine.clock }); engine.play(tp.time(), tp)
//   <LevelMeter source={engine.meter("master")} />                    // a tap for audioSource()
//   const wav = new Blob([encodeWav(await renderOffline(s.project(), { sampleRate: 48000 }))], { type: "audio/wav" })   // march/media-out/wav
//
// Graph:   track: input → inserts → post → fader (volume) → pan → gate (mute / solo) → master.input
//                                    └ pre sends ─────────────────────┘ └ post sends → bus.input
//          bus:   input → inserts → post → fader → pan → gate (mute) → master.input
//          master: input → inserts → post → fader → [limiter] → out → destination
// Parameter changes glide (setTargetAtTime, ~15 ms): no zipper noise. Without Web Audio nothing is built (supported false).
//
// Semantic pseudocode (vocabulary of docs/internal/semantic-map.md):
//   STATE playing
//   REACT project → sync graph (strips, sends, buses, inserts, limiter, gates)
//   REACT project clips WHILE playing → reschedule
//   REACT transport playing / seek → play | stop | reschedule
//   FETCH audio (default load, cached per src)
//   CLEANUP nodes, effects, sources
import { merr } from "../core/err.ts";
import { clamp } from "../core/util.ts";
import { signal, effect, untrack, onCleanup, getOwner, type Accessor } from "../core/reactive.ts";
import type { Project, Track, Bus, Clip, EffectRef, Fade, FadeCurve } from "./model.ts";
import { clipEnd, projectDuration, sourceTime } from "./model.ts";
import type { Studio, Transport } from "./core.ts";
import type { AudioBufferLike } from "../media-out/wav.ts";
import { audioEffectDef, type EffectNode } from "../afx/effect.ts";

/** An insert built by the effect factory: audio goes into `input` and comes out of `output`. @tr Efekt fabrikasının yaptığı bir araya ekleme: ses `input`'a girer, `output`'tan çıkar. */
export interface AudioInsert { input: AudioNode; output: AudioNode; set?(params: Record<string, unknown>): void; dispose?(): void }
/** Builds the audio of an effect reference (`afxEffects` for march/afx); null when it has none. @tr Bir efekt başvurusunun sesini yapar (march/afx için `afxEffects`); yoksa null. */
export type EffectFactory = (ref: EffectRef, ctx: BaseAudioContext) => AudioInsert | null;
/** Loads and decodes a clip's source. @tr Bir klibin kaynağını yükler ve çözer. */
export type BufferLoader = (src: string) => Promise<AudioBuffer>;

/**
 * The insert factory for march/afx effects: an EffectRef's `id` is an afx effect type (registered by importing its
 * module, e.g. march/afx/effects/compressor), `params` its parameters. An effect that builds asynchronously (an
 * AudioWorklet) passes the sound through until it is ready. Null for an unknown type (the insert is skipped).
 * @tr march/afx efektleri için araya ekleme fabrikası: `id` bir afx efekt türü, `params` parametreleri. Eşzamansız kurulan efekt hazır olana dek sesi olduğu gibi geçirir.
 */
export const afxEffects: EffectFactory = (ref, ctx) => {
  const def = audioEffectDef(ref.id);
  if (!def) return null;
  const input = ctx.createGain(), output = ctx.createGain();
  let params = { ...def.defaults, ...ref.params }, node: EffectNode | null = null, gone = false;
  input.connect(output);
  void Promise.resolve(def.create(ctx, params)).then((n) => {
    if (gone) { n.dispose(); return; }
    node = n; input.disconnect(); input.connect(n.input); n.output.connect(output); n.set(params);
  }, () => {});
  return {
    input, output,
    set: (p) => { params = { ...params, ...p }; node?.set(params); },
    dispose: () => { gone = true; node?.dispose(); input.disconnect(); output.disconnect(); },
  };
};

export interface AudioEngineOptions {
  /** The audio context (default: a new AudioContext; tests pass a fake). @tr Ses bağlamı (varsayılan: yeni bir AudioContext; testler sahtesini verir). */
  ctx?: BaseAudioContext | null | undefined;
  /** Insert factory (`afxEffects` for march/afx); without it inserts are skipped. @tr Araya ekleme fabrikası (march/afx için `afxEffects`); yoksa araya eklemeler atlanır. */
  effects?: EffectFactory | undefined;
  /** Clip source loader (default: fetch + decodeAudioData, cached per src). @tr Klip kaynağı yükleyicisi (varsayılan: fetch + decodeAudioData, kaynak başına önbellekli). */
  load?: BufferLoader | undefined;
  /** Seconds between a play() call and the first sound (scheduling headroom). Default 0.05. @tr play() çağrısıyla ilk ses arasındaki saniye (zamanlama payı). Varsayılan 0,05. */
  latency?: number | undefined;
  /** Curve of automatic crossfades where clips overlap. Default "equal-power". @tr Klipler çakıştığında kendiliğinden çapraz geçişin eğrisi. Varsayılan "equal-power". */
  crossfade?: FadeCurve | undefined;
  /** Prefer clip proxies while playing (default true; offline renders use `src`). @tr Çalarken klip vekillerini yeğle (varsayılan true; çevrim dışı çıktı `src` kullanır). */
  proxies?: boolean | undefined;
}

/** Live values a mixer sets while a control is dragged (no project change, no undo step). @tr Bir denetim sürüklenirken karıştırıcının verdiği canlı değerler (proje değişmez, geri alma adımı yok). */
export interface StripPreview { volume?: number | undefined; pan?: number | undefined; sends?: Record<string, number> | undefined }

export interface AudioEngine {
  /** The context (null without Web Audio). @tr Bağlam (Web Audio yoksa null). */
  readonly ctx: BaseAudioContext | null;
  /** False without Web Audio: every call is then a no-op. @tr Web Audio yoksa false: her çağrı boşa düşer. */
  readonly supported: boolean;
  /** True while clips are scheduled. @tr Klipler zamanlanmışken true. */
  readonly playing: Accessor<boolean>;
  /** Play the audio clips from timeline time `from` (s); with a transport, follows its play / pause / seek. @tr Ses kliplerini zaman çizelgesindeki `from` (s) anından çal; bir transport ile onun çal / duraklat / atla'sını izler. */
  play(from: number, transport?: Transport): Promise<void>;
  /** Stop every scheduled clip. @tr Zamanlanmış her klibi durdur. */
  stop(): void;
  /** The context clock in seconds (for `transport({ clock })`). @tr Bağlam saati, saniye (`transport({ clock })` için). */
  clock(): number;
  /** A tap after the fader of a track, a bus or "master" (for `audioSource(node)`); null when there is none. @tr Bir izin, bir veri yolunun ya da "master"ın fader sonrası çıkışı (`audioSource(node)` için); yoksa null. */
  meter(id: string): AudioNode | null;
  /** The input of a track's strip (a video's sound, a live input go here). @tr Bir iz şeridinin girişi (bir videonun sesi, canlı giriş buraya bağlanır). */
  input(id: string): AudioNode | null;
  /** Set live values while a control is dragged; the project's value returns on the next sync. @tr Bir denetim sürüklenirken canlı değer ver; projenin değeri bir sonraki eşitlemede döner. */
  preview(id: string, values: StripPreview): void;
  /** Build / update the graph from a project now (the engine does this on every change). @tr Grafiği bir projeden şimdi kur / güncelle (motor bunu her değişiklikte yapar). */
  sync(project: Project): void;
  /** Stop and release every node. @tr Durdur ve her düğümü bırak. */
  dispose(): void;
}

// ── fades ────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * `n` gain values of a fade (0 → 1, or 1 → 0 with `out`) for `setValueCurveAtTime`. linear · equal-power (sin, constant
 * loudness in crossfades) · log (fast start) · exp (slow start) · s-curve (cosine).
 * @tr Bir geçişin `n` kazanç değeri (0 → 1, `out` ile 1 → 0), `setValueCurveAtTime` için.
 */
export function fadeCurve(kind: FadeCurve = "linear", n = 64, out = false): Float32Array {
  const len = Math.max(2, Math.round(n)), a = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const x = out ? 1 - i / (len - 1) : i / (len - 1);
    a[i] = kind === "equal-power" ? Math.sin((x * Math.PI) / 2)
      : kind === "log" ? Math.log10(1 + 9 * x)
      : kind === "exp" ? (Math.exp(4 * x) - 1) / (Math.exp(4) - 1)
      : kind === "s-curve" ? 0.5 - 0.5 * Math.cos(Math.PI * x)
      : x;
  }
  return a;
}

/**
 * The fades a clip plays with: its own, widened to a crossfade where it overlaps the clip before / after it on its track.
 * @tr Bir klibin çaldığı geçişler: kendi geçişleri, izinde önceki / sonraki klip ile çakıştığı yerde çapraz geçişe genişler.
 */
export function clipFades(p: Project, crossfade: FadeCurve = "equal-power"): Map<string, { fadeIn: Fade | null; fadeOut: Fade | null }> {
  const out = new Map<string, { fadeIn: Fade | null; fadeOut: Fade | null }>();
  const byTrack = new Map<string, Clip[]>();
  for (const c of p.clips) { const l = byTrack.get(c.track) ?? []; l.push(c); byTrack.set(c.track, l); }
  for (const list of byTrack.values()) {
    list.sort((a, b) => a.start - b.start);
    for (const c of list) out.set(c.id, { fadeIn: c.fadeIn?.length ? c.fadeIn : null, fadeOut: c.fadeOut?.length ? c.fadeOut : null });
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1]!, b = list[i]!, over = clipEnd(a) - b.start;
      if (over <= 1e-6) continue;
      const fa = out.get(a.id)!, fb = out.get(b.id)!;
      fa.fadeOut = { length: Math.max(over, fa.fadeOut?.length ?? 0), curve: a.fadeOut?.curve ?? crossfade };
      fb.fadeIn = { length: Math.max(over, fb.fadeIn?.length ?? 0), curve: b.fadeIn?.curve ?? crossfade };
    }
  }
  return out;
}

// ── graph ────────────────────────────────────────────────────────────────────────────────────────────────────────

const TAU = 0.015;
const safe = (fn: () => void): void => { try { fn(); } catch { /* not connected / already stopped */ } };
const dbg = (x: number | undefined, d: number): number => (typeof x === "number" && Number.isFinite(x) ? x : d);

interface Insert { ref: EffectRef; fx: AudioInsert }
interface Strip {
  input: GainNode; post: GainNode; fader: GainNode; pan: StereoPannerNode | null; gate: GainNode;
  inserts: Insert[]; insertKey: string; sends: Map<string, { node: GainNode; pre: boolean; bus: string }>;
  out: GainNode; limiter?: DynamicsCompressorNode | null;
  first: boolean;
}

/** One live graph over a context (the engine and offline renders both use it). */
function graph(ctx: BaseAudioContext, o: { effects?: EffectFactory | undefined }) {
  const strips = new Map<string, Strip>(), buses = new Map<string, Strip>();
  const now = (): number => ctx.currentTime;
  const glide = (param: AudioParam, v: number, first: boolean): void => {
    if (first) { param.value = v; return; }
    if (Math.abs(param.value - v) < 1e-6) return;
    const t = now();
    param.cancelScheduledValues(t);
    param.setTargetAtTime(v, t, TAU);
  };
  const gain = (v = 1): GainNode => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const strip = (to: AudioNode, master = false): Strip => {
    const s: Strip = {
      input: gain(), post: gain(), fader: gain(), pan: master || typeof ctx.createStereoPanner !== "function" ? null : ctx.createStereoPanner(),
      gate: gain(), out: gain(), inserts: [], insertKey: "", sends: new Map(), first: true,
    };
    s.input.connect(s.post);
    if (master) { s.fader.connect(s.out); s.post.connect(s.fader); s.out.connect(to); s.limiter = null; return s; }
    s.post.connect(s.fader);
    if (s.pan) { s.fader.connect(s.pan); s.pan.connect(s.gate); } else s.fader.connect(s.gate);
    s.gate.connect(to);
    return s;
  };
  const master = strip(ctx.destination, true);

  // inserts: rebuilt when the chain (ids, bypass) changes, else only their parameters
  function inserts(s: Strip, refs: readonly EffectRef[] | undefined): void {
    const list = (o.effects ? refs ?? [] : []).filter((r) => !r.bypass);
    const key = list.map((r) => r.id).join("|");
    if (key === s.insertKey && list.length === s.inserts.length) {
      list.forEach((r, i) => { const ins = s.inserts[i]!; if (r.params !== ins.ref.params && JSON.stringify(r.params) !== JSON.stringify(ins.ref.params)) ins.fx.set?.(r.params ?? {}); ins.ref = r; });
      return;
    }
    safe(() => s.input.disconnect());
    for (const ins of s.inserts) { safe(() => ins.fx.output.disconnect()); ins.fx.dispose?.(); }
    s.inserts = [];
    let at: AudioNode = s.input;
    for (const r of list) {
      const fx = o.effects!(r, ctx);
      if (!fx) continue;
      if (r.params) fx.set?.(r.params);
      at.connect(fx.input); at = fx.output;
      s.inserts.push({ ref: r, fx });
    }
    at.connect(s.post);
    s.insertKey = key;
  }
  function drop(s: Strip): void {
    for (const n of [s.input, s.post, s.fader, s.pan, s.gate, s.out]) if (n) safe(() => n.disconnect());
    for (const ins of s.inserts) { safe(() => ins.fx.output.disconnect()); ins.fx.dispose?.(); }
    for (const x of s.sends.values()) safe(() => x.node.disconnect());
  }

  function sync(p: Project): void {
    // buses first: sends connect to their inputs
    const seenB = new Set<string>();
    for (const b of p.buses ?? []) {
      seenB.add(b.id);
      let s = buses.get(b.id);
      if (!s) { s = strip(master.input); buses.set(b.id, s); }
      level(s, b);
    }
    for (const [id, s] of buses) if (!seenB.has(id)) { drop(s); buses.delete(id); }
    const solo = p.tracks.some((t) => t.solo && hasSound(t));
    const seen = new Set<string>();
    for (const t of p.tracks) {
      if (!hasSound(t)) continue;
      seen.add(t.id);
      let s = strips.get(t.id);
      if (!s) { s = strip(master.input); strips.set(t.id, s); }
      level(s, t, t.muted || (solo && !t.solo) ? 0 : 1);
      sends(s, t);
    }
    for (const [id, s] of strips) if (!seen.has(id)) { drop(s); strips.delete(id); }
    // master
    inserts(master, p.master?.effects);
    glide(master.fader.gain, Math.max(0, dbg(p.master?.volume, 1)), master.first);
    const lim = !!p.master?.limiter;
    if (lim !== !!master.limiter) {
      safe(() => master.fader.disconnect());
      if (master.limiter) { safe(() => master.limiter!.disconnect()); master.limiter = null; }
      if (lim && typeof ctx.createDynamicsCompressor === "function") {
        const c = ctx.createDynamicsCompressor();
        c.threshold.value = -1; c.knee.value = 0; c.ratio.value = 20; c.attack.value = 0.002; c.release.value = 0.1;
        master.fader.connect(c); c.connect(master.out); master.limiter = c;
      } else master.fader.connect(master.out);
    }
    master.first = false;
  }
  function level(s: Strip, x: Track | Bus, gate = x.muted ? 0 : 1): void {
    inserts(s, x.effects);
    glide(s.fader.gain, Math.max(0, dbg(x.volume, 1)), s.first);
    if (s.pan) glide(s.pan.pan, clamp(dbg(x.pan, 0), -1, 1), s.first);
    glide(s.gate.gain, gate, s.first);
    s.first = false;
  }
  function sends(s: Strip, t: Track): void {
    const want = new Set<string>();
    for (const sd of t.sends ?? []) {
      const bus = buses.get(sd.bus);
      if (!bus) continue;
      want.add(sd.bus);
      let x = s.sends.get(sd.bus);
      const pre = !!sd.pre;
      if (x && x.pre !== pre) { safe(() => (x!.pre ? s.post : s.gate).disconnect(x!.node)); (pre ? s.post : s.gate).connect(x.node); x.pre = pre; }
      if (!x) {
        x = { node: gain(0), pre, bus: sd.bus };
        (pre ? s.post : s.gate).connect(x.node); x.node.connect(bus.input);
        s.sends.set(sd.bus, x);
        x.node.gain.value = Math.max(0, sd.level);
      } else glide(x.node.gain, Math.max(0, sd.level), false);
    }
    for (const [id, x] of s.sends) if (!want.has(id)) { safe(() => x.node.disconnect()); safe(() => (x.pre ? s.post : s.gate).disconnect(x.node)); s.sends.delete(id); }
  }
  function preview(id: string, v: StripPreview): void {
    const s = id === "master" ? master : strips.get(id) ?? buses.get(id);
    if (!s) return;
    if (v.volume != null) glide(s.fader.gain, Math.max(0, v.volume), false);
    if (v.pan != null && s.pan) glide(s.pan.pan, clamp(v.pan, -1, 1), false);
    if (v.sends) for (const [bus, l] of Object.entries(v.sends)) { const x = s.sends.get(bus); if (x) glide(x.node.gain, Math.max(0, l), false); }
  }
  function dispose(): void {
    for (const s of strips.values()) drop(s);
    for (const s of buses.values()) drop(s);
    drop(master); safe(() => master.limiter?.disconnect());
    strips.clear(); buses.clear();
  }
  return {
    sync, preview, dispose,
    meter: (id: string): AudioNode | null => (id === "master" ? master.out : strips.get(id)?.gate ?? buses.get(id)?.gate ?? null),
    input: (id: string): AudioNode | null => strips.get(id)?.input ?? null,
  };
}
// audio tracks play clips; a video track gets a strip too, so its picture's sound (a media element) can be wired in
const hasSound = (t: Track): boolean => t.kind === "audio" || t.kind === "video";

// ── clip scheduling ──────────────────────────────────────────────────────────────────────────────────────────────

interface Scheduled { src: AudioBufferSourceNode; gain: GainNode }

/** The audio clips sounding in [from, to): of audio tracks, not muted, with a source. */
function playable(p: Project, from: number, to: number, proxy: boolean): { clip: Clip; src: string }[] {
  const kinds = new Map(p.tracks.map((t) => [t.id, t.kind] as const));
  const media = new Map((p.media ?? []).map((m) => [m.id, m] as const));
  const out: { clip: Clip; src: string }[] = [];
  for (const c of p.clips) {
    // a plain src, or an item of the bin (`source: { media }`); nested sequences and generators do not play here
    const id = (c.source as { media?: unknown } | undefined)?.media, m = typeof id === "string" ? media.get(id) : undefined;
    const main = c.src ?? m?.src, small = c.proxy ?? m?.proxy;
    const src = proxy ? small ?? main : main ?? small;
    if (!src || c.muted || kinds.get(c.track) !== "audio") continue;
    if (clipEnd(c) <= from + 1e-6 || c.start >= to) continue;
    out.push({ clip: c, src });
  }
  return out;
}

/**
 * Start buffer sources for clips so that timeline time `from` sounds at context time `when`. Returns the nodes.
 * Offset = clip.in + (from − start) × speed; playbackRate = speed; gain and fades on a per-clip GainNode.
 */
function schedule(ctx: BaseAudioContext, p: Project, list: { clip: Clip; buffer: AudioBuffer | null }[], from: number, when: number, inputOf: (track: string) => AudioNode | null, crossfade: FadeCurve, to = Infinity): Scheduled[] {
  const fades = clipFades(p, crossfade);
  const out: Scheduled[] = [];
  const at = (t: number): number => when + (t - from);
  for (const { clip: c, buffer } of list) {
    const dest = inputOf(c.track);
    if (!buffer || !dest) continue;
    const speed = c.speed || 1, s = c.start, e = Math.min(clipEnd(c), to);
    const a = Math.max(from, s);
    if (e <= a + 1e-6) continue;
    // where the source is at `a` (a registered time map wins over the linear in + (a − start) × speed); a buffer source
    // plays at one rate, so a non-linear map is followed at its start point only
    const offset = Math.max(0, sourceTime(c, a));
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = speed;
    const g = ctx.createGain(), base = Math.max(0, c.gain ?? 1);
    g.gain.value = base;
    src.connect(g); g.connect(dest);
    // fades: the part of each curve after `a`
    const f = fades.get(c.id);
    const fi = f?.fadeIn, fo = f?.fadeOut, end = clipEnd(c);
    const inEnd = fi ? Math.min(s + fi.length, end) : s;
    const outStart = fo ? Math.max(inEnd, end - fo.length) : end;
    // a fade over [r0, r1] (timeline), drawn from `a` on: the part of the curve still to come
    const ramp = (curve: Float32Array, r0: number, r1: number): void => {
      const t0 = Math.max(a, r0);
      if (r1 - t0 <= 1e-4) return;
      const k = Math.min(curve.length - 2, Math.floor(((t0 - r0) / (r1 - r0)) * (curve.length - 1)));
      const part = curve.slice(k).map((v) => v * base);
      if (t0 <= a) g.gain.value = part[0]!;
      // back to back with a fade-in: start a hair later (curves may not overlap)
      const lead = t0 > a ? 1e-4 : 0;
      safe(() => g.gain.setValueCurveAtTime(part, at(t0) + lead, r1 - t0 - lead));
    };
    if (fi && a < inEnd) ramp(fadeCurve(fi.curve ?? "linear", 128), s, inEnd);
    if (fo && outStart < end) ramp(fadeCurve(fo.curve ?? "linear", 128, true), outStart, end);
    src.start(Math.max(when, at(a)), offset, Math.max(0, (e - a) * speed));
    out.push({ src, gain: g });
  }
  return out;
}

// ── loading ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** The default loader: fetch + decodeAudioData, once per src (cached for the context). @tr Varsayılan yükleyici: fetch + decodeAudioData, kaynak başına bir kez (bağlam için önbellekli). */
export function bufferLoader(ctx: BaseAudioContext): BufferLoader {
  const cache = new Map<string, Promise<AudioBuffer>>();
  return (src) => {
    let p = cache.get(src);
    if (!p) {
      p = (async () => {
        if (typeof fetch !== "function") throw merr("M3122", globalThis.__MARCH_DEV__ !== false && "there is no fetch() to load the audio. Fix: run in a browser, or pass your own loader ({ load })");
        const res = await fetch(src);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return ctx.decodeAudioData(await res.arrayBuffer());
      })();
      p.catch(() => cache.delete(src));
      cache.set(src, p);
    }
    return p;
  };
}
async function loadAll(list: { clip: Clip; src: string }[], load: BufferLoader): Promise<{ clip: Clip; buffer: AudioBuffer | null }[]> {
  return Promise.all(list.map(async ({ clip, src }) => ({ clip, buffer: await load(src).catch(() => null) })));
}

// ── the engine ───────────────────────────────────────────────────────────────────────────────────────────────────

function defaultContext(): BaseAudioContext | null {
  const g = globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AudioCtx = g.AudioContext ?? g.webkitAudioContext;
  try { return AudioCtx ? new AudioCtx() : null; } catch { return null; }
}

/**
 * The audio of a studio: a mixing graph kept in step with `studio.project()`, clip playback, meter taps.
 * `audioEngine(s, { effects })` · `engine.play(t, transport)` · `engine.meter("master")`.
 * @tr Bir stüdyonun sesi: `studio.project()` ile eş tutulan bir karıştırma grafiği, klip çalma, ölçer çıkışları.
 */
export function audioEngine(studio: Pick<Studio, "project">, o: AudioEngineOptions = {}): AudioEngine {
  const ctx = o.ctx === undefined ? defaultContext() : o.ctx;
  const playing = signal(false);
  if (!ctx) {
    const none = (): null => null;
    return { ctx: null, supported: false, playing, play: async () => {}, stop() {}, clock: () => (globalThis.performance?.now?.() ?? Date.now()) / 1000, meter: none, input: none, preview() {}, sync() {}, dispose() {} };
  }
  const g = graph(ctx, o);
  const load = o.load ?? bufferLoader(ctx);
  const latency = Math.max(0, o.latency ?? 0.05);
  const crossfade = o.crossfade ?? "equal-power";
  let nodes: Scheduled[] = [], gen = 0, startedFrom = 0, startedAt = 0, lastClips: unknown = null;
  const stopNodes = (): void => { for (const n of nodes) { safe(() => n.src.stop()); safe(() => n.src.disconnect()); safe(() => n.gain.disconnect()); } nodes = []; };
  const position = (): number => startedFrom + Math.max(0, ctx.currentTime - startedAt);

  async function play(from: number, tp?: Transport): Promise<void> {
    if (tp) follow(tp);
    const my = ++gen;
    stopNodes();
    playing.set(true);
    const t0 = ctx!.currentTime;
    const resume = (ctx as AudioContext).resume;
    if ((ctx as AudioContext).state === "suspended" && typeof resume === "function") await resume.call(ctx).catch(() => {});
    const p = untrack(studio.project);
    const list = await loadAll(playable(p, from, Infinity, o.proxies !== false), load);
    if (my !== gen) return;
    const when = ctx!.currentTime + latency, pos = from + (when - t0);
    startedFrom = pos; startedAt = when; lastClips = p.clips;
    nodes = schedule(ctx!, p, list, pos, when, (id) => g.input(id), crossfade);
  }
  function stop(): void { gen++; stopNodes(); playing.set(false); }

  // a transport: play / pause follow it, a jump in its time (a seek) reschedules
  let followed: Transport | null = null, unfollow: (() => void) | null = null;
  function follow(tp: Transport): void {
    if (followed === tp) return;
    unfollow?.(); followed = tp;
    unfollow = effect(() => {
      const on = tp.playing(), t = tp.time();
      untrack(() => {
        if (!on) { if (playing.peek()) stop(); return; }
        if (!playing.peek()) { void play(t); return; }
        if (Math.abs(position() - t) > 0.25 && ctx!.currentTime >= startedAt) void play(t);
      });
    });
  }

  const offSync = effect(() => {
    const p = studio.project();
    untrack(() => {
      g.sync(p);
      // new clips while playing: schedule again from where the sound is
      if (playing.peek() && lastClips !== null && p.clips !== lastClips) void play(position());
    });
  });
  function dispose(): void { stop(); unfollow?.(); offSync(); g.dispose(); }
  if (getOwner()) onCleanup(dispose);
  return {
    ctx, supported: true, playing, play, stop,
    clock: () => ctx.currentTime,
    meter: g.meter, input: g.input, preview: g.preview, sync: g.sync, dispose,
  };
}

// ── offline render (export) ──────────────────────────────────────────────────────────────────────────────────────

export interface RenderOptions {
  /** Sample rate, Hz. Default: the project's, else 48000. @tr Örnekleme hızı, Hz. Varsayılan: projeninki, yoksa 48000. */
  sampleRate?: number | undefined;
  /** Output channels. Default 2. @tr Çıkış kanalları. Varsayılan 2. */
  channels?: number | undefined;
  /** Start, s (default 0). @tr Başlangıç, s (varsayılan 0). */
  from?: number | undefined;
  /** End, s (default the project's length). @tr Bitiş, s (varsayılan projenin uzunluğu). */
  to?: number | undefined;
  effects?: EffectFactory | undefined;
  load?: BufferLoader | undefined;
  crossfade?: FadeCurve | undefined;
  /** Makes the offline context (tests; default OfflineAudioContext). @tr Çevrim dışı bağlamı yapar (testler; varsayılan OfflineAudioContext). */
  context?: ((channels: number, length: number, sampleRate: number) => OfflineAudioContext) | undefined;
}

/**
 * Render a project's sound to an AudioBuffer (the same graph as playback, faster than real time).
 * @tr Bir projenin sesini bir AudioBuffer'a çıkar (çalmadaki grafiğin aynısı, gerçek zamandan hızlı).
 */
export async function renderOffline(p: Project, o: RenderOptions = {}): Promise<AudioBuffer> {
  const rate = o.sampleRate ?? p.sampleRate ?? 48000, ch = o.channels ?? 2;
  const from = Math.max(0, o.from ?? 0), to = Math.max(from, o.to ?? projectDuration(p));
  const length = Math.max(1, Math.ceil((to - from) * rate));
  const G = globalThis as { OfflineAudioContext?: typeof OfflineAudioContext };
  const ctx = o.context ? o.context(ch, length, rate) : G.OfflineAudioContext ? new G.OfflineAudioContext(ch, length, rate) : null;
  if (!ctx) throw merr("M3123", globalThis.__MARCH_DEV__ !== false && "this browser has no OfflineAudioContext to render the mix. Fix: render in a browser with Web Audio, or pass { context: (channels, length, rate) => … }");
  const g = graph(ctx, { effects: o.effects });
  g.sync(p);
  const list = await loadAll(playable(p, from, to, false), o.load ?? bufferLoader(ctx));
  schedule(ctx, p, list, from, 0, (id) => g.input(id), o.crossfade ?? "equal-power", to);
  return ctx.startRendering();
}


// ── analysis (pure) ──────────────────────────────────────────────────────────────────────────────────────────────

const mono = (x: Float32Array | AudioBufferLike): Float32Array => (x instanceof Float32Array ? x : x.getChannelData(0));

/**
 * The zero crossing nearest to time `t` (s) within `window` s each way, for zero-crossing snap (cuts without clicks);
 * `t` when there is none.
 * @tr `t` (s) anına en yakın sıfır geçişi, iki yana `window` s içinde (tıkırtısız kesim için); yoksa `t`.
 */
export function zeroCrossing(x: Float32Array | AudioBufferLike, sampleRate: number, t: number, window = 0.01): number {
  const s = mono(x), i0 = Math.round(t * sampleRate), w = Math.max(1, Math.round(window * sampleRate));
  const hit = (i: number): boolean => i >= 0 && i + 1 < s.length && (s[i] === 0 || (s[i]! < 0) !== (s[i + 1]! < 0));
  for (let d = 0; d <= w; d++) {
    for (const i of d ? [i0 - d, i0 + d] : [i0]) {
      if (!hit(i)) continue;
      const k = Math.abs(s[i]!) <= Math.abs(s[i + 1]!) ? i : i + 1;
      return k / sampleRate;
    }
  }
  return t;
}
