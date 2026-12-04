// AmbientMixer (march/media): a calm soundscape mixer. Tiles for rain, forest, café, waves, fire, night, white / pink /
// brown noise and binaural beats, each with its own animated drawing, an on / off switch and a volume slider; presets,
// a master volume and a sleep timer that fades everything out. All sound is synthesized (march/studio/sounds).
//
// Semantic pseudocode (docs/internal/semantic-map.md vocabulary):
//   READ prop mix (WRITE mix: bind:mix), kinds, presets, master, timer, fade, icons, animations, labels, motion
//   STATE playing, timer minutes, sleep timer, announcement
//   DERIVE layer state per kind, active preset (the mix equals a preset), anything on
//   COMPOSE Button (tile switch, aria-pressed), Slider (tile volume, master), ChoicePicker (presets, timer),
//           ProgressRing (timer countdown), IconButton (play / pause all)
//   REACT layers follow the mix while playing (start / stop with a fade, level glides)
//   REACT master gain follows master × AudioManager volume, muted silences
//   REACT icon motion while a tile sounds (ANIMATE: play(), endless; RESPECT reduced-motion / motion off: still())
//   TIMER delay (sleepTimer: later), fade on the audio clock
//   ROLE group (each tile), status (live region)    ARIA pressed, label, valuetext
//   TRANSLATE text (every label)    FORMAT duration (remaining time)    EMIT timerStart, timerEnd, timerCancel, play, stop
//   CLEANUP stop every layer, cancel the timer
import "./ambient-mixer.css";
import { clamp } from "../../../core/util.ts";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { formatDuration } from "../../../ui/format.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { audioContext } from "../../../audio/index.ts";
import { audio } from "../../../managers/audio/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { ambient, noise, binaural, sleepTimer, AMBIENTS, type AmbientKind, type NoiseColor, type BinauralPreset, type SleepTimer } from "../../../studio/sounds.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A tile of the mixer. @tr Karıştırıcının bir kutucuğu. */
export type MixerKind = AmbientKind | NoiseColor | "binaural";
/** Every tile, in order. @tr Her kutucuk, sırasıyla. */
export const MIXER_KINDS: readonly MixerKind[] = [...AMBIENTS, "white", "pink", "brown", "binaural"];
/** One layer of a mix. @tr Bir karışımın bir katmanı. */
export interface MixLayer { on: boolean; volume: number }
/** A mix (JSON): the master volume and each layer. @tr Bir karışım (JSON): ana ses ve her katman. */
export interface AmbientMix { master: number; layers: Partial<Record<MixerKind, MixLayer>> }
/** A named mix. @tr Adlı bir karışım. */
export interface MixPreset { label?: string | undefined; mix: AmbientMix }
/** Starts the motion of a tile's drawing; returns its stop. @tr Bir kutucuk çiziminin hareketini başlatır; durdurmayı döndürür. */
export type IconAnimation = (icon: Element) => () => void;

const L = (on: boolean, volume: number): MixLayer => ({ on, volume });
/** The built-in presets. @tr Yerleşik hazır karışımlar. */
export const MIX_PRESETS: Record<string, MixPreset> = {
  focus: { mix: { master: 0.8, layers: { rain: L(true, 0.35), pink: L(true, 0.3), binaural: L(true, 0.3) } } },
  sleep: { mix: { master: 0.6, layers: { waves: L(true, 0.5), brown: L(true, 0.35), night: L(true, 0.25) } } },
  "rainy-cafe": { mix: { master: 0.8, layers: { rain: L(true, 0.55), cafe: L(true, 0.45) } } },
  nature: { mix: { master: 0.8, layers: { forest: L(true, 0.6), waves: L(true, 0.3), fire: L(true, 0.25) } } },
};
const EMPTY: AmbientMix = { master: 0.8, layers: {} };

export interface AmbientMixerLabels {
  title?: string | undefined; master?: string | undefined; presets?: string | undefined; timer?: string | undefined;
  off?: string | undefined; minutes?: ((m: number) => string) | undefined; play?: string | undefined; pause?: string | undefined;
  volumeOf?: ((name: string) => string) | undefined; remaining?: ((time: string) => string) | undefined; ended?: string | undefined;
  on?: ((name: string) => string) | undefined; offOf?: ((name: string) => string) | undefined;
  kinds?: Partial<Record<MixerKind, string>> | undefined; presetNames?: Record<string, string> | undefined;
}

