// Metronome (march/media): tempo (a Knob, nudge, tap tempo), time signature with groupings (2/4 … 9/8 aksak 2+2+2+3),
// accents, subdivisions, sound on / off, a speed trainer and a count-in. Clicks are scheduled ahead on the audio clock
// (march/studio/clock), so they stay sample-accurate; the pendulum and the beat dots follow the same clock on the
// motion engine (reduced motion or `motion={false}`: dots only, no swing, no pop). `countIn()` is the same count-in for
// recorders: it resolves with the audio time of the downbeat.
//
// Semantic pseudocode (docs/internal/semantic-map.md › 1):
//   STATE bpm (bind:bpm), signature, grouping, subdivision, sound, playing
//   READ prop signature, grouping, accents, subdivision, sound, voice, context, visual, countIn, trainer, labels, parts, motion
//   WRITE bpm
//   DERIVE beats, accent levels, tempo marking
//   COMPOSE Knob, IconButton, Button, Segmented
//   ROLE group, status (beat readout) · ARIA label, pressed
//   ON key (Knob, buttons own theirs) · TIMER frame (essential: the clock's scheduler, not an animation)
//   EMIT beat, play, bpm
//   ANIMATE pendulum (onFrame, write phase, synced to the audio clock), beat pop (play)
//   RESPECT reduced-motion / motion off (still: dots only)
//   TRANSLATE text · FORMAT number · CLEANUP clock, frame
import "./metronome.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { play as playFx } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { musicClock, type ClockContext, type Signature } from "../../../studio/clock.ts";
import { audioContext } from "../../../audio/index.ts";
import { clickSamples, type ClickSound } from "../../../afx/click.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { bell } from "../../../icons/glyphs/bell.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A click's weight: 2 the downbeat, 1 a group start, 0 a beat, "sub" a subdivision. @tr Bir tıkın ağırlığı: 2 ölçü başı, 1 grup başı, 0 vuruş, "sub" alt bölüm. */
export type ClickLevel = 2 | 1 | 0 | "sub";
/** Makes a click at an audio time. @tr Bir ses zamanında tık çıkarır. */
export type ClickVoice = (level: ClickLevel, time: number) => void;

/** Signatures and their groupings (the first is the default): 9/8 is aksak 2+2+2+3. @tr Ölçüler ve gruplamaları (ilki varsayılan): 9/8 aksak 2+2+2+3. */
export const METER_GROUPINGS: Readonly<Record<string, readonly (readonly number[])[]>> = {
  "2/4": [[2]], "3/4": [[3]], "4/4": [[4], [2, 2]], "5/8": [[2, 3], [3, 2]], "6/8": [[3, 3]],
  "7/8": [[2, 2, 3], [3, 2, 2], [2, 3, 2]], "9/8": [[2, 2, 2, 3], [3, 3, 3], [2, 3, 2, 2]],
};
/** "7/8" → [7, 8]. @tr "7/8" → [7, 8]. */
export const parseSignature = (s: string): Signature => { const [b, u] = s.split("/").map(Number); return [clamp(Math.round(b || 4), 1, 32), [1, 2, 4, 8, 16].includes(u ?? 0) ? u! : 4]; };
/** Accent of each beat: 2 the first, 1 where a group starts, 0 elsewhere. @tr Her vuruşun vurgusu: ilki 2, grup başları 1, diğerleri 0. */
export function beatAccents(beats: number, grouping?: readonly number[]): (0 | 1 | 2)[] {
  const out: (0 | 1 | 2)[] = Array.from({ length: beats }, (_, i) => (i === 0 ? 2 : 0));
  let at = 0;
  for (const g of grouping ?? []) { if (at > 0 && at < beats) out[at] = 1; at += g; }
  return out;
}
/** The classic name of a tempo (Largo … Prestissimo). @tr Bir tempunun klasik adı (Largo … Prestissimo). */
export function tempoMarking(bpm: number): string {
  const M: [number, string][] = [[40, "Grave"], [60, "Largo"], [66, "Larghetto"], [76, "Adagio"], [108, "Andante"], [120, "Moderato"], [156, "Allegro"], [176, "Vivace"], [200, "Presto"]];
  return M.find(([v]) => bpm < v)?.[1] ?? "Prestissimo";
}

/**
 * The built-in click: march/afx's click samples (the same sound as the metronome effect), the accented one on the
 * downbeat and group starts, quieter for subdivisions. Null without Web Audio.
 * @tr Hazır tık: march/afx'in tık örnekleri (metronom efektiyle aynı ses); ölçü ve grup başında vurgulu, alt bölümde kısık. Web Audio yoksa null.
 */
