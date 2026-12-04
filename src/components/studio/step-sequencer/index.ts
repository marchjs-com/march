// StepSequencer (march/media): a drum machine. Rows are instruments (name, colour, mute / solo, volume), columns are
// steps (8–32, four patterns A–D that can chain); each step has a velocity, and optionally a chance and ratchets. It
// plays on march/studio/clock (sample-accurate, scheduled ahead on the audio clock) through your `voice(row, time,
// velocity)`: the sequencer makes no sound of its own. The pattern is plain JSON (bind:pattern).
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1):
//   STATE pattern (bind:pattern JSON), shown slot, playing, focus cell, lane mode, clipboard
//   READ prop pattern, preset, voice, context, engine, labels, parts, motion, random, onStep
//   WRITE pattern
//   DERIVE pattern of the shown slot, any solo, track ids
//   COMPOSE IconButton, NumberInput, Button, Slider, Segmented, Menu, Knob
//   ROLE grid, row, rowheader, gridcell; toolbar
//   ARIA label, pressed, rowcount, colcount, valuetext
//   ON key Arrows|Home|End (FOCUS roving through moveCursor), Enter|Space (toggle), Shift+Enter (accent),
//      Shift+ArrowUp|ArrowDown (lane value), Delete|Backspace (clear step)
//   ON press (paint) · DRAG pointerDrag (paint across steps) · DRAG track (velocity lane)
//   TIMER frame (essential, the clock's scheduler; not an animation)
//   EMIT step, play
//   ANIMATE hit pop (play), playhead glides (CSS transition on transform)
//   RESPECT reduced-motion / motion off (still)
//   MIRROR rtl · TRANSLATE text · CLEANUP clock
import "./step-sequencer.css";
import { signal, computed, effect, untrack, onCleanup, batch, type Accessor } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, isRtl, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { model } from "../../../forms/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { pointerDrag, track } from "../../../behaviors/drag/index.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { play as playFx } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { musicClock, type ClockContext } from "../../../studio/clock.ts";
import { audioContext } from "../../../audio/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Menu } from "../../actions/menu/index.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { copy as copyIcon } from "../../../icons/glyphs/copy.ts";
import { clipboard as pasteIcon } from "../../../icons/glyphs/clipboard.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { link } from "../../../icons/glyphs/link.ts";
import { music } from "../../../icons/glyphs/music.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A pattern slot. @tr Bir desen yuvası. */
export type PatternSlot = "A" | "B" | "C" | "D";
const SLOTS: readonly PatternSlot[] = ["A", "B", "C", "D"];
/** One instrument row. @tr Bir enstrüman satırı. */
export interface SeqTrack {
  id: string; name: string; color?: ColorToken | undefined;
  mute?: boolean | undefined; solo?: boolean | undefined;
  /** 0–1, default 1. @tr 0–1, varsayılan 1. */
  volume?: number | undefined;
}
/** One pattern: per row id, a velocity per step (0 = off, 0–1), and optionally a chance (0–1) and ratchets (1–4). @tr Bir desen: satır kimliği başına adım başına hız (0 = kapalı, 0–1); isteğe bağlı olasılık (0–1) ve tekrar (1–4). */
export interface SeqPattern {
  length: number;
  steps: Record<string, number[]>;
  prob?: Record<string, number[]> | undefined;
  ratchet?: Record<string, number[]> | undefined;
}
/** The whole drum machine as JSON (bind:pattern). @tr Tüm davul makinesi JSON olarak (bind:pattern). */
export interface SequencerData {
  version: 1;
  bpm: number;
  /** 0–1. @tr 0–1. */
  swing: number;
  /** Steps per beat (4 = sixteenths, 2 = eighths), default 4. @tr Vuruş başına adım (4 = onaltılık, 2 = sekizlik), varsayılan 4. */
  division?: number | undefined;
  tracks: SeqTrack[];
  patterns: Partial<Record<PatternSlot, SeqPattern>>;
  current: PatternSlot;
  /** Play the patterns one after another (A → B → …, the ones that exist). @tr Desenleri art arda çal (A → B → …, var olanlar). */
  chain: boolean;
}
/** One sound to make: the row, its audio time and velocity (volume applied). @tr Çalınacak bir ses: satır, ses zamanı ve hız (ses düzeyi uygulanmış). */
export type SeqVoice = (row: SeqTrack, time: number, velocity: number) => void;
/** A hit of a step (for onStep). @tr Bir adımın vuruşu (onStep için). */
export interface SeqHit { row: string; velocity: number }
export type SequencerLane = "velocity" | "chance" | "ratchet";
/** Parts that can be turned off. @tr Kapatılabilen parçalar. */
export interface SequencerParts {
  play?: boolean; tempo?: boolean; tap?: boolean; swing?: boolean; patterns?: boolean; chain?: boolean; length?: boolean;
  presets?: boolean; copy?: boolean; clear?: boolean; random?: boolean; lane?: boolean; volume?: boolean; mute?: boolean; solo?: boolean; playhead?: boolean;
}
export interface SequencerLabels {
  sequencer?: string; play?: string; stop?: string; tempo?: string; tap?: string; swing?: string; pattern?: string; chain?: string;
  length?: string; presets?: string; copy?: string; paste?: string; clear?: string; random?: string; mute?: string; solo?: string;
  volume?: string; velocity?: string; chance?: string; ratchet?: string; lane?: string;
  /** "Step {n}" / your own function. @tr "Adım {n}" ya da kendi işleviniz. */
  step?: (n: number) => string;
}