export interface AmbientMixerProps {
  /** The mix (JSON; `bind:mix` keeps it in a signal). @tr Karışım (JSON; `bind:mix` bir sinyalde tutar). */
  mix?: AmbientMix | undefined;
  /** Writes the mix back (set by `bind:mix`). @tr Karışımı geri yazar (`bind:mix` bunu verir). */
  setMix?: ((mix: AmbientMix) => void) | undefined;
  /** Called with the new mix on every change. @tr Her değişiklikte yeni karışımla çağrılır. */
  onChange?: Handler<[mix: AmbientMix]> | undefined;
  /** The tiles and their order (default all ten). @tr Kutucuklar ve sıraları (varsayılan onu da). */
  kinds?: readonly MixerKind[] | undefined;
  /** Named mixes (default Focus, Sleep, Rainy café, Nature); false: no presets row. @tr Adlı karışımlar; false: hazır karışım satırı yok. */
  presets?: Record<string, MixPreset> | false | undefined;
  /** The master volume slider (default true). @tr Ana ses kaydırıcısı (varsayılan true). */
  master?: boolean | undefined;
  /** Sleep timer choices in minutes (default 15, 30, 60, 90); false: no timer. @tr Uyku zamanlayıcısı seçenekleri, dakika; false: zamanlayıcı yok. */
  timer?: readonly number[] | false | undefined;
  /** Seconds the sleep timer fades out at the end (default 60). @tr Uyku zamanlayıcısının sonda kısma süresi, saniye (varsayılan 60). */
  fade?: number | undefined;
  /** The binaural tile: base frequency and beat preset (default 200 Hz, alpha). @tr Binaural kutucuğu: temel frekans ve vuru (varsayılan 200 Hz, alfa). */
  binaural?: { base?: number | undefined; preset?: BinauralPreset | undefined } | undefined;
  /** Own drawings per tile (false: none at all). @tr Kutucuk başına kendi çizimlerin (false: hiç çizim yok). */
  icons?: Partial<Record<MixerKind, Node | false>> | false | undefined;
  /** Own motions of the drawings (false: that one stays still). @tr Çizimlerin kendi hareketleri (false: o durgun kalır). */
  animations?: Partial<Record<MixerKind, IconAnimation | false>> | undefined;
  /** Motion of the drawings: on (default) or false / "none". Reduced motion keeps them still. @tr Çizimlerin hareketi: açık (varsayılan) ya da false / "none". */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Follow the AudioManager's volume and mute (default true). @tr AudioManager'ın ses düzeyine ve sessizine uy (varsayılan true). */
  manager?: boolean | undefined;
  /** Where the audio context comes from (default the shared march/audio one). @tr Ses bağlamının kaynağı (varsayılan ortak march/audio bağlamı). */
  context?: (() => BaseAudioContext | null) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: AmbientMixerLabels | undefined;
  /** A sleep timer started (minutes). @tr Bir uyku zamanlayıcısı başladı (dakika). */
  onTimerStart?: Handler<[minutes: number]> | undefined;
  /** The sleep timer ran out (the sound faded and stopped). @tr Uyku zamanlayıcısı doldu (ses kısıldı ve durdu). */
  onTimerEnd?: Handler<[]> | undefined;
  /** The sleep timer was turned off before it ended. @tr Uyku zamanlayıcısı bitmeden kapatıldı. */
  onTimerCancel?: Handler<[]> | undefined;
  /** Playback started. @tr Çalma başladı. */
  onPlay?: Handler<[]> | undefined;
  /** Playback stopped. @tr Çalma durdu. */
  onStop?: Handler<[]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const kindName = (k: MixerKind): string => ({
  rain: t`Rain`, forest: t`Forest`, cafe: t`Café`, waves: t`Waves`, fire: t`Fire`, night: t`Night`,
  white: t`White noise`, pink: t`Pink noise`, brown: t`Brown noise`, binaural: t`Focus beats`,
} as Record<MixerKind, string>)[k];
const presetName = (id: string): string => ({ focus: t`Focus`, sleep: t`Sleep`, "rainy-cafe": t`Rainy café`, nature: t`Nature` } as Record<string, string>)[id] ?? id;

// ------------------------------------------------------------------ drawings (48 × 48, parts marked for motion)
const svg = (...kids: unknown[]): Element => h("svg", { class: "m-ambient-icon", viewBox: "0 0 48 48", "aria-hidden": "true", focusable: "false" }, ...kids) as Element;
const p = (d: string, cls?: string): Element => h("path", { d, class: cls }) as Element;
const dot = (cx_: number, cy: number, r: number, cls?: string): Element => h("circle", { cx: cx_, cy, r, class: cls }) as Element;
const bars = (hs: number[]): Element => svg(...hs.map((v, i) => h("rect", { x: 7 + i * 5, y: 24 - v / 2, width: 3, height: v, rx: 1.5, class: "m-ambient-part m-ambient-bar" })));
const DRAW: Record<MixerKind, () => Element> = {
  rain: () => svg(p("M14 27a8 8 0 0 1 .8-16A11 11 0 0 1 35 13a7 7 0 0 1 0 14z", "m-ambient-fill"),
    ...[16, 24, 32].map((x) => p(`M${x} 32v5`, "m-ambient-part m-ambient-drop"))),
  forest: () => svg(h("g", { class: "m-ambient-part m-ambient-sway" }, p("M24 5 35 21H13z", "m-ambient-fill"), p("M24 13l14 19H10z", "m-ambient-fill")),
    p("M24 32v9"), p("M36 10c3 0 4 2 4 4-3 0-4-2-4-4z", "m-ambient-part m-ambient-leaf")),
  cafe: () => svg(p("M11 23h24v7a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10z", "m-ambient-fill"), p("M35 26h2a4 4 0 0 1 0 8h-3"),
    p("M19 18c-2-3 2-5 0-9", "m-ambient-part m-ambient-steam"), p("M27 18c-2-3 2-5 0-9", "m-ambient-part m-ambient-steam")),
  waves: () => svg(p("M-12 20q6-6 12 0t12 0 12 0 12 0 12 0 12 0", "m-ambient-part m-ambient-wave"), p("M-12 29q6-6 12 0t12 0 12 0 12 0 12 0 12 0", "m-ambient-part m-ambient-wave"),
    p("M-12 38q6-6 12 0t12 0 12 0 12 0 12 0 12 0", "m-ambient-part m-ambient-wave")),
  fire: () => svg(p("M24 5c3 8 12 12 12 23a12 12 0 0 1-24 0c0-6 4-9 5-14 2 3 3 5 3 8 3-5 4-10 4-17z", "m-ambient-part m-ambient-flame m-ambient-fill"),
    p("M24 26c2 4 6 6 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z", "m-ambient-part m-ambient-ember")),
  night: () => svg(p("M30 8a15 15 0 1 0 11 24A13 13 0 0 1 30 8z", "m-ambient-fill"), dot(12, 12, 1.6, "m-ambient-part m-ambient-star"), dot(19, 6, 1.1, "m-ambient-part m-ambient-star"), dot(8, 22, 1.2, "m-ambient-part m-ambient-star")),
  white: () => bars([18, 26, 14, 30, 20, 24, 16, 28]),
  pink: () => bars([30, 26, 22, 20, 17, 15, 13, 11]),
  brown: () => bars([34, 26, 18, 13, 10, 8, 7, 6]),
  binaural: () => svg(p("M9 31v-5a15 15 0 0 1 30 0v5"), h("rect", { x: 6, y: 28, width: 7, height: 12, rx: 3, class: "m-ambient-fill" }), h("rect", { x: 35, y: 28, width: 7, height: 12, rx: 3, class: "m-ambient-fill" }),
    dot(9.5, 34, 7, "m-ambient-part m-ambient-pulse"), dot(38.5, 34, 7, "m-ambient-part m-ambient-pulse")),
};
type Loop = [selector: string, frames: Keyframe[], o: { duration: number; stagger?: number; direction?: PlaybackDirection; easing?: string }];
const LOOPS: Record<MixerKind, Loop[]> = {
  rain: [[".m-ambient-drop", [{ transform: "translateY(-3px)", opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: "translateY(6px)", opacity: 0 }], { duration: 900, stagger: 300, easing: "in" }]],
  forest: [[".m-ambient-sway", [{ transform: "rotate(-3deg)" }, { transform: "rotate(3deg)" }], { duration: 2400, direction: "alternate", easing: "in-out" }],
    [".m-ambient-leaf", [{ transform: "translate(0,0) rotate(0deg)", opacity: 1 }, { transform: "translate(-10px,26px) rotate(120deg)", opacity: 0 }], { duration: 3600, easing: "in-out" }]],
  cafe: [[".m-ambient-steam", [{ transform: "translateY(2px)", opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { transform: "translateY(-5px)", opacity: 0 }], { duration: 2200, stagger: 700, easing: "out" }]],
  waves: [[".m-ambient-wave", [{ transform: "translateX(0)" }, { transform: "translateX(12px)" }], { duration: 2600, stagger: -700, easing: "linear" }]],
  fire: [[".m-ambient-flame", [{ transform: "scale(1,1)" }, { transform: "scale(0.96,1.06)" }], { duration: 420, direction: "alternate", easing: "in-out" }],
    [".m-ambient-ember", [{ opacity: 0.55 }, { opacity: 1 }], { duration: 260, direction: "alternate", easing: "in-out" }]],
  night: [[".m-ambient-star", [{ opacity: 1 }, { opacity: 0.2 }], { duration: 1400, stagger: 450, direction: "alternate", easing: "in-out" }]],
  white: [[".m-ambient-bar", [{ transform: "scaleY(0.45)" }, { transform: "scaleY(1)" }], { duration: 260, stagger: 37, direction: "alternate", easing: "in-out" }]],
  pink: [[".m-ambient-bar", [{ transform: "scaleY(0.5)" }, { transform: "scaleY(1)" }], { duration: 520, stagger: 61, direction: "alternate", easing: "in-out" }]],
  brown: [[".m-ambient-bar", [{ transform: "scaleY(0.6)" }, { transform: "scaleY(1)" }], { duration: 900, stagger: 97, direction: "alternate", easing: "in-out" }]],
  binaural: [[".m-ambient-pulse", [{ transform: "scale(0.5)", opacity: 0.7 }, { transform: "scale(1.5)", opacity: 0 }], { duration: 1600, stagger: 800, easing: "out" }]],
};
/** The built-in motion of a tile's drawing (endless loops on the engine via play()). @tr Bir kutucuk çiziminin yerleşik hareketi. */
export function ambientAnimation(kind: MixerKind): IconAnimation {
  return (icon) => {
    const runs: Played[] = [];
    for (const [sel, frames, o] of LOOPS[kind] ?? []) {
      icon.querySelectorAll(sel).forEach((el, i) => runs.push(play(el, frames, {
        duration: o.duration, iterations: Infinity, direction: o.direction ?? "normal", easing: o.easing ?? "in-out",
        delay: o.stagger ? (o.stagger > 0 ? i * o.stagger : i * o.stagger + Math.abs(o.stagger) * 4) : 0,
      })));
    }
    return () => { for (const r of runs.splice(0)) r.cancel(); };
  };
}

// ------------------------------------------------------------------ the mixer
interface Voice { start(): void; stop(): void; level(v: number): void }

/** `<AmbientMixer bind:mix={$mix} onTimerEnd={() => …} />` */
export function AmbientMixer(props: AmbientMixerProps): Element {
  const lb = (): AmbientMixerLabels => props.labels ?? {};
  const kinds = props.kinds ?? MIXER_KINDS;
  const presets = props.presets === false ? null : props.presets ?? MIX_PRESETS;
  const minutes = props.timer === false ? null : props.timer ?? [15, 30, 60, 90];
  const [getMix, setMixRaw] = model<AmbientMix>(props, EMPTY, "mix");
  const name = (k: MixerKind): string => lb().kinds?.[k] ?? kindName(k);
  const layer = (k: MixerKind): MixLayer => getMix().layers[k] ?? { on: false, volume: 0.5 };
  const anyOn = computed(() => kinds.some((k) => layer(k).on));
  const playing = signal(false), say = signal("");
  const setLayer = (k: MixerKind, patch: Partial<MixLayer>): void => {
    const m = untrack(getMix);
    setMixRaw({ ...m, layers: { ...m.layers, [k]: { ...layer(k), ...patch } } });
  };

  // ---- sound: master → timer gain → speakers; one voice per kind, made on first use (after a click)
  let ctx: BaseAudioContext | null = null, masterGain: GainNode | null = null, timerGain: GainNode | null = null;
  const voices = new Map<MixerKind, Voice>();
  const ensure = (): boolean => {
    if (ctx) return true;
    ctx = (props.context ?? audioContext)();
    if (!ctx) return false;
    masterGain = ctx.createGain(); timerGain = ctx.createGain();
    masterGain.connect(timerGain).connect(ctx.destination);
    return true;
  };
  const voice = (k: MixerKind): Voice => {
    let v = voices.get(k);
    if (v) return v;
    const c = ctx!, dest = masterGain!;
    if (k === "binaural") {
      const b = binaural(c, { base: props.binaural?.base, preset: props.binaural?.preset ?? "alpha", volume: 0.2, destination: dest });
      v = { start: () => b.start(1.2), stop: () => b.stop(1.2), level: (x) => b.set({ volume: x * 0.4 }) };
    } else if (k === "white" || k === "pink" || k === "brown") {
      const n = noise(c, k, { gain: 0.3, destination: dest });
      v = { start: () => n.start(1.2), stop: () => n.stop(1.2), level: (x) => n.set(x * 0.6) };
    } else {
      const a = ambient(c, k, { intensity: 0.5, destination: dest });
      v = { start: () => a.start(1.5), stop: () => a.stop(1.5), level: (x) => a.set(x) };
    }
    voices.set(k, v);
    return v;
  };
  const sounding = new Set<MixerKind>();
  effect(() => {
    const on = playing();
    for (const k of kinds) {
      const st = layer(k), want = on && st.on;
      untrack(() => {
        if (want && ensure()) {
          const v = voice(k);
          v.level(st.volume);
          if (!sounding.has(k)) { sounding.add(k); v.start(); }
        } else if (!want && sounding.has(k)) { sounding.delete(k); voices.get(k)?.stop(); }
      });
    }
  });
  // master × the AudioManager's volume (muted: silent)
  effect(() => {
    const m = getMix().master;
    let level = clamp(m, 0, 1);
    if (props.manager !== false) { const a = audio(); level = a.muted() ? 0 : level * a.volume(); }
    if (!playing() || !masterGain || !ctx) return;
    const g = masterGain.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(level, now + 0.15);
  });
  const start = (): void => {
    if (untrack(playing)) return;
    if (!ensure()) { say.set(t`Audio is not available here`); return; }
    if ((ctx as AudioContext).state === "suspended") void (ctx as AudioContext).resume?.();
    playing.set(true); props.onPlay?.();
  };
  const stop = (): void => { if (!untrack(playing)) return; playing.set(false); props.onStop?.(); };

  // ---- sleep timer
  const timerMin = signal(0), timer = signal<SleepTimer | null>(null);
  const endTimer = (cancelled: boolean): void => {
    const tm = untrack(timer);
    if (!tm) return;
    timer.set(null); timerMin.set(0);
    if (cancelled) { tm.cancel(); props.onTimerCancel?.(); return; }
    stop();
    if (timerGain && ctx) timerGain.gain.setValueAtTime(1, ctx.currentTime + 1.6);
    say.set(lb().ended ?? t`Sleep timer ended`);
    props.onTimerEnd?.();
  };
  const pickTimer = (m: number): void => {
    if (untrack(timer)) endTimer(true);
    timerMin.set(m);
    if (!m) return;
    if (untrack(anyOn)) start();
    ensure();
    timer.set(sleepTimer(m, { gain: timerGain ?? undefined, fade: Math.min(props.fade ?? 60, m * 60), onEnd: () => endTimer(false) }));
    props.onTimerStart?.(m);
  };
  onCleanup(() => { untrack(timer)?.cancel(); for (const k of sounding) voices.get(k)?.stop(); sounding.clear(); });

  // ---- tiles
  const tile = (k: MixerKind): Element => {
    const icon = props.icons === false ? null : props.icons?.[k] === false ? null : (props.icons?.[k] as Node | undefined) ?? DRAW[k]();
    const anim = props.animations?.[k] === false ? null : props.animations?.[k] ?? ambientAnimation(k);
    if (icon instanceof Element && anim) {
      effect(() => {
        if (!(layer(k).on && playing()) || still(props.motion)) return;
        const stopAnim = untrack(() => anim(icon));
        onCleanup(stopAnim);
      });
    }
    const toggle = (): void => {
      const on = !untrack(() => layer(k).on);
      setLayer(k, { on });
      say.set(on ? lb().on?.(name(k)) ?? t`${name(k)} on` : lb().offOf?.(name(k)) ?? t`${name(k)} off`);
      if (on) start(); else if (!kinds.some((x) => x !== k && untrack(() => layer(x).on))) stop();
    };
    return h("div", { class: () => cx("m-ambient-tile", layer(k).on && "is-on", layer(k).on && playing() && "is-sounding"), "data-kind": k, role: "group", "aria-label": () => name(k) },
      h(Button, { class: "m-ambient-switch", variant: "ghost", pressed: () => layer(k).on, onClick: toggle },
        icon ? h("span", { class: "m-ambient-art", "aria-hidden": "true" }, icon) : null,
        h("span", { class: "m-ambient-name" }, () => name(k))),
      h(Slider, {
        class: "m-ambient-level", min: 0, max: 100, showValue: false,
        get value() { return Math.round(layer(k).volume * 100); },
        onChange: (v: number) => setLayer(k, { volume: v / 100 }),
        get "aria-label"() { return lb().volumeOf?.(name(k)) ?? t`Volume of ${name(k)}`; },
        valueText: (v: number) => `${v} %`,
      }));
  };

  // ---- presets, master, timer
  const presetId = computed(() => {
    if (!presets) return null;
    const m = getMix();
    for (const [id, pr] of Object.entries(presets)) {
      if (kinds.every((k) => { const a = pr.mix.layers[k], b = m.layers[k]; return !!a?.on === !!b?.on && (!a?.on || Math.abs(a.volume - (b?.volume ?? 0)) < 0.005); })) return id;
    }
    return null;
  });
  const applyPreset = (id: string | null): void => {
    const pr = id && presets?.[id];
    if (!pr) return;
    setMixRaw({ master: pr.mix.master ?? untrack(getMix).master, layers: { ...pr.mix.layers } });
    start();
  };
  const remainingText = (): string => { const tm = timer(); return tm ? formatDuration(tm.remaining() * 1000) : ""; };
  const head = h("div", { class: "m-ambient-head" },
    h(IconButton, {
      class: "m-ambient-play", variant: "solid", shape: "round", pressed: () => playing(),
      icon: () => (playing() ? pauseIcon : playIcon),
      label: () => (playing() ? lb().pause ?? t`Pause` : lb().play ?? t`Play`),
      disabled: () => !anyOn(),
      onClick: () => (untrack(playing) ? stop() : start()),
    }),
    h("span", { class: "m-ambient-title" }, () => lb().title ?? t`Soundscapes`),
    props.master === false ? null : h("label", { class: "m-ambient-master" },
      h("span", { class: "m-ambient-caption" }, () => lb().master ?? t`Master`),
      h(Slider, {
        min: 0, max: 100, showValue: false, get "aria-label"() { return lb().master ?? t`Master volume`; }, valueText: (v: number) => `${v} %`,
        get value() { return Math.round(getMix().master * 100); },
        onChange: (v: number) => setMixRaw({ ...untrack(getMix), master: v / 100 }),
      })));
  const presetRow = presets ? h("div", { class: "m-ambient-presets", role: "group", "aria-label": () => lb().presets ?? t`Presets` },
    h(ChoicePicker, {
      kind: "chips" as const, get "aria-label"() { return lb().presets ?? t`Presets`; },
      get options() { return Object.entries(presets!).map(([id, pr]) => ({ value: id, label: lb().presetNames?.[id] ?? pr.label ?? presetName(id) })); },
      get value() { return presetId(); },
      onChange: (v: unknown) => applyPreset(v as string | null),
    })) : null;
  const timerRow = minutes ? h("div", { class: () => cx("m-ambient-timer", timer() && "is-running"), role: "group", "aria-label": () => lb().timer ?? t`Sleep timer` },
    h("span", { class: "m-ambient-caption" }, () => lb().timer ?? t`Sleep timer`),
    h(ChoicePicker, {
      kind: "segmented" as const, get "aria-label"() { return lb().timer ?? t`Sleep timer`; },
      get options() { return [{ value: 0, label: lb().off ?? t`Off` }, ...minutes.map((m) => ({ value: m, label: lb().minutes?.(m) ?? t`${m} min` }))]; },
      get value() { return timerMin(); },
      onChange: (v: unknown) => pickTimer(Number(v) || 0),
    }),
    () => (timer() ? h("span", { class: "m-ambient-countdown" },
      h(ProgressRing, { size: 40, thickness: 4, color: "brand-purple", value: () => (timer() ? 100 - timer()!.progress() * 100 : 0), format: () => remainingText(), label: () => lb().timer ?? t`Sleep timer` }),
      h("span", { class: "m-sr-only" }, () => (lb().remaining ?? ((s: string) => t`${s} left`))(remainingText()))) : null)) : null;

  return h("section", { class: () => cx("m-ambient", playing() && "is-playing", val(props.class)), "aria-label": () => lb().title ?? t`Soundscapes` },
    head, presetRow,
    h("div", { class: "m-ambient-tiles" }, kinds.map(tile)),
    timerRow,
    h("span", { class: "m-sr-only", role: "status", "aria-live": "polite" }, () => say())) as Element;
}
