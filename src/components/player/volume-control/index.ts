// VolumeControl (march/player): a mute toggle (IconButton; the speaker shows 0–3 waves by level) and a volume Slider,
// horizontal or vertical, inline or in a Popover that opens on hover / focus (`compact`). The wheel changes it, `max`
// above 1 boosts (tinted past 100 %), and an optional panel holds mono (Toggle) and balance (a bipolar Knob). With a
// `player` it drives player.setVolume / setMuted; boost, mono and balance are applied by march/av/fx (`onMono`,
// `onBalance`). Without one it is a plain control: `bind:value`, `bind:muted`.
import "./volume-control.css";
import { signal, untrack, computed } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { model, extend, live, cx, type ControlProps } from "../../../forms/util.ts";
import { clamp, isRtl, later, val, type Handler, type MaybeFn } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { locked } from "../../../ui/behave.ts";
import { still } from "../../../motion/engine/parts.ts";
import { arrowStep } from "../../../behaviors/drag/index.ts";
import { t } from "../../../core/i18n.ts";
import { sliders } from "../../../icons/glyphs/sliders.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Knob } from "../../forms/knob/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import type { MediaPlayer } from "../../../av/types.ts";

/** Texts of VolumeControl (each through t`` by default). */
export interface VolumeControlLabels {
  /** The mute button (a toggle: `aria-pressed` says whether it is muted). */
  mute?: string | undefined;
  /** The slider. */
  volume?: string | undefined;
  /** The button of the advanced panel, and the panel's title. */
  settings?: string | undefined;
  mono?: string | undefined;
  balance?: string | undefined;
}

export interface VolumeControlProps extends ControlProps<number> {
  /** The player it drives (setVolume / setMuted) and reads; without it the value props hold the state. @tr Sürdüğü ve okuduğu oynatıcı (setVolume / setMuted); yoksa durum değer özelliklerinde. */
  player?: MediaPlayer | null | undefined;
  /** Muted: a value, or `bind:muted`. @tr Sessiz: değer ya da `bind:muted`. */
  muted?: boolean | null | undefined;
  /** Writes muted back (set by `bind:muted`). @tr Sessizi geri yazar (`bind:muted` bunu verir). */
  setMuted?: ((m: boolean) => void) | undefined;
  /** Called when the mute toggle changes. @tr Sessiz düğmesi değişince çağrılır. */
  onMute?: Handler<[muted: boolean]> | undefined;
  /** Largest volume (default 1); up to 2 boosts above 100 %, tinted as a warning past 1. @tr En yüksek ses (varsayılan 1); 2'ye kadar %100'ün üstüne güçlendirir, 1'in üstü uyarı renginde. */
  max?: number | undefined;
  /** Step of the slider, the keys and the wheel (default 0.05). @tr Kaydırıcının, tuşların ve tekerleğin adımı (varsayılan 0.05). */
  step?: number | undefined;
  /** "horizontal" (default) or "vertical". @tr "horizontal" (varsayılan) ya da "vertical". */
  orientation?: "horizontal" | "vertical" | undefined;
  /** Only the mute button shows; the slider opens in a popover on hover or focus. @tr Yalnız sessiz düğmesi görünür; kaydırıcı üzerine gelince ya da odakta açılır pencerede açılır. */
  compact?: boolean | undefined;
  /** The wheel changes the volume while the pointer is over it (default true). @tr Fare tekerleği üzerindeyken sesi değiştirir (varsayılan true). */
  wheel?: boolean | undefined;
  /** A settings button with mono and balance (default false). @tr Mono ve denge içeren bir ayar düğmesi (varsayılan false). */
  advanced?: boolean | undefined;
  /** Mono (both channels mixed): a value, or `bind:mono`. @tr Mono (iki kanal karışık): değer ya da `bind:mono`. */
  mono?: boolean | null | undefined;
  /** Writes mono back (set by `bind:mono`). @tr Monoyu geri yazar (`bind:mono` bunu verir). */
  setMono?: ((m: boolean) => void) | undefined;
  /** Called when mono changes (march/av/fx applies it). @tr Mono değişince çağrılır (march/av/fx uygular). */
  onMono?: Handler<[mono: boolean]> | undefined;
  /** Balance −1 (left) … 1 (right): a value, or `bind:balance`. @tr Denge −1 (sol) … 1 (sağ): değer ya da `bind:balance`. */
  balance?: number | null | undefined;
  /** Writes balance back (set by `bind:balance`). @tr Dengeyi geri yazar (`bind:balance` bunu verir). */
  setBalance?: ((b: number) => void) | undefined;
  /** Called when balance changes (march/av/fx applies it). @tr Denge değişince çağrılır (march/av/fx uygular). */
  onBalance?: Handler<[balance: number]> | undefined;
  /** The percentage next to the slider (default false). @tr Kaydırıcının yanında yüzde (varsayılan false). */
  showValue?: boolean | undefined;
  /** Text of the volume (shown and spoken), default "75%". @tr Sesin metni (gösterilen ve seslendirilen), varsayılan "75%". */
  format?: ((v: number) => string) | undefined;
  /** Your own speaker: `(level 0–3, muted) => node`. @tr Kendi hoparlörün: `(düzey 0–3, sessiz) => düğüm`. */
  icon?: ((level: number, muted: boolean) => unknown) | undefined;
  /** Texts: mute, volume, settings, mono, balance. @tr Metinler: mute, volume, settings, mono, balance. */
  labels?: VolumeControlLabels | undefined;
  /** "sm" or "md" (default). @tr "sm" ya da "md" (varsayılan). */
  size?: "sm" | "md" | undefined;
  /** On dark media (a video): light icon and track. @tr Koyu medya üzerinde (video): açık ikon ve iz. */
  inverse?: boolean | undefined;
  /** Theme colour of the fill. @tr Dolgunun tema rengi. */
  color?: ColorToken | undefined;
  /** Motion of the waves and the fill: on (default) or `false` / "none". @tr Dalgaların ve dolgunun hareketi: açık (varsayılan) ya da `false` / "none". */
  motion?: MaybeFn<boolean | "none" | undefined>;
}