// ── pure helpers ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Euclidean rhythm: `pulses` hits spread as evenly as possible over `steps`, rotated by `rotate`. @tr Öklid ritmi: `pulses` vuruş `steps` adıma olabildiğince eşit dağılır, `rotate` kadar döndürülür. */
export function euclid(pulses: number, steps: number, rotate = 0): boolean[] {
  const n = Math.max(1, Math.round(steps)), k = clamp(Math.round(pulses), 0, n);
  const out = Array.from({ length: n }, (_, i) => k > 0 && Math.floor((i * k) / n) !== Math.floor(((i - 1) * k) / n));
  const r = ((Math.round(rotate) % n) + n) % n;
  return out.slice(n - r).concat(out.slice(0, n - r));
}
/** Steps from text: `X` accent (1), `x` hit (0.75), `o` ghost (0.4), anything else off. @tr Metinden adımlar: `X` vurgulu (1), `x` vuruş (0.75), `o` hayalet (0.4), diğerleri kapalı. */
export const parseSteps = (s: string): number[] => [...s].map((c) => (c === "X" ? 1 : c === "x" ? 0.75 : c === "o" ? 0.4 : 0));

/** The default kit rows (ids are what `voice` gets: kick, snare, clap, hat, open, tom, rim). @tr Varsayılan set satırları (kimlikler `voice`a gelir: kick, snare, clap, hat, open, tom, rim). */
export const DEFAULT_TRACKS: readonly SeqTrack[] = [
  { id: "kick", name: "Kick", color: "brand-orange" }, { id: "snare", name: "Snare", color: "brand-blue" },
  { id: "clap", name: "Clap", color: "brand-pink" }, { id: "hat", name: "Closed hat", color: "brand-gold" },
  { id: "open", name: "Open hat", color: "brand-green" }, { id: "tom", name: "Tom", color: "brand-purple" },
  { id: "rim", name: "Rim", color: "cat-6" },
];
/** An empty drum machine. @tr Boş bir davul makinesi. */
export function emptySequence(tracks: readonly SeqTrack[] = DEFAULT_TRACKS, length = 16, bpm = 120): SequencerData {
  return { version: 1, bpm, swing: 0, tracks: tracks.map((x) => ({ ...x })), patterns: { A: { length, steps: {} } }, current: "A", chain: false };
}
const preset = (name: string, bpm: number, length: number, rows: Record<string, string>, o: { swing?: number; division?: number; names?: Record<string, string>; ratchet?: Record<string, string> } = {}): { name: string; make: () => SequencerData } => ({
  name,
  make: () => {
    const d = emptySequence(DEFAULT_TRACKS.map((x) => ({ ...x, name: o.names?.[x.id] ?? x.name })), length, bpm);
    d.swing = o.swing ?? 0;
    if (o.division) d.division = o.division;
    const p = d.patterns.A!;
    for (const [id, s] of Object.entries(rows)) p.steps[id] = parseSteps(s.padEnd(length, "."));
    if (o.ratchet) p.ratchet = Object.fromEntries(Object.entries(o.ratchet).map(([id, s]) => [id, [...s.padEnd(length, "1")].map((c) => Number(c) || 1)]));
    return d;
  },
});
const DUM = { kick: "Düm", rim: "Tek", tom: "Ka" };
/** Built-in patterns (rhythms, not recordings). @tr Hazır desenler (ritimler, kayıt değil). */
export const SEQUENCER_PRESETS: readonly { name: string; make: () => SequencerData }[] = [
  preset("Four on the Floor", 124, 16, { kick: "X...X...X...X...", clap: "....X.......X...", hat: "..x...x...x...x.", open: "..........o....." }),
  preset("Breakbeat", 96, 16, { kick: "X.x.......x.x...", snare: "....X..o.o..X..o", hat: "x.x.x.x.x.x.x.x." }, { swing: 0.15 }),
  preset("Boom Bap", 90, 16, { kick: "X......x..x.....", snare: "....X.......X...", hat: "x.x.x.x.x.x.x.xo" }, { swing: 0.35 }),
  preset("Trap", 140, 16, { kick: "X......x.x......", clap: "........X.......", hat: "x.x.x.x.x.x.xxxx", open: "...........o...." }, { ratchet: { hat: "1111111111112131" } }),
  preset("Halay 2/4", 110, 16, { kick: "X.......X.x.....", rim: "....x.x.....x.x.", hat: "x...x...x...x..." }, { names: DUM }),
  preset("Çiftetelli 8/8", 100, 16, { kick: "X.....X.X.......", rim: "....x.......x...", tom: "..o.....o.o...o." }, { names: DUM }),
  preset("Aksak 9/8", 120, 9, { kick: "X...X....", rim: "..x...X.x", hat: "x.x.x.x.." }, { division: 2, names: DUM }),
  preset("Karşılama 9/8", 110, 9, { kick: "X.....X..", rim: "..x.x...x", tom: "....o.o.." }, { division: 2, names: DUM }),
];