export function clickVoice(ctx: ClockContext | null | undefined, volume = 0.6, sound: ClickSound = "wood"): ClickVoice | null {
  const actx = ctx as AudioContext | null | undefined;
  if (!actx || typeof actx.createBufferSource !== "function") return null;
  const bufs: (AudioBuffer | undefined)[] = [];
  const buf = (accent: boolean): AudioBuffer => {
    const k = accent ? 1 : 0;
    if (!bufs[k]) { const x = clickSamples(sound, accent, actx.sampleRate); const b = actx.createBuffer(1, x.length, actx.sampleRate); b.copyToChannel(x, 0); bufs[k] = b; }
    return bufs[k]!;
  };
  return (level, time) => {
    const s = actx.createBufferSource(), g = actx.createGain();
    s.buffer = buf(level === 2 || level === 1);
    g.gain.value = (level === "sub" ? 0.45 : level === 1 ? 0.75 : 1) * volume;
    s.connect(g).connect(actx.destination);
    s.start(time);
    s.onended = () => { s.disconnect(); g.disconnect(); };
  };
}

/** Count-in for recorders: `bars` bars of clicks; `downbeat` is the audio time recording should start, `done` resolves with it. @tr Kayıt için sayıp giriş: `bars` ölçü tık; `downbeat` kaydın başlaması gereken ses zamanı, `done` onunla çözülür. */
export function countIn(ctx: ClockContext | null | undefined, o: { bars?: number | undefined; bpm?: number | undefined; signature?: Signature | undefined; voice?: ClickVoice | undefined; at?: number | undefined } = {}): { downbeat: number; done: Promise<number>; cancel(): void } {
  const clock = musicClock(ctx ?? null, { bpm: o.bpm ?? 120, signature: o.signature ?? [4, 4] });
  const voice = o.voice ?? clickVoice(ctx);
  clock.onBeat((beat, bar, time) => { if (bar < 0) voice?.(beat === 0 ? 2 : 0, time); });
  let resolve!: (t: number) => void;
  const done = new Promise<number>((r) => { resolve = r; });
  const downbeat = clock.countIn(Math.max(1, o.bars ?? 1), o.at);
  clock.onStep(() => { clock.dispose(); resolve(downbeat); });
  return { downbeat, done, cancel: () => clock.dispose() };
}

/** Parts that can be turned off. @tr Kapatılabilen parçalar. */
export interface MetronomeParts {
  knob?: boolean; nudge?: boolean; tap?: boolean; readout?: boolean; marking?: boolean; signature?: boolean; grouping?: boolean;
  subdivision?: boolean; sound?: boolean; play?: boolean; pendulum?: boolean; dots?: boolean;
}
export interface MetronomeLabels {
  metronome?: string; tempo?: string; slower?: string; faster?: string; tap?: string; signature?: string; grouping?: string;
  subdivision?: string; sound?: string; play?: string; stop?: string; bpm?: string;
  /** Spoken beat: "Beat 2 of 4". @tr Okunan vuruş: "Vuruş 2 / 4". */
  beat?: (beat: number, beats: number) => string;
}