const SPEAKER = "M3.5 9.2c0-.6.5-1 1-1h2.7l4.1-3.4c.6-.5 1.5-.1 1.5.7v13c0 .8-.9 1.2-1.5.7l-4.1-3.4H4.5c-.5 0-1-.4-1-1z";
const WAVES = ["M15.6 9.6a3.4 3.4 0 0 1 0 4.8", "M18 7.2a6.8 6.8 0 0 1 0 9.6", "M20.4 4.8a10.2 10.2 0 0 1 0 14.4"];

/** The speaker glyph with 0–3 waves and a cross when muted (the waves fade and grow from the cone). */
function speaker(level: () => number, muted: () => boolean): Element {
  return h("svg", { class: () => cx("m-vol-icon", muted() && "is-muted"), viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" },
    h("path", { class: "m-vol-cone", d: SPEAKER }),
    WAVES.map((d, i) => h("path", { class: () => cx("m-vol-wave", `m-vol-wave-${i + 1}`, !muted() && level() > i && "is-on"), d })),
    h("path", { class: "m-vol-cross", d: "M16.2 9.4l5.2 5.2M21.4 9.4l-5.2 5.2" }));
}

/** Mute toggle + volume slider; `compact` puts the slider in a hover popover. `<VolumeControl player={p} />` */
export function VolumeControl(props: VolumeControlProps): Element {
  const p = (): MediaPlayer | null => props.player ?? null;
  const L = (k: keyof VolumeControlLabels, d: () => string): string => props.labels?.[k] ?? d();
  const max = (): number => clamp(props.max ?? 1, 0.1, 4);
  const step = (): number => (props.step && props.step > 0 ? props.step : 0.05);
  // the value props never call onChange for mute / mono / balance (each has its own callback)
  const quiet = extend(props, { onChange: () => undefined });
  const [getVol, setVol] = model(props, 1);
  const [getMuted, setMutedProp] = model<boolean>(quiet, false, "muted");
  const [getMono, setMonoProp] = model<boolean>(quiet, false, "mono");
  const [getBal, setBalProp] = model<number>(quiet, 0, "balance");

  const volume = (): number => clamp(Number(p()?.volume() ?? getVol()) || 0, 0, max());
  const muted = (): boolean => !!(p()?.muted() ?? getMuted());
  let restore = untrack(volume) || 1; // the volume an unmute from 0 goes back to
  const setMuted = (m: boolean): void => {
    if (props.disabled || m === untrack(muted)) return;
    p()?.setMuted(m);
    setMutedProp(m);
    props.onMute?.(m);
  };
  const setVolume = (v: number): void => {
    if (locked(props)) return;
    const next = clamp(Math.round(v * 1000) / 1000, 0, max());
    if (next > 0) restore = next;
    if (next !== untrack(volume)) { p()?.setVolume(next); setVol(next); }
    if (next > 0 && untrack(muted)) setMuted(false);
  };
  const toggleMute = (): void => {
    if (locked(props)) return;
    const m = !untrack(muted);
    if (m && untrack(volume) > 0) restore = untrack(volume);
    setMuted(m);
    if (!m && untrack(volume) === 0) setVolume(restore > 0 ? restore : 0.5);
  };
  // what the slider and the icon show: 0 while muted
  const shown = (): number => (muted() ? 0 : volume());
  const level = computed(() => { const v = shown(); return v <= 0 ? 0 : v < 0.34 ? 1 : v < 0.67 ? 2 : 3; });
  const boost = (): boolean => !muted() && volume() > 1;
  const pct = (v: number): string => (props.format ? props.format(v) : `${Math.round(v * 100)}%`);
  const vertical = props.orientation === "vertical";
  const animated = !still(props.motion);

  // the slider's own track: the fill to 100 %, then the boost part (warning tint), a mark at 100 %
  const one = (): number => Math.min(1, 1 / max());
  const fillTrack = h("span", { class: "m-vol-track" },
    h("span", { class: "m-vol-fill", style: () => ({ scale: `${(Math.min(shown(), 1) / max()).toFixed(4)} 1` }) }),
    () => (max() > 1 ? [
      h("span", { class: "m-vol-boost", style: () => ({ "inset-inline-start": `${(one() * 100).toFixed(2)}%`, "inline-size": `${((1 - one()) * 100).toFixed(2)}%`, scale: `${clamp((shown() - 1) / (max() - 1), 0, 1).toFixed(4)} 1` }) }),
      h("span", { class: "m-vol-mark", style: () => ({ "inset-inline-start": `${(one() * 100).toFixed(2)}%` }) }),
    ] : null));
  const slider = (): unknown => h("span", { class: cx("m-vol-slider", vertical && "is-vertical") },
    h(Slider, {
      value: live(shown), setValue: (v: number) => setVolume(v), min: 0, max: live(max), step: live(() => Math.min(step(), 0.01)),
      track: fillTrack, showValue: live(() => !!props.showValue), format: pct, valueText: pct,
      disabled: live(() => !!props.disabled), readonly: live(() => !!props.readonly), "aria-label": live(() => L("volume", () => t`Volume`)),
    }));

  const keys = (e: KeyboardEvent): void => {
    // on the mute button: arrows change the volume (in compact form the slider is in a popover)
    const k = arrowStep(e, isRtl(e.currentTarget as Element));
    if (!k || locked(props)) return;
    e.preventDefault();
    const units = Math.sign(k.dx - k.dy) * (e.shiftKey || e.key.startsWith("Page") ? 4 : 1);
    setVolume(k.home ? 0 : k.end ? Math.min(1, max()) : untrack(shown) + units * step());
  };
  const button = h(IconButton, {
    class: "m-vol-mute", label: live(() => L("mute", () => t`Mute`)), pressed: muted, size: props.size === "sm" ? "sm" : undefined,
    inverse: !!props.inverse, disabled: live(() => !!props.disabled),
    icon: props.icon ? () => props.icon!(level(), muted()) : speaker(level, muted),
    onClick: toggleMute, onKeyDown: keys,
  }) as HTMLElement;

  // compact: the slider in a popover that opens on hover / focus and closes when the pointer and the focus have left
  const open = signal(false);
  let root: HTMLElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stay = (): void => { clearTimeout(timer); if (!props.disabled) open.set(true); };
  const leave = (): void => { clearTimeout(timer); timer = later(() => open.set(false), 260); };
  const pop = props.compact ? h(Popover, {
    open, anchor: () => button, placement: vertical ? "top" : "right-start", autoFocus: false, closeOnOutside: false, role: null,
    label: live(() => L("volume", () => t`Volume`)), panelClass: cx("m-vol-pop", vertical && "is-vertical"), motion: animated ? "scale" : "none",
    panelProps: { onPointerEnter: stay, onPointerLeave: leave, onFocusIn: stay, onFocusOut: leave },
  }, slider) : null;

  const settings = props.advanced ? h(Popover, {
    trigger: h(IconButton, { class: "m-vol-settings", icon: sliders, label: live(() => L("settings", () => t`Audio settings`)), size: props.size === "sm" ? "sm" : undefined, inverse: !!props.inverse, disabled: live(() => !!props.disabled) }),
    title: live(() => L("settings", () => t`Audio settings`)), placement: "top-end", motion: animated ? "scale" : "none", panelClass: "m-vol-adv",
  }, () => h("div", { class: "m-vol-adv-body" },
    h(Toggle, { value: live(getMono), setValue: (m: boolean | null) => { setMonoProp(!!m); props.onMono?.(!!m); }, label: live(() => L("mono", () => t`Mono`)), disabled: live(() => !!props.disabled) }),
    h(Knob, {
      value: live(getBal), setValue: (b: number) => { setBalProp(b); props.onBalance?.(b); }, min: -1, max: 1, step: 0.05, bipolar: true, size: "sm", default: 0,
      label: live(() => L("balance", () => t`Balance`)), color: props.color, motion: props.motion, disabled: live(() => !!props.disabled),
      format: (b: number) => (Math.abs(b) < 0.005 ? "C" : b < 0 ? `L ${Math.round(-b * 100)}` : `R ${Math.round(b * 100)}`),
    }))) : null;

  root = h("div", {
    class: () => cx("m-vol", vertical ? "m-vol-v" : "m-vol-h", props.compact && "is-compact", props.size === "sm" && "m-vol-sm", boost() && "is-boost", muted() && "is-muted",
      props.inverse && "is-inverse", !animated && "is-still", val(props.class)),
    "data-m-color": () => colorAttr(props.color), "data-level": () => String(level()), role: "group", "aria-label": live(() => L("volume", () => t`Volume`)),
    onWheel: (e: WheelEvent) => {
      if (props.wheel === false || locked(props)) return;
      const d = e.deltaY || e.deltaX;
      if (!d) return;
      e.preventDefault();
      setVolume(untrack(shown) + (d < 0 ? 1 : -1) * step());
    },
    ...(props.compact ? { onPointerEnter: stay, onPointerLeave: leave, onFocusIn: stay, onFocusOut: leave } : null),
  }, button, props.compact ? pop : slider(), settings) as HTMLElement;
  return root;
}