const LENGTHS = [8, 12, 16, 24, 32];

export interface StepSequencerProps {
  /** The drum machine as JSON (bind:pattern). @tr JSON olarak davul makinesi (bind:pattern). */
  pattern?: SequencerData | undefined;
  /** Writes the pattern back (bind:pattern). @tr Deseni geri yazar (bind:pattern). */
  setPattern?: ((v: SequencerData) => void) | undefined;
  /** Called with the pattern on every edit. @tr Her düzenlemede desenle çağrılır. */
  onChange?: ((v: SequencerData) => void) | undefined;
  /** Start from a built-in preset (its name) when no pattern is given. @tr Desen verilmediğinde hazır bir desenle (adı) başla. */
  preset?: string | undefined;
  /** Rows of an empty machine (default: the kit rows). @tr Boş makinenin satırları (varsayılan: set satırları). */
  tracks?: readonly SeqTrack[] | undefined;
  /** Makes the sound: `(row, time, velocity)`, time on the audio context. @tr Sesi çıkarır: `(row, time, velocity)`, zaman ses bağlamında. */
  voice?: SeqVoice | undefined;
  /** The audio context to schedule on (default: march/audio's shared one; none: silent). @tr Planlanacak ses bağlamı (varsayılan: march/audio'nun ortak bağlamı; yoksa sessiz). */
  context?: ClockContext | null | undefined;
  /** A sound engine: its context and voice in one. @tr Bir ses motoru: bağlamı ve sesi bir arada. */
  engine?: { context?: ClockContext | null | undefined; voice?: SeqVoice | undefined } | undefined;
  /** Each played step: its index in the pattern, audio time and hits. @tr Çalınan her adım: desendeki sırası, ses zamanı ve vuruşlar. */
  onStep?: ((step: number, time: number, hits: SeqHit[]) => void) | undefined;
  /** Play started (true) or stopped (false). @tr Çalma başladı (true) ya da durdu (false). */
  onPlay?: ((playing: boolean) => void) | undefined;
  /** Lanes under the grid: velocity always, chance and ratchet when listed (default ["velocity"]). @tr Izgara altındaki şeritler: hız her zaman, olasılık ve tekrar listelenince (varsayılan ["velocity"]). */
  lanes?: readonly SequencerLane[] | undefined;
  /** Parts on or off. @tr Parçalar açık ya da kapalı. */
  parts?: SequencerParts | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: SequencerLabels | undefined;
  /** Motion: false / "none" stops the hit pop and the playhead glide (reduced motion too). @tr Hareket: false / "none" vuruş sıçramasını ve oynatma çizgisi kaymasını durdurur (azaltılmış hareket de). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** The hit effect of a step: your own `(el, velocity) => …`, or false. @tr Bir adımın vuruş efekti: kendi `(el, velocity) => …` işleviniz ya da false. */
  hit?: false | ((el: HTMLElement, velocity: number) => unknown) | undefined;
  /** Random numbers 0–1 for chance and the random fill (default Math.random). @tr Olasılık ve rastgele doldurma için 0–1 sayılar (varsayılan Math.random). */
  random?: (() => number) | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const POP: Keyframe[] = [{ transform: "scale(1)" }, { transform: "scale(1.2)", offset: 0.3 }, { transform: "scale(1)" }];

/** `<StepSequencer bind:pattern={$beat} voice={(row, time, v) => kit.play(row.id, time, v)} />` */
export function StepSequencer(props: StepSequencerProps): Element {
  const initial = (): SequencerData => {
    const p = props.preset ? SEQUENCER_PRESETS.find((x) => x.name === props.preset) : null;
    return p ? p.make() : emptySequence(props.tracks ?? DEFAULT_TRACKS);
  };
  const [data, setData] = model<SequencerData>(props, untrack(initial), "pattern");
  const part = (k: keyof SequencerParts): boolean => props.parts?.[k] ?? true;
  const L = (k: Exclude<keyof SequencerLabels, "step">, def: () => string): string => props.labels?.[k] ?? def();
  const stepName = (n: number): string => props.labels?.step?.(n) ?? t`Step ${n}`;
  const rnd = (): number => (props.random ?? Math.random)();
  const lanes = (): readonly SequencerLane[] => props.lanes ?? ["velocity"];

  // DERIVE the shown slot (it follows the playing one while chaining), its pattern, rows, length
  const shown = signal<PatternSlot>(untrack(data).current);
  const pat = computed((): SeqPattern => data().patterns[shown()] ?? { length: data().patterns.A?.length ?? 16, steps: {} });
  const len = computed(() => clamp(Math.round(pat().length) || 16, 1, 64));
  const tracks = computed(() => data().tracks);
  const ids = computed(() => tracks().map((x) => x.id).join("\u0001"));
  const anySolo = computed(() => tracks().some((x) => x.solo));
  const div = computed((): number => data().division ?? 4);

  // WRITE: every edit makes a new pattern object (JSON stays plain)
  function edit(fn: (d: SequencerData, p: SeqPattern) => void): void {
    const d: SequencerData = JSON.parse(JSON.stringify(untrack(data)));
    const slot = untrack(shown);
    const p = (d.patterns[slot] ??= { length: untrack(len), steps: {} });
    fn(d, p);
    setData(d);
  }
  const lane = (p: SeqPattern, key: "steps" | "prob" | "ratchet", id: string, n: number, fill: number): number[] => {
    const rec = (key === "steps" ? p.steps : (p[key] ??= {}));
    const a = rec[id] ?? [];
    while (a.length < n) a.push(fill);
    return (rec[id] = a);
  };
  const vel = (id: string, i: number): number => pat().steps[id]?.[i] ?? 0;
  const setStep = (id: string, i: number, v: number): void => edit((_d, p) => { lane(p, "steps", id, untrack(len), 0)[i] = clamp(v, 0, 1); });
  const setTrack = (id: string, patch: Partial<SeqTrack>): void => edit((d) => { d.tracks = d.tracks.map((x) => (x.id === id ? { ...x, ...patch } : x)); });

  // ── playback: the clock schedules ahead; hits go to the voice with their audio time ────────────────────────────
  let real: ClockContext | null | undefined;
  const ctxOf = (): ClockContext | null => (real !== undefined ? real : (real = props.context ?? props.engine?.context ?? audioContext()));
  const proxy: ClockContext = { get currentTime() { return ctxOf()?.currentTime ?? (globalThis.performance?.now?.() ?? Date.now()) / 1000; } };
  const clock = musicClock(proxy, { bpm: untrack(data).bpm, swing: untrack(data).swing, steps: untrack(div) });
  effect(() => clock.set({ bpm: data().bpm, swing: data().swing, steps: div() }));
  const playing = clock.playing;
  let cursor = 0, playSlot: PatternSlot = "A";
  const queue: { tick: number; slot: PatternSlot; step: number; hits: SeqHit[] }[] = [];
  const now = signal<{ slot: PatternSlot; step: number } | null>(null);
  clock.onStep((tick, time) => {
    const d = untrack(data), p = d.patterns[playSlot] ?? { length: 16, steps: {} };
    const n = clamp(Math.round(p.length) || 16, 1, 64), solo = d.tracks.some((x) => x.solo);
    if (cursor >= n) cursor = 0;
    const voice = props.voice ?? props.engine?.voice, dur = clock.stepDuration(), hits: SeqHit[] = [];
    for (const tk of d.tracks) {
      const v = p.steps[tk.id]?.[cursor] ?? 0;
      if (!v || tk.mute || (solo && !tk.solo)) continue;
      if (rnd() >= (p.prob?.[tk.id]?.[cursor] ?? 1)) continue;
      const velocity = v * (tk.volume ?? 1), r = clamp(Math.round(p.ratchet?.[tk.id]?.[cursor] ?? 1), 1, 4);
      for (let k = 0; k < r; k++) voice?.(tk, time + (k * dur) / r, velocity);
      hits.push({ row: tk.id, velocity });
    }
    queue.push({ tick, slot: playSlot, step: cursor, hits });
    props.onStep?.(cursor, time, hits);
    cursor++;
    if (cursor >= n) {
      cursor = 0;
      // the next pattern: the next existing one when chaining, else the one shown now
      if (d.chain) { const have = SLOTS.filter((s) => d.patterns[s]); playSlot = have[(have.indexOf(playSlot) + 1) % have.length] ?? playSlot; }
      else playSlot = untrack(shown);
    }
  });
  // UI: what is audible now (the clock's position), the hits pop
  effect(() => {
    const pos = clock.position();
    if (!clock.playing()) { now.set(null); return; }
    let last: (typeof queue)[number] | null = null;
    while (queue.length && queue[0]!.tick <= pos.tick) last = queue.shift()!;
    if (!last) return;
    const at = last;
    untrack(() => {
      batch(() => { now.set({ slot: at.slot, step: at.step }); if (data().chain && shown() !== at.slot) shown.set(at.slot); });
      if (props.hit === false || still(props.motion) || at.slot !== shown()) return;
      const col = root.querySelectorAll<HTMLElement>(`.m-seq-step[data-col="${at.step}"]`);
      for (const x of at.hits) {
        const el = Array.from(col).find((b) => b.dataset["row"] === x.row);
        if (el) props.hit ? props.hit(el, x.velocity) : playFx(el, POP, { duration: 220, easing: "out" });
      }
    });
  });
  function toggle(): void {
    if (untrack(playing)) { clock.stop(); queue.length = 0; props.onPlay?.(false); return; }
    const c = ctxOf() as (ClockContext & { state?: string; resume?: () => Promise<void> }) | null;
    if (c?.state === "suspended") void c.resume?.();
    cursor = 0; playSlot = untrack(shown); queue.length = 0;
    clock.start();
    props.onPlay?.(true);
  }
  onCleanup(() => clock.dispose());

  // ── focus, keys, painting ───────────────────────────────────────────────────────────────────────────────────────
  const focus = signal<[number, number]>([0, 0]);
  const laneMode = signal<SequencerLane>("velocity");
  const clip = signal<SeqPattern | null>(null);
  const cellOf = (r: number, c: number): HTMLElement | null => root.querySelector(`.m-seq-step[data-r="${r}"][data-col="${c}"]`);
  const moveTo = (r: number, c: number): void => { focus.set([r, c]); cellOf(r, c)?.focus(); };
  const laneValue = (id: string, i: number): number => {
    const m = untrack(laneMode), p = untrack(pat);
    return m === "velocity" ? vel(id, i) : m === "chance" ? p.prob?.[id]?.[i] ?? 1 : ((p.ratchet?.[id]?.[i] ?? 1) - 1) / 3;
  };
  const setLane = (id: string, i: number, v: number): void => {
    const m = untrack(laneMode);
    if (m === "velocity") { if (untrack(() => vel(id, i)) > 0 || v > 0) setStep(id, i, Math.max(0.05, v)); return; }
    edit((_d, p) => {
      if (m === "chance") lane(p, "prob", id, untrack(len), 1)[i] = Math.round(clamp(v, 0, 1) * 20) / 20;
      else lane(p, "ratchet", id, untrack(len), 1)[i] = 1 + Math.round(clamp(v, 0, 1) * 3);
    });
  };
  function onKey(e: KeyboardEvent): void {
    const cell = (e.target as Element).closest?.(".m-seq-step") as HTMLElement | null;
    if (!cell) return;
    const r = Number(cell.dataset["r"]), c = Number(cell.dataset["col"]), list = untrack(tracks), tk = list[r];
    if (!tk) return;
    const n = untrack(len);
    if (e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      setLane(tk.id, c, laneValue(tk.id, c) + (e.key === "ArrowUp" ? 0.1 : -0.1));
      return;
    }
    if (isActivateKey(e)) {
      e.preventDefault();
      const v = vel(tk.id, c);
      setStep(tk.id, c, e.shiftKey ? (v === 1 ? 0.75 : 1) : v > 0 ? 0 : 0.75);
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); setStep(tk.id, c, 0); return; }
    const next = moveCursor({ key: e.key, index: r * n + c, count: list.length * n, columns: n, rtl: isRtl(root), ctrl: e.ctrlKey || e.metaKey });
    if (next == null) return;
    e.preventDefault();
    moveTo(Math.floor(next / n), next % n);
  }
  // press: toggle the step and paint the same value across the steps the pointer passes
  function onDown(e: PointerEvent): void {
    const cell = (e.target as Element).closest?.(".m-seq-step") as HTMLElement | null;
    if (!cell || e.button !== 0) return;
    const list = untrack(tracks), r = Number(cell.dataset["r"]), c = Number(cell.dataset["col"]), id = list[r]?.id;
    if (!id) return;
    const paint = vel(id, c) > 0 ? 0 : 0.75;
    focus.set([r, c]);
    setStep(id, c, paint);
    const doc = root.ownerDocument;
    pointerDrag(e, {
      threshold: 2,
      onMove: (p) => {
        const el = doc.elementFromPoint?.(p.clientX, p.clientY)?.closest?.(".m-seq-step") as HTMLElement | null;
        if (!el || !root.contains(el)) return;
        const rr = Number(el.dataset["r"]), cc = Number(el.dataset["col"]), rid = untrack(tracks)[rr]?.id;
        if (rid && (vel(rid, cc) > 0) !== (paint > 0)) setStep(rid, cc, paint);
      },
    });
  }

