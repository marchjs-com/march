// ThemeSwitch (march/animation): the light / dark switch with the circular reveal: the new look grows as a circle from
// the switch itself (themeWave: a View Transition with a clip-path, or a painted shape: drip, spray, sweep, splat). As
// a switch the track is a day sky that turns to a starry night and the thumb a sun that becomes a moon; as an icon
// button the sun's rays draw in and a shadow slides over it into a crescent. It sets the page's theme (theme.set,
// remembered) or, with `value` / `onChange`, a theme of your own.
//
// READ prop value | the page's theme, onChange, variant, shape, duration, label, labels, motion
// DERIVE dark (the value, or the resolved page theme)
// COMPOSE Toggle (switch, role="switch"), IconButton (icon, aria-pressed)
// ANIMATE themeWave from the control (motion engine / View Transitions); the sun ↔ moon with token transitions
// RESPECT reduced-motion (the change lands at once, the drawing jumps)
// TRANSLATE every text
import "./theme-switch.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { live } from "../../../forms/util.ts";
import { theme, resolvedTheme } from "../../../ui/theme.ts";
import { themeWave, type ThemeWaveShape } from "../../../motion/theme-wave.ts";
import { still } from "../../../motion/engine/parts.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface ThemeSwitchLabels { label?: string | undefined; toDark?: string | undefined; toLight?: string | undefined }

export interface ThemeSwitchProps {
  /** "light" or "dark" of your own (with onChange); without it the page's theme. @tr Kendi "light" ya da "dark"ın (onChange ile); yoksa sayfanın teması. */
  value?: MaybeFn<"light" | "dark" | undefined>;
  /** Called with the new value; when given, the page's theme is left alone. @tr Yeni değerle çağrılır; verilirse sayfanın temasına dokunulmaz. */
  onChange?: Handler<[value: "light" | "dark"]> | undefined;
  /** "switch" (default: sky and sun / moon) or "icon" (an icon button). @tr "switch" (varsayılan: gökyüzü ve güneş / ay) ya da "icon" (ikon düğme). */
  variant?: MaybeFn<"switch" | "icon" | undefined>;
  /** How the new look arrives: "circle" (default, from the switch), "drip", "spray", "sweep", "splat" or "none". @tr Yeni görünümün gelişi: "circle" (varsayılan, anahtardan), "drip", "spray", "sweep", "splat" ya da "none". */
  shape?: MaybeFn<ThemeWaveShape | "none" | undefined>;
  /** ms of the wave (default the shape's own). @tr Dalganın ms'si (varsayılan şeklin kendi süresi). */
  duration?: MaybeFn<number | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: ThemeSwitchLabels | undefined;
  /** false / "none": no wave and no sun / moon animation (reduced motion does the same). @tr false / "none": dalga ve güneş / ay animasyonu yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const pageDark = signal(false);

/** `<ThemeSwitch />`, `<ThemeSwitch variant="icon" shape="drip" />`, `<ThemeSwitch value={$mode} onChange={(m) => $mode = m} />` */
export function ThemeSwitch(props: ThemeSwitchProps): Element {
  const L = (): ThemeSwitchLabels => props.labels ?? {};
  // the page's theme as light / dark (theme() is reactive; "system" resolves through the media query)
  const dark = computed(() => { const own = val(props.value); if (own) return own === "dark"; theme(); pageDark(); return resolvedTheme() === "dark"; });
  let box!: HTMLElement;
  const set = (on: boolean): void => {
    const next = on ? "dark" : "light";
    const change = (): void => { if (props.onChange) props.onChange(next); else { theme.set(next); pageDark.set(on); } };
    const shape = val(props.shape) ?? "circle";
    if (shape === "none" || still(props.motion)) { change(); return; }
    void themeWave(change, { origin: box, shape, ...(val(props.duration) ? { duration: val(props.duration) } : {}) });
  };
  const label = (): string => L().label ?? t`Dark theme`;
  const mask = uid("m-tsm");
  const art = (): Element => h("svg", { class: "m-tswitch-art", viewBox: "0 0 24 24", "aria-hidden": "true" },
    h("mask", { id: mask }, h("rect", { x: "0", y: "0", width: "24", height: "24", fill: "white" }), h("circle", { class: "m-tswitch-shade", cx: "19", cy: "7", r: "6", fill: "black" })),
    h("circle", { class: "m-tswitch-body", cx: "12", cy: "12", r: "5", mask: `url(#${mask})` }),
    h("g", { class: "m-tswitch-rays" }, ...[0, 45, 90, 135, 180, 225, 270, 315].map((a) => h("line", { x1: "12", y1: "2.5", x2: "12", y2: "4.5", transform: `rotate(${a} 12 12)` })))) as Element;
  const control = (): unknown => (val(props.variant) === "icon"
    ? h(IconButton, { class: "m-tswitch-btn", icon: art(), pressed: dark, label: () => (dark() ? L().toLight ?? t`Switch to the light theme` : L().toDark ?? t`Switch to the dark theme`), onClick: () => set(!untrack(dark)) })
    : h(Toggle, { class: "m-tswitch-toggle", value: live(dark), setValue: (v: boolean | null) => set(!!v), "aria-label": label() }));
  box = h("span", { class: () => cx("m-tswitch", `is-${val(props.variant) ?? "switch"}`, dark() && "is-dark", still(props.motion) && "is-still", val(props.class)) }, control) as HTMLElement;
  return box;
}
