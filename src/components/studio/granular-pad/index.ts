// GranularPad (march/media): play a sound as a cloud of tiny grains. An XY pad over the sound's waveform picks where
// grains are read (across) and how many there are (up); freeze holds the read head; knobs set grain size, pitch,
// stereo spread and scatter; a particle view shows every grain as it sounds. Default source: a warm pad tone rendered
// on the spot (march/studio/sounds), so it works without any file.
//
// Semantic pseudocode (docs/internal/semantic-map.md vocabulary):
//   READ prop params (WRITE params: bind:params), buffer, particles, labels, motion
//   STATE playing, particles (grains in flight)
//   DERIVE peaks of the buffer, density ↔ pad height, spoken pad value
//   COMPOSE Waveform (the sound under the pad), Knob (size, pitch, spread, scatter), Toggle (freeze), IconButton (play)
//   DRAG pad (track: x = position, y = density; MIRROR rtl)
//   ON key Arrows (position / density), Home|End, Shift (×10)
//   ROLE slider (pad, aria-roledescription "XY pad")   ARIA valuetext, label, pressed
//   TIMER frame (granular lookahead: onFrame essential, in sounds.ts); particles on onFrame render phase
//   RESPECT reduced-motion / motion off: still() → no particle view
//   OBSERVE size (canvas pixels)    TRANSLATE text    EMIT play, stop, change    CLEANUP stop the engine and the view
import "./granular-pad.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, isRtl, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { model } from "../../../forms/util.ts";
import { track, arrowStep } from "../../../behaviors/drag/index.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { still } from "../../../motion/engine/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { audioContext } from "../../../audio/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Waveform } from "../../media/waveform/index.ts";
import { play as playIcon } from "../../../icons/glyphs/play.ts";
import { pause as pauseIcon } from "../../../icons/glyphs/pause.ts";
import { granular, padTone, renderPadTone, GRANULAR_DEFAULTS, type Granular, type GranularParams, type Grain } from "../../../studio/sounds.ts";
import tr from "./tr.ts";

messages("tr", tr);

const DMIN = 1, DMAX = 80;
/** Pad height 0 (bottom) – 1 (top) → grains per second (exponential, 1–80). @tr Ped yüksekliği 0–1 → saniyedeki tane (üstel, 1–80). */
export const densityAt = (y: number): number => Math.round(DMIN * (DMAX / DMIN) ** clamp(y, 0, 1));
/** Grains per second → pad height 0 (bottom) – 1 (top): the inverse of densityAt. @tr Saniyedeki tane → ped yüksekliği 0–1: densityAt'ın tersi. */
export const heightOf = (density: number): number => Math.log(clamp(density, DMIN, DMAX) / DMIN) / Math.log(DMAX / DMIN);