  // ── toolbar ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const randomFill = (): void => edit((d, p) => {
    const n = untrack(len);
    for (const tk of d.tracks) {
      if (tk.mute) continue;
      const hits = euclid(Math.floor(rnd() * (n / 2 + 1)), n, Math.floor(rnd() * n));
      p.steps[tk.id] = hits.map((on, i) => (on ? (i % 4 === 0 ? 1 : 0.55 + Math.round(rnd() * 4) / 10) : 0));
    }
  });
  const setLength = (n: number): void => edit((_d, p) => {
    p.length = n;
    for (const rec of [p.steps, p.prob, p.ratchet]) if (rec) for (const k of Object.keys(rec)) rec[k] = rec[k]!.slice(0, n);
  });
  const pickSlot = (s: PatternSlot): void => {
    shown.set(s);
    edit((d, p) => { d.current = s; if (!d.patterns[s]) d.patterns[s] = { ...p, steps: {} }; });
  };
  const toolbar = h("div", { class: "m-seq-bar", role: "toolbar", get "aria-label"() { return L("sequencer", () => t`Step sequencer`); } },
    part("play") ? h(IconButton, {
      class: "m-seq-play", variant: "solid", shape: "round", size: "lg", pressed: playing,
      icon: () => glyph(playing() ? pauseIcon : playIcon),
      label: () => (playing() ? L("stop", () => t`Stop`) : L("play", () => t`Play`)), onClick: toggle,
    }) : null,
    part("tempo") ? h("div", { class: "m-seq-tempo" },
      h(NumberInput, { get value() { return data().bpm; }, onChange: (v: number | null) => { if (v) edit((d) => { d.bpm = clamp(v, 20, 400); }); }, min: 20, max: 400, step: 1, decimals: 0, suffix: "BPM", class: "m-seq-bpm", get "aria-label"() { return L("tempo", () => t`Tempo`); } }),
      part("tap") ? h(Button, { size: "sm", variant: "secondary", class: "m-seq-tap", onClick: () => { const v = clock.tap(); if (v) edit((d) => { d.bpm = v; }); } }, () => L("tap", () => t`Tap`)) : null) : null,
    part("swing") ? h("label", { class: "m-seq-swing" }, h("span", { class: "m-seq-cap" }, () => L("swing", () => t`Swing`)),
      h(Slider, { get value() { return Math.round(data().swing * 100); }, onChange: (v: number) => edit((d) => { d.swing = clamp(v / 100, 0, 1); }), min: 0, max: 100, step: 1, format: (v: number) => `${v}%`, valueText: (v: number) => `${v}%` })) : null,
    part("patterns") ? h(Segmented, { class: "m-seq-slots", size: "sm" as const, options: SLOTS.map((s) => ({ value: s, label: s })), get value() { return shown(); }, onChange: (v: unknown) => pickSlot(v as PatternSlot), get "aria-label"() { return L("pattern", () => t`Pattern`); } }) : null,
    part("chain") ? h(IconButton, { icon: glyph(link), size: "sm", pressed: () => data().chain, label: () => L("chain", () => t`Chain patterns`), onClick: () => edit((d) => { d.chain = !d.chain; }) }) : null,
    part("length") ? h(Segmented, { class: "m-seq-length", size: "sm" as const, options: LENGTHS.map((n) => ({ value: n, label: String(n) })), get value() { return len(); }, onChange: (v: unknown) => setLength(Number(v)), get "aria-label"() { return L("length", () => t`Steps`); } }) : null,
    h("div", { class: "m-seq-actions" },
      part("presets") ? h(Menu, { label: () => L("presets", () => t`Presets`), icon: glyph(music), size: "sm", variant: "ghost",
        items: () => SEQUENCER_PRESETS.map((x) => ({ label: () => t(x.name), onSelect: () => { const d = x.make(); shown.set("A"); setData(d); } })) }) : null,
      part("copy") ? h(IconButton, { icon: glyph(copyIcon), size: "sm", label: () => L("copy", () => t`Copy pattern`), onClick: () => clip.set(JSON.parse(JSON.stringify(untrack(pat)))) }) : null,
      part("copy") ? () => (clip() ? h(IconButton, { icon: glyph(pasteIcon), size: "sm", class: "m-seq-paste", label: () => L("paste", () => t`Paste pattern`), onClick: () => edit((d) => { d.patterns[untrack(shown)] = JSON.parse(JSON.stringify(untrack(clip))); }) }) : null) : null,
      part("clear") ? h(IconButton, { icon: glyph(trash), size: "sm", label: () => L("clear", () => t`Clear pattern`), onClick: () => edit((_d, p) => { p.steps = {}; delete p.prob; delete p.ratchet; }) }) : null,
      part("random") ? h(IconButton, { icon: glyph(sparkles), size: "sm", label: () => L("random", () => t`Random fill`), onClick: randomFill }) : null));

  // ── grid: one row per instrument; cells are built once per (rows, length) and read their state live ────────────
  const rowsView = (): unknown => {
    ids(); const n = len(), beat = div();
    return untrack(() => tracks().map((tk0, r) => {
      const id = tk0.id;
      const tk = (): SeqTrack => tracks().find((x) => x.id === id) ?? tk0;
      const name = (): string => t(tk().name);
      const head = h("div", { class: "m-seq-head", role: "rowheader" },
        h("span", { class: "m-seq-led", "aria-hidden": "true" }),
        h("span", { class: "m-seq-name" }, name),
        part("mute") ? h(IconButton, { icon: "M", size: "xs", class: "m-seq-mute", pressed: () => !!tk().mute, label: () => `${L("mute", () => t`Mute`)} ${name()}`, onClick: () => setTrack(id, { mute: !untrack(tk).mute }) }) : null,
        part("solo") ? h(IconButton, { icon: "S", size: "xs", class: "m-seq-solo", pressed: () => !!tk().solo, label: () => `${L("solo", () => t`Solo`)} ${name()}`, onClick: () => setTrack(id, { solo: !untrack(tk).solo }) }) : null,
        part("volume") ? h(Knob, { size: 30, min: 0, max: 100, showValue: false, get value() { return Math.round((tk().volume ?? 1) * 100); }, onCommit: (v: number) => setTrack(id, { volume: v / 100 }), class: "m-seq-vol", get "aria-label"() { return `${L("volume", () => t`Volume`)} ${name()}`; }, valueText: (v: number) => `${v}%` }) : null);
      const cells = Array.from({ length: n }, (_, c) => h("div", { role: "gridcell", class: cx("m-seq-cell", c % beat === 0 && "is-beat") },
        h("button", {
          type: "button", class: () => cx("m-seq-step", vel(id, c) > 0 && "is-on", vel(id, c) >= 1 && "is-accent", now()?.step === c && now()?.slot === shown() && "is-now", (pat().prob?.[id]?.[c] ?? 1) < 1 && "is-chance", (pat().ratchet?.[id]?.[c] ?? 1) > 1 && "is-ratchet"),
          "data-r": String(r), "data-row": id, "data-col": String(c),
          tabindex: () => (focus()[0] === r && focus()[1] === c ? "0" : "-1"),
          "aria-pressed": () => String(vel(id, c) > 0),
          "aria-label": () => { const v = vel(id, c); return `${name()}, ${stepName(c + 1)}${v > 0 ? `, ${Math.round(v * 100)}%` : ""}`; },
          style: () => ({ "--m-seq-v": String(vel(id, c)) }),
          onFocus: () => focus.set([r, c]),
          // a click without a pointer press (a screen reader's virtual cursor) toggles too
          onClick: (e: MouseEvent) => { if (e.detail === 0) setStep(id, c, vel(id, c) > 0 ? 0 : 0.75); },
        })));
      return h("div", { class: () => cx("m-seq-row", tk().mute && "is-muted", anySolo() && !tk().solo && "is-dimmed"), role: "row", "data-m-color": () => colorAttr(tk().color), "aria-rowindex": String(r + 1) }, head, cells);
    }));
  };
  const grid = h("div", {
    class: "m-seq-grid", role: "grid", get "aria-label"() { return L("sequencer", () => t`Step sequencer`); },
    "aria-rowcount": () => String(tracks().length), "aria-colcount": () => String(len() + 1),
    onKeyDown: onKey, onPointerDown: onDown,
  }, rowsView,
  part("playhead") ? h("div", { class: "m-seq-playhead", "aria-hidden": "true" },
    h("span", { class: () => cx("m-seq-playhead-bar", now() && now()!.slot === shown() && "is-on", still(props.motion) && "is-still"), style: () => ({ "--m-seq-at": String(now()?.step ?? 0) }) })) : null);

  // ── lane: velocity (chance, ratchet) of the focused row, drawn under the steps; drag to draw values ────────────
  const laneRow = computed(() => tracks()[focus()[0]] ?? tracks()[0]);
  const laneArea = h("div", { class: "m-seq-lane-bars", "aria-hidden": "true" }, () => {
    const n = len();
    return Array.from({ length: n }, (_, c) => h("span", {
      class: () => cx("m-seq-lane-bar", laneMode() === "velocity" && !vel(laneRow()?.id ?? "", c) && "is-off"),
      style: () => { laneMode(); pat(); const id = laneRow()?.id ?? ""; return { "--m-seq-v": String(untrack(() => laneValue(id, c))) }; },
    }));
  }) as HTMLElement;
  track(laneArea, {
    rtl: () => isRtl(root),
    onMove: (p) => { const id = untrack(laneRow)?.id; if (!id) return; const n = untrack(len); setLane(id, clamp(Math.floor(p.x * n), 0, n - 1), 1 - p.y); },
  });
  const laneView = part("lane") ? h("div", { class: "m-seq-lane", "data-m-color": () => colorAttr(laneRow()?.color) },
    h("div", { class: "m-seq-lane-head" },
      () => (lanes().length > 1
        ? h(Segmented, { size: "sm" as const, get value() { return laneMode(); }, onChange: (v: unknown) => laneMode.set(v as SequencerLane), get "aria-label"() { return L("lane", () => t`Lane`); },
          options: () => lanes().map((m) => ({ value: m, label: m === "velocity" ? L("velocity", () => t`Velocity`) : m === "chance" ? L("chance", () => t`Chance`) : L("ratchet", () => t`Ratchet`) })) })
        : h("span", { class: "m-seq-cap" }, () => L("velocity", () => t`Velocity`))),
      h("span", { class: "m-seq-lane-name" }, () => t(laneRow()?.name ?? ""))),
    laneArea) : null;

  const root = h("div", {
    class: () => cx("m-seq", playing() && "is-playing", val(props.class)),
    style: () => ({ "--m-seq-len": String(len()), "--m-seq-div": String(div()) }),
  }, toolbar, h("div", { class: "m-seq-body" }, grid, laneView)) as HTMLElement;
  return root;
}