export interface MetronomeProps {
  /** Tempo in beats per minute (bind:bpm). @tr Dakikadaki vuruş cinsinden tempo (bind:bpm). */
  bpm?: number | undefined;
  /** Writes the tempo back (bind:bpm). @tr Tempoyu geri yazar (bind:bpm). */
  setBpm?: ((v: number) => void) | undefined;
  /** Called with the tempo when it changes (knob, tap, trainer). @tr Tempo değişince onunla çağrılır (düğme, vuruş, antrenör). */
  onChange?: ((bpm: number) => void) | undefined;
  /** Lowest tempo (default 20). @tr En düşük tempo (varsayılan 20). */
  min?: number | undefined;
  /** Highest tempo (default 300). @tr En yüksek tempo (varsayılan 300). */
  max?: number | undefined;
  /** Time signature "4/4", "7/8"… (default "4/4"). @tr Ölçü "4/4", "7/8"… (varsayılan "4/4"). */
  signature?: MaybeFn<string | undefined>;
  /** Beat groups, e.g. [2, 2, 2, 3] (default: the signature's first). @tr Vuruş grupları, ör. [2, 2, 2, 3] (varsayılan: ölçünün ilki). */
  grouping?: MaybeFn<readonly number[] | undefined>;
  /** Own accent of each beat (2 strong, 1 medium, 0 none). @tr Her vuruşun kendi vurgusu (2 güçlü, 1 orta, 0 yok). */
  accents?: MaybeFn<readonly (0 | 1 | 2)[] | undefined>;
  /** Clicks per beat: 1, 2, 3 (triplets) or 4 (default 1). @tr Vuruş başına tık: 1, 2, 3 (üçleme) ya da 4 (varsayılan 1). */
  subdivision?: MaybeFn<1 | 2 | 3 | 4 | undefined>;
  /** Sound on at start (default true); false: a silent, visual metronome. @tr Başta ses açık (varsayılan true); false: sessiz, görsel metronom. */
  sound?: boolean | undefined;
  /** The built-in click: "wood" (default), "beep" or "click" (march/afx's metronome sounds). @tr Hazır tık: "wood" (varsayılan), "beep" ya da "click". */
  clickSound?: ClickSound | undefined;
  /** Own click sound `(level, time)` instead of the built-in one. @tr Hazır tık yerine kendi tık sesiniz `(level, time)`. */
  voice?: ClickVoice | undefined;
  /** Audio context (default: march/audio's shared one; none: silent). @tr Ses bağlamı (varsayılan: march/audio'nun ortak bağlamı; yoksa sessiz). */
  context?: ClockContext | null | undefined;
  /** The look: "both" (default), "pendulum" or "dots". Reduced motion shows dots only. @tr Görünüm: "both" (varsayılan), "pendulum" ya da "dots". Azaltılmış harekette yalnız noktalar. */
  visual?: "both" | "pendulum" | "dots" | undefined;
  /** Bars of count-in before bar 1 (default 0). @tr 1. ölçüden önce sayıp giriş ölçüsü (varsayılan 0). */
  countIn?: number | undefined;
  /** Speed trainer: raise the tempo by `step` every `every` bars, up to `max`. @tr Hız antrenörü: her `every` ölçüde tempoyu `step` artır, `max`a dek. */
  trainer?: { every: number; step: number; max?: number | undefined } | undefined;
  /** Each beat: beat, bar (negative while counting in), audio time. @tr Her vuruş: vuruş, ölçü (sayıp girişte eksi), ses zamanı. */
  onBeat?: ((beat: number, bar: number, time: number) => void) | undefined;
  /** Started (true) or stopped (false). @tr Başladı (true) ya da durdu (false). */
  onPlay?: ((playing: boolean) => void) | undefined;
  /** Parts on or off. @tr Parçalar açık ya da kapalı. */
  parts?: MetronomeParts | undefined;
  /** Own texts. @tr Kendi metinleriniz. */
  labels?: MetronomeLabels | undefined;
  /** Motion: false / "none" (or reduced motion): no pendulum swing, no pop; dots only. @tr Hareket: false / "none" (ya da azaltılmış hareket): sarkaç salınmaz, sıçrama yok; yalnız noktalar. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** The beat pop of a dot: your own `(el, level) => …`, or false. @tr Bir noktanın vuruş sıçraması: kendi `(el, level) => …` işleviniz ya da false. */
  pop?: false | ((el: HTMLElement, level: 0 | 1 | 2) => unknown) | undefined;
  /** Extra class on the root. @tr Köke eklenen sınıf. */
  class?: ClassProp;
}

const POP: Keyframe[] = [{ transform: "scale(1)" }, { transform: "scale(1.45)", offset: 0.25 }, { transform: "scale(1)" }];
const SUBS = [1, 2, 3, 4] as const;
const SUB_LABEL: Record<number, string> = { 1: "♩", 2: "♪♪", 3: "³", 4: "♬♬" };
const SWING = 28;