export interface GranularPadLabels {
  title?: string | undefined; pad?: string | undefined; padRole?: string | undefined; play?: string | undefined; stop?: string | undefined; freeze?: string | undefined;
  grainSize?: string | undefined; pitch?: string | undefined; spread?: string | undefined; cloud?: string | undefined;
  valueText?: ((position: number, density: number) => string) | undefined;
}
export interface GranularPadProps {
  /** The parameters (`bind:params` keeps them). @tr Parametreler (`bind:params` tutar). */
  params?: Partial<GranularParams> | undefined;
  /** Writes the parameters back (set by `bind:params`). @tr Parametreleri geri yazar (`bind:params` bunu verir). */
  setParams?: ((p: GranularParams) => void) | undefined;
  /** Called with the parameters on every change. @tr Her değişiklikte parametrelerle çağrılır. */
  onChange?: Handler<[p: GranularParams]> | undefined;
  /** The source sound (default a synthesized pad tone). @tr Kaynak ses (varsayılan sentezlenmiş bir pad tonu). */
  buffer?: AudioBuffer | undefined;
  /** The particle view of the grains (default true). @tr Tanelerin parçacık görünümü (varsayılan true). */
  particles?: boolean | undefined;
  /** The knobs (default true). @tr Düğmeler (varsayılan true). */
  knobs?: boolean | undefined;
  /** The freeze switch (default true). @tr Dondurma anahtarı (varsayılan true). */
  freeze?: boolean | undefined;
  /** Motion: the particle view and the knob glide. false / "none" (and reduced motion): still. @tr Hareket: parçacık görünümü ve düğme kayması. false / "none": durgun. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Where the audio context comes from (default the shared march/audio one). @tr Ses bağlamının kaynağı. */
  context?: (() => BaseAudioContext | null) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: GranularPadLabels | undefined;
  /** Grains started sounding. @tr Taneler çalmaya başladı. */
  onPlay?: Handler<[]> | undefined;
  /** Grains stopped. @tr Taneler durdu. */
  onStop?: Handler<[]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

interface Particle { at: number; x: number; y: number; size: number }

/** `<GranularPad bind:params={$grains} />` */
export function GranularPad(props: GranularPadProps): Element {
  const lb = (): GranularPadLabels => props.labels ?? {};
  const [raw, setRaw] = model<Partial<GranularParams>>(props, GRANULAR_DEFAULTS, "params");
  const params = computed<GranularParams>(() => ({ ...GRANULAR_DEFAULTS, ...raw() }));
  const set = (patch: Partial<GranularParams>): void => setRaw({ ...untrack(params), ...patch });
  const playing = signal(false);
  const peaks = computed(() => {
    const d = props.buffer ? props.buffer.getChannelData(0) : renderPadTone(4000, 4);
    return Array.from({ length: 96 }, (_, i) => { let m = 0; for (let k = Math.floor((i * d.length) / 96), e = Math.floor(((i + 1) * d.length) / 96); k < e; k += 4) m = Math.max(m, Math.abs(d[k]!)); return m; });
  });
  const valueText = (): string => {
    const p = params(), pos = Math.round(p.position * 100);
    return lb().valueText?.(p.position, p.density) ?? t`Position ${pos} %, ${p.density} grains per second`;
  };

  // ---- sound
  let ctx: BaseAudioContext | null = null, engine: Granular | null = null;
  const flying: Particle[] = [];
  const onGrain = (g: Grain): void => { if (flying.length < 400) flying.push({ at: g.at, x: g.position, y: clamp(1 - heightOf(untrack(params).density) + g.pan * 0.18, 0.04, 0.96), size: g.size }); };
  const start = (): void => {
    if (untrack(playing)) return;
    if (!ctx) ctx = (props.context ?? audioContext)();
    if (!ctx) return;
    if ((ctx as AudioContext).state === "suspended") void (ctx as AudioContext).resume?.();
    engine ??= granular(ctx, props.buffer ?? padTone(ctx), { ...untrack(params), onGrain });
    engine.start();
    playing.set(true); props.onPlay?.();
  };
  const stop = (): void => { if (!untrack(playing)) return; engine?.stop(); playing.set(false); props.onStop?.(); };
  effect(() => { const p = params(); untrack(() => engine?.set(p)); });
  // a new buffer: the next grains come from it (a playing pad keeps playing, on the new sound)
  let first = true;
  effect(() => {
    void props.buffer;
    if (first) { first = false; return; }
    untrack(() => {
      if (!engine) return;
      const was = playing();
      engine.stop(0); engine = null;
      if (was) { playing.set(false); start(); }
    });
  });
  onCleanup(() => engine?.stop(0));
  const head = (): number => (engine && playing() ? engine.head() : params().position);

  // ---- the pad: x = position, y = density
  const pad = h("div", {
    class: "m-granular-xy", role: "slider", tabindex: "0",
    "aria-roledescription": () => lb().padRole ?? t`XY pad`, "aria-label": () => lb().pad ?? t`Grain position and density`,
    "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": () => String(Math.round(params().position * 100)), "aria-valuetext": valueText,
    style: () => ({ "--m-granular-x": `${params().position * 100}%`, "--m-granular-y": `${(1 - heightOf(params().density)) * 100}%` }),
    onKeyDown: (e: KeyboardEvent) => {
      const k = arrowStep(e, isRtl(pad));
      if (!k) return;
      e.preventDefault();
      const p = untrack(params);
      if (k.home || k.end) { set({ position: k.home ? 0 : 1 }); return; }
      if (k.dx) set({ position: clamp(p.position + k.dx / 100, 0, 1) });
      if (k.dy) set({ density: clamp(p.density - k.dy, DMIN, DMAX) });
    },
  },
  h(Waveform, { class: "m-granular-wave", peaks, bars: 96, height: 120, progress: head, playhead: true, motion: () => !still(props.motion), label: () => lb().pad ?? t`Grain position and density` }),
  props.particles === false ? null : h("canvas", { class: "m-granular-particles", "aria-hidden": "true" }),
  h("span", { class: "m-granular-puck", "aria-hidden": "true" })) as HTMLElement;
  track(pad, {
    rtl: () => isRtl(pad),
    onStart: () => { pad.focus({ preventScroll: true }); },
    onMove: (p) => set({ position: p.x, density: densityAt(1 - p.y) }),
  });

  // ---- particles: drawn on the engine's render phase while grains sound (none when still)
  const canvas = pad.querySelector("canvas");
  if (canvas) {
    let w = 0, hgt = 0, color = "#888";
    observeSize(pad, (s) => { const r = globalThis.devicePixelRatio || 1; w = s.width; hgt = s.height; canvas.width = Math.round(w * r); canvas.height = Math.round(hgt * r); });
    const draw = (): void => {
      const g = canvas.getContext?.("2d");
      if (!g || !ctx) return;
      const r = globalThis.devicePixelRatio || 1, now = ctx.currentTime, rtl = isRtl(pad);
      g.setTransform(r, 0, 0, r, 0, 0);
      g.clearRect(0, 0, w, hgt);
      g.fillStyle = color;
      for (let i = flying.length - 1; i >= 0; i--) {
        const q = flying[i]!, age = now - q.at;
        if (age < 0) continue;
        if (age > q.size + 0.5) { flying.splice(i, 1); continue; }
        const life = age < q.size ? Math.sin((Math.PI * age) / q.size) : 0, fade = age < q.size ? 1 : 1 - (age - q.size) / 0.5;
        g.globalAlpha = 0.25 + 0.6 * fade * Math.max(life, 0.3);
        g.beginPath();
        g.arc((rtl ? 1 - q.x : q.x) * w, q.y * hgt - age * 18, 1.5 + 3.5 * life, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    };
    effect(() => {
      if (!playing() || still(props.motion)) { flying.length = 0; canvas.getContext?.("2d")?.clearRect(0, 0, canvas.width, canvas.height); return; }
      color = getComputedStyle(canvas).color || color;
      onCleanup(onFrame(draw, { phase: "render" }));
    });
  }

  const knob = (key: "grainSize" | "pitch" | "spread" | "cloud", o: { min: number; max: number; step?: number; bipolar?: boolean; label: () => string; to: (v: number) => number; from: (v: number) => number; format: (v: number) => string }): unknown =>
    h(Knob, {
      size: "sm", min: o.min, max: o.max, step: o.step ?? 1, bipolar: o.bipolar, motion: props.motion, label: o.label, format: o.format,
      default: o.to(GRANULAR_DEFAULTS[key] as number),
      get value() { return o.to(params()[key] as number); },
      onChange: (v: number) => set({ [key]: o.from(v) }),
    });
  const pct = { min: 0, max: 100, to: (v: number) => Math.round(v * 100), from: (v: number) => v / 100, format: (v: number) => `${v} %` };

  return h("section", { class: () => cx("m-granular", playing() && "is-playing", params().freeze && "is-frozen", val(props.class)), "aria-label": () => lb().title ?? t`Granular pad` },
    h("div", { class: "m-granular-head" },
      h(IconButton, {
        variant: "solid", shape: "round", pressed: () => playing(),
        icon: () => (playing() ? pauseIcon : playIcon),
        label: () => (playing() ? lb().stop ?? t`Stop` : lb().play ?? t`Play`),
        onClick: () => (untrack(playing) ? stop() : start()),
      }),
      h("span", { class: "m-granular-title" }, () => lb().title ?? t`Granular pad`),
      props.freeze === false ? null : h(Toggle, { class: "m-granular-freeze", label: () => lb().freeze ?? t`Freeze`, get value() { return params().freeze; }, onChange: (v: boolean | null) => set({ freeze: !!v }) })),
    pad,
    props.knobs === false ? null : h("div", { class: "m-granular-knobs" },
      knob("grainSize", { min: 10, max: 500, step: 5, label: () => lb().grainSize ?? t`Grain size`, to: (v) => Math.round(v * 1000), from: (v) => v / 1000, format: (v) => `${v} ms` }),
      knob("pitch", { min: -24, max: 24, bipolar: true, label: () => lb().pitch ?? t`Pitch`, to: (v) => v, from: (v) => v, format: (v) => `${v > 0 ? "+" : ""}${v} st` }),
      knob("spread", { ...pct, label: () => lb().spread ?? t`Spread` }),
      knob("cloud", { ...pct, label: () => lb().cloud ?? t`Scatter` }))) as Element;
}
