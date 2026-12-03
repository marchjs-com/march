// SpeedControl (march/player): playback rate 0.25×–4×. Presets in a ChoicePicker (a Segmented row for a handful),
// fine steps (−/+ and a Slider by 0.05), "preserve pitch" and "smart speed" (skip silences, emitted: the engine
// applies it) toggles. Inline, or behind a compact button that shows "1.25×" and opens it in a Popover. With a
// `player` it drives setRate / setPreservePitch; without one `bind:value`. Keys < and > step through the presets.
import "./speed-control.css";
import { untrack, effect } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { model, extend, live, cx, type ControlProps } from "../../../forms/util.ts";
import { clamp, val, type Handler, type MaybeFn } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { locked } from "../../../ui/behave.ts";
import { formatCount } from "../../../ui/format.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { t } from "../../../core/i18n.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";

/** Texts of SpeedControl (each through t`` by default). */
export interface SpeedControlLabels {
  /** Name of the control, the slider and the compact button. */
  speed?: string | undefined;
  /** Title of the compact popover. */
  title?: string | undefined;
  presets?: string | undefined;
  slower?: string | undefined;
  faster?: string | undefined;
  preservePitch?: string | undefined;
  smartSpeed?: string | undefined;
  /** The line under "smart speed". */
  smartHint?: string | undefined;
}

export interface SpeedControlProps extends ControlProps<number> {
  /** The player it drives (setRate, setPreservePitch) and reads. @tr Sürdüğü (setRate, setPreservePitch) ve okuduğu oynatıcı. */
  player?: MediaPlayer | null | undefined;
  /** The rates offered as presets (default 0.5, 0.75, 1, 1.25, 1.5, 2). @tr Hazır seçenek olarak sunulan hızlar (varsayılan 0.5, 0.75, 1, 1.25, 1.5, 2). */
  presets?: readonly number[] | undefined;
  /** Slowest rate (default 0.25). @tr En yavaş hız (varsayılan 0.25). */
  min?: number | undefined;
  /** Fastest rate (default 4). @tr En hızlı hız (varsayılan 4). */
  max?: number | undefined;
  /** Fine step of −/+ and the slider (default 0.05). @tr −/+ ve kaydırıcının ince adımı (varsayılan 0.05). */
  step?: number | undefined;
  /** A button showing the rate ("1.25×") opens the controls in a popover. @tr Hızı gösteren bir düğme ("1.25×") denetimleri açılır pencerede açar. */
  compact?: boolean | undefined;
  /** The fine row (−, slider, +): `false` hides it. @tr İnce ayar sırası (−, kaydırıcı, +): `false` gizler. */
  fine?: boolean | undefined;
  /** The "preserve pitch" toggle: `false` hides it. @tr "Perdeyi koru" anahtarı: `false` gizler. */
  pitchToggle?: boolean | undefined;
  /** The "smart speed" toggle: `false` hides it. @tr "Akıllı hız" anahtarı: `false` gizler. */
  smartToggle?: boolean | undefined;
  /** Keep the pitch while the rate changes: a value or `bind:preservePitch` (with a player: the player's). @tr Hız değişirken perdeyi koru: değer ya da `bind:preservePitch` (oynatıcı varsa onunki). */
  preservePitch?: boolean | null | undefined;
  /** Writes preservePitch back (set by `bind:preservePitch`). @tr preservePitch'i geri yazar (`bind:preservePitch` bunu verir). */
  setPreservePitch?: ((on: boolean) => void) | undefined;
  /** Called when "preserve pitch" changes. @tr "Perdeyi koru" değişince çağrılır. */
  onPreservePitch?: Handler<[on: boolean]> | undefined;
  /** Skip silences: a value or `bind:smartSpeed`; the engine applies it. @tr Sessizlikleri atla: değer ya da `bind:smartSpeed`; motor uygular. */
  smartSpeed?: boolean | null | undefined;
  /** Writes smartSpeed back (set by `bind:smartSpeed`). @tr smartSpeed'i geri yazar (`bind:smartSpeed` bunu verir). */
  setSmartSpeed?: ((on: boolean) => void) | undefined;
  /** Called when "smart speed" changes. @tr "Akıllı hız" değişince çağrılır. */
  onSmartSpeed?: Handler<[on: boolean]> | undefined;
  /** Text of a rate (default "1.25×"). @tr Bir hızın metni (varsayılan "1.25×"). */
  format?: ((rate: number) => string) | undefined;
  /** Keys < and > step through the presets while focus is inside (default true). @tr Odak içerideyken < ve > tuşları hazır hızlarda gezinir (varsayılan true). */
  keys?: boolean | undefined;
  /** Texts: speed, title, presets, slower, faster, preservePitch, smartSpeed, smartHint. @tr Metinler. */
  labels?: SpeedControlLabels | undefined;
  /** "sm" or "md" (default). @tr "sm" ya da "md" (varsayılan). */
  size?: "sm" | "md" | undefined;
  /** On dark media: a light compact button. @tr Koyu medya üzerinde: açık renkli küçük düğme. */
  inverse?: boolean | undefined;
  /** Theme colour. @tr Tema rengi. */
  color?: ColorToken | undefined;
  /** Motion (the rate pops when it changes, the popover enters): on, or `false` / "none". @tr Hareket (hız değişince sayı zıplar, açılır pencere girer): açık ya da `false` / "none". */
  motion?: MaybeFn<boolean | "none" | undefined>;
}

const PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** Playback speed: presets, fine steps, preserve pitch, smart speed. `<SpeedControl player={p} compact />` */
export function SpeedControl(props: SpeedControlProps): Element {
  const p = (): MediaPlayer | null => props.player ?? null;
  const L = (k: keyof SpeedControlLabels, d: () => string): string => props.labels?.[k] ?? d();
  const min = (): number => clamp(props.min ?? 0.25, 0.0625, 16), max = (): number => Math.max(min(), props.max ?? 4);
  const step = (): number => (props.step && props.step > 0 ? props.step : 0.05);
  const presets = (): number[] => [...(props.presets ?? PRESETS)].filter((r) => r >= min() && r <= max()).sort((a, b) => a - b);
  const quiet = extend(props, { onChange: () => undefined });
  const [getRate, setRateProp] = model(props, 1);
  const [getPitch, setPitchProp] = model<boolean>(quiet, true, "preservePitch");
  const [getSmart, setSmartProp] = model<boolean>(quiet, false, "smartSpeed");
  const round = (r: number): number => Math.round(r * 100) / 100;
  const rate = (): number => round(clamp(Number(p()?.rate() ?? getRate()) || 1, min(), max()));
  const fmt = (r: number): string => (props.format ? props.format(r) : `${formatCount(r, { format: { maximumFractionDigits: 2 } })}×`);
  const setRate = (r: number): void => {
    if (locked(props)) return;
    const next = round(clamp(r, min(), max()));
    if (next === untrack(rate)) return;
    p()?.setRate(next);
    setRateProp(next);
  };
  const pitch = (): boolean => !!(p()?.preservePitch() ?? getPitch());
  const setPitch = (on: boolean): void => { p()?.setPreservePitch(on); setPitchProp(on); props.onPreservePitch?.(on); };
  const setSmart = (on: boolean): void => { setSmartProp(on); props.onSmartSpeed?.(on); };
  // < and >: the next preset below / above the current rate
  const nudge = (dir: 1 | -1): void => {
    const r = untrack(rate), list = presets();
    const next = dir > 0 ? list.find((x) => x > r + 1e-6) : [...list].reverse().find((x) => x < r - 1e-6);
    setRate(next ?? (dir > 0 ? max() : min()));
  };
  const disabled = live(() => locked(props));
  const sm = props.size === "sm" ? "sm" : undefined;

  const panel = (): unknown => h("div", { class: "m-speed-panel" },
    h(ChoicePicker, {
      class: "m-speed-presets", options: live(() => presets().map((r) => ({ value: r, label: fmt(r) }))),
      value: live(() => (presets().includes(rate()) ? rate() : null)), setValue: (r: number | null) => { if (r != null) setRate(r); },
      "aria-label": live(() => L("presets", () => t`Speed presets`)), disabled,
    }),
    props.fine === false ? null : h("div", { class: "m-speed-fine" },
      h(IconButton, { icon: minus, label: live(() => L("slower", () => t`Slower`)), size: "sm", class: "m-speed-down", disabled: live(() => locked(props) || rate() <= min()), onClick: () => setRate(untrack(rate) - step()) }),
      h(Slider, {
        value: live(rate), setValue: (r: number) => setRate(r), min: live(min), max: live(max), step: live(step),
        format: fmt, valueText: fmt, "aria-label": live(() => L("speed", () => t`Speed`)), disabled, track: true,
      }),
      h(IconButton, { icon: plus, label: live(() => L("faster", () => t`Faster`)), size: "sm", class: "m-speed-up", disabled: live(() => locked(props) || rate() >= max()), onClick: () => setRate(untrack(rate) + step()) })),
    props.pitchToggle === false && props.smartToggle === false ? null : h("div", { class: "m-speed-toggles" },
      props.pitchToggle === false ? null : h(Toggle, { class: "m-speed-pitch", value: live(pitch), setValue: (on: boolean | null) => setPitch(!!on), label: live(() => L("preservePitch", () => t`Preserve pitch`)), disabled }),
      props.smartToggle === false ? null : h(Toggle, { class: "m-speed-smart", value: live(() => !!getSmart()), setValue: (on: boolean | null) => setSmart(!!on), disabled,
        label: h("span", { class: "m-speed-smart-text" }, () => L("smartSpeed", () => t`Smart speed`), h("small", { class: "m-speed-hint" }, () => L("smartHint", () => t`Skips silences`))) })));

  let trigger: HTMLElement | null = null, num: HTMLElement | null = null;
  if (props.compact) {
    num = h("span", { class: "m-speed-num" }, () => fmt(rate())) as HTMLElement;
    trigger = h(Button, {
      class: "m-speed-trigger", variant: "ghost", size: sm, disabled,
      "aria-label": live(() => `${L("speed", () => t`Speed`)}: ${fmt(rate())}`),
    }, num) as HTMLElement;
    // the number pops when the rate changes (not on the first draw)
    let first = true;
    effect(() => { rate(); if (first) { first = false; return; } if (num && !still(props.motion)) play(num, [{ opacity: 0.35, scale: 0.82 }, { opacity: 1, scale: 1 }], { duration: 240, easing: "out" }); });
  }

  return h("div", {
    class: () => cx("m-speed", props.compact ? "is-compact" : "is-inline", sm && "m-speed-sm", props.inverse && "is-inverse", rate() !== 1 && "is-changed", val(props.class)),
    "data-m-color": () => colorAttr(props.color), role: "group", "aria-label": live(() => L("speed", () => t`Speed`)),
    onKeyDown: (e: KeyboardEvent) => {
      if (props.keys === false || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "<" || e.key === ">") { e.preventDefault(); nudge(e.key === ">" ? 1 : -1); }
    },
  }, props.compact ? h(Popover, {
    trigger, title: live(() => L("title", () => t`Playback speed`)), placement: "top-end", motion: still(props.motion) ? "none" : "scale", panelClass: "m-speed-pop", color: props.color,
    panelProps: { onKeyDown: (e: KeyboardEvent) => { if (props.keys !== false && (e.key === "<" || e.key === ">")) { e.preventDefault(); nudge(e.key === ">" ? 1 : -1); } } },
  }, panel) : panel()) as Element;
}