/** `<Metronome bind:bpm={$bpm} signature="9/8" />` */
export function Metronome(props: MetronomeProps): Element {
  const lo = (): number => props.min ?? 20, hi = (): number => props.max ?? 300;
  const [bpm, setBpmRaw] = model<number>(props, 120, "bpm");
  const setBpm = (v: number): void => setBpmRaw(Math.round(clamp(v, lo(), hi())));
  const part = (k: keyof MetronomeParts): boolean => props.parts?.[k] ?? true;
  const L = (k: Exclude<keyof MetronomeLabels, "beat">, def: () => string): string => props.labels?.[k] ?? def();

  // STATE signature, grouping, subdivision, sound: start from the props, follow them when they change, pickable
  const sig = signal("4/4"), group = signal(0), sub = signal<number>(1), sound = signal(props.sound ?? true);
  effect(() => { const s = val(props.signature); if (s) sig.set(s); });
  effect(() => { const s = val(props.subdivision); if (s) sub.set(s); });
  const meter = computed(() => parseSignature(sig()));
  const groupings = computed(() => METER_GROUPINGS[sig()] ?? [[meter()[0]]]);
  const grouping = computed(() => val(props.grouping) ?? groupings()[group()] ?? groupings()[0]!);
  const accents = computed(() => { const own = val(props.accents); return own && own.length ? Array.from({ length: meter()[0] }, (_, i) => own[i] ?? 0) : beatAccents(meter()[0], grouping()); });

  // the clock: scheduled ahead on the audio context (silent wall clock without one)
  let real: ClockContext | null | undefined;
  const ctxOf = (): ClockContext | null => (real !== undefined ? real : (real = props.context !== undefined ? props.context : audioContext()));
  const proxy: ClockContext = { get currentTime() { return ctxOf()?.currentTime ?? (globalThis.performance?.now?.() ?? Date.now()) / 1000; } };
  const clock = musicClock(proxy, { bpm: untrack(bpm), signature: untrack(meter), steps: untrack(sub) });
  effect(() => clock.set({ bpm: bpm(), signature: meter(), steps: sub() }));
  onCleanup(() => clock.dispose());
  const playing = clock.playing;
  let voice: ClickVoice | null = null;
  const beats: { time: number; n: number }[] = [];
  let count = 0;
  clock.onBeat((beat, bar, time) => {
    const level = untrack(accents)[beat] ?? 0;
    if (untrack(sound)) voice?.(level, time);
    beats.push({ time, n: count++ });
    if (beats.length > 8) beats.shift();
    props.onBeat?.(beat, bar, time);
    // speed trainer: every N bars a little faster
    const tr = props.trainer;
    if (tr && beat === 0 && bar > 0 && bar % Math.max(1, tr.every) === 0) {
      const next = Math.min(tr.max ?? untrack(hi), untrack(bpm) + tr.step);
      if (next !== untrack(bpm)) setBpm(next);
    }
  });
  clock.onStep((_s, time, pos) => { if (pos.step > 0 && untrack(sound)) voice?.("sub", time); });
  function toggle(): void {
    if (untrack(playing)) { clock.stop(); props.onPlay?.(false); return; }
    const c = ctxOf() as (ClockContext & { state?: string; resume?: () => Promise<void> }) | null;
    if (c?.state === "suspended") void c.resume?.();
    voice = props.voice ?? clickVoice(c, 0.6, props.clickSound);
    beats.length = 0; count = 0;
    if (props.countIn) clock.countIn(props.countIn); else clock.start();
    props.onPlay?.(true);
  }
  const tap = (): void => { const v = clock.tap(); if (v) setBpm(v); };

  // the beat dots: lit on the audible beat, a pop on each one
  const pos = clock.position;
  const lit = computed(() => (playing() ? pos().beat : -1));
  const counting = computed(() => playing() && pos().counting);
  let dots: HTMLElement | null = null;
  effect(() => {
    const b = lit(); pos();
    if (b < 0 || !dots || untrack(pos).step !== 0) return;
    untrack(() => {
      if (props.pop === false || still(props.motion)) return;
      const el = dots!.children[b] as HTMLElement | undefined;
      const level = accents()[b] ?? 0;
      if (el) props.pop ? props.pop(el, level) : playFx(el, POP, { duration: 260, easing: "out" });
    });
  });

  // the pendulum: its angle is a function of the audio clock (extremes on the beats), written on the engine's frame
  const showPendulum = computed(() => part("pendulum") && props.visual !== "dots" && !still(props.motion));
  const showDots = computed(() => part("dots") && (props.visual !== "pendulum" || still(props.motion)));
  let arm: HTMLElement | null = null;
  effect(() => {
    if (!playing() || !showPendulum()) { if (arm) arm.style.transform = "rotate(0deg)"; return; }
    const stop = onFrame(() => {
      if (!arm) return;
      const now = proxy.currentTime, beat = 60 / untrack(bpm);
      let last: { time: number; n: number } | undefined;
      for (const b of beats) if (b.time <= now) last = b;
      const f = last ? last.n + Math.min(1, (now - last.time) / beat) : 0;
      arm.style.transform = `rotate(${(SWING * -Math.cos(Math.PI * f)).toFixed(2)}deg)`;
    }, { phase: "write" });
    onCleanup(stop);
  });

  const nudge = (d: number) => (e: MouseEvent): void => setBpm(untrack(bpm) + d * (e.shiftKey ? 5 : 1));
  const beatText = (): string => { const b = lit(), n = meter()[0]; return b < 0 ? "" : props.labels?.beat?.(b + 1, n) ?? t`Beat ${b + 1} of ${n}`; };

  const pendulum = h("div", { class: "m-metro-pendulum", "aria-hidden": "true" },
    h("div", { class: "m-metro-arm", ref: (el: HTMLElement) => { arm = el; } }, h("span", { class: "m-metro-bob" })),
    h("span", { class: "m-metro-pivot" }));
  const dotRow = h("div", { class: "m-metro-dots", "aria-hidden": "true", ref: (el: HTMLElement) => { dots = el; } }, () =>
    accents().map((a, i) => h("span", { class: () => cx("m-metro-dot", a === 2 && "is-down", a === 1 && "is-group", lit() === i && "is-on", lit() === i && counting() && "is-count") })));

  const root = h("div", {
    class: () => cx("m-metro", playing() && "is-playing", counting() && "is-counting", val(props.class)),
    role: "group", get "aria-label"() { return L("metronome", () => t`Metronome`); },
  },
  h("div", { class: "m-metro-stage" },
    () => (showPendulum() ? pendulum : null),
    part("readout") ? h("div", { class: "m-metro-readout" },
      h("span", { class: "m-metro-bpm" }, () => String(bpm())),
      h("span", { class: "m-metro-unit" }, () => L("bpm", () => t`BPM`)),
      part("marking") ? h("span", { class: "m-metro-marking" }, () => tempoMarking(bpm())) : null) : null,
    () => (showDots() ? dotRow : null),
    h("span", { class: "m-metro-live", role: "status", "aria-live": "off" }, beatText)),
  h("div", { class: "m-metro-tempo" },
    part("nudge") ? h(IconButton, { icon: glyph(minus), size: "sm", label: () => L("slower", () => t`Slower`), onClick: nudge(-1) }) : null,
    part("knob") ? h(Knob, { size: "lg", get min() { return lo(); }, get max() { return hi(); }, get value() { return bpm(); }, onChange: (v: number) => setBpm(v), showValue: false, class: "m-metro-knob", get "aria-label"() { return L("tempo", () => t`Tempo`); }, valueText: (v: number) => `${v} ${L("bpm", () => t`BPM`)}`, ticks: 12 }) : null,
    part("nudge") ? h(IconButton, { icon: glyph(plus), size: "sm", label: () => L("faster", () => t`Faster`), onClick: nudge(1) }) : null,
    part("tap") ? h(Button, { size: "sm", variant: "secondary", class: "m-metro-tap", onClick: tap }, () => L("tap", () => t`Tap`)) : null),
  h("div", { class: "m-metro-meter" },
    part("signature") ? h(Segmented, { size: "sm" as const, class: "m-metro-sig", options: Object.keys(METER_GROUPINGS), get value() { return sig(); }, onChange: (v: unknown) => { sig.set(String(v)); group.set(0); }, get "aria-label"() { return L("signature", () => t`Time signature`); } }) : null,
    part("grouping") ? () => (val(props.grouping) || groupings().length < 2 ? null
      : h(Segmented, { size: "sm" as const, class: "m-metro-group", options: groupings().map((g, i) => ({ value: i, label: g.join("+") })), get value() { return group(); }, onChange: (v: unknown) => group.set(Number(v)), get "aria-label"() { return L("grouping", () => t`Grouping`); } })) : null,
    part("subdivision") ? h(Segmented, { size: "sm" as const, class: "m-metro-sub", options: SUBS.map((n) => ({ value: n, label: SUB_LABEL[n]!, title: String(n) })), get value() { return sub(); }, onChange: (v: unknown) => sub.set(Number(v)), get "aria-label"() { return L("subdivision", () => t`Subdivision`); } }) : null),
  h("div", { class: "m-metro-transport" },
    part("sound") ? h(IconButton, { icon: glyph(bell), size: "md", class: "m-metro-sound", pressed: sound, label: () => L("sound", () => t`Sound`), onClick: () => sound.set(!sound.peek()) }) : null,
    part("play") ? h(IconButton, { icon: () => glyph(playing() ? pauseIcon : playIcon), variant: "solid", shape: "round", size: "lg", class: "m-metro-play", pressed: playing, label: () => (playing() ? L("stop", () => t`Stop`) : L("play", () => t`Start`)), onClick: toggle, "aria-keyshortcuts": "Space" }) : null)) as HTMLElement;
  return root;
}
