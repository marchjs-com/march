// ThermostatDial (march/home): a thermostat on the Gauge dial. The needle is the target (drag around the dial, the arrow
// keys or the − / + buttons, in half degrees), a second short needle is the room's temperature now, the arc between them
// glows orange while heating and blue while cooling; the target sits big in the middle. A Segmented picks the mode
// (heat, cool, auto, off) and a line says what it does ("Heating to 22.5°"). onCommit when a change is finished.
//
// READ prop value (bind), current, mode (bind), modes, unit, min, max, step, size, disabled, labels, motion
// STATE target, mode (local when not bound)
// DERIVE action (heating / cooling / holding / off), zone between now and target, spoken value
// ROLE slider; ARIA valuenow / valuetext; ON key Arrows|Home|End|PageUp|PageDown
// DRAG around the centre (track behavior, angle)
// COMPOSE Gauge (dial), IconButton (− / +), Segmented (mode)
// ANIMATE the needles spring (Gauge), the status dot pulses
// FORMAT number (one decimal)
// EMIT onCommit
// TRANSLATE every text
import "./thermostat-dial.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, clamp, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { track } from "../../../behaviors/drag/track.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { minus } from "../../../icons/glyphs/minus.ts";
import { Gauge } from "../../data/gauge/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** What the thermostat is set to do. @tr Termostatın yapmaya ayarlandığı iş. */
export type ThermostatMode = "heat" | "cool" | "auto" | "off";

/** Own texts. @tr Kendi metinler. */
export interface ThermostatDialLabels {
  label?: string | undefined;
  now?: string | undefined;
  warmer?: string | undefined;
  cooler?: string | undefined;
  mode?: string | undefined;
  heat?: string | undefined;
  cool?: string | undefined;
  auto?: string | undefined;
  off?: string | undefined;
  heating?: ((target: string) => string) | undefined;
  cooling?: ((target: string) => string) | undefined;
  holding?: ((target: string) => string) | undefined;
  isOff?: string | undefined;
}

export interface ThermostatDialProps {
  /** Target temperature; `bind:value` (default 21). @tr Hedef sıcaklık; `bind:value` (varsayılan 21). */
  value?: MaybeFn<number | undefined>;
  /** Writes the target back (`bind:value`). @tr Hedefi geri yazar (`bind:value`). */
  setValue?: ((v: number) => void) | undefined;
  /** The room's temperature now. @tr Odanın şu anki sıcaklığı. */
  current?: MaybeFn<number | undefined>;
  /** "heat" (default), "cool", "auto" or "off"; `bind:mode`. @tr "heat" (varsayılan), "cool", "auto" ya da "off"; `bind:mode`. */
  mode?: MaybeFn<ThermostatMode | undefined>;
  /** Writes the mode back (`bind:mode`). @tr Kipi geri yazar (`bind:mode`). */
  setMode?: ((v: ThermostatMode) => void) | undefined;
  /** The modes offered (default all four; empty hides the switch). @tr Sunulan kipler (varsayılan dördü de; boş anahtarı gizler). */
  modes?: MaybeFn<readonly ThermostatMode[] | undefined>;
  /** "C" (default) or "F". @tr "C" (varsayılan) ya da "F". */
  unit?: MaybeFn<"C" | "F" | undefined>;
  /** Lowest target (default 10 °C / 50 °F). @tr En düşük hedef (varsayılan 10 °C / 50 °F). */
  min?: MaybeFn<number | undefined>;
  /** Highest target (default 30 °C / 86 °F). @tr En yüksek hedef (varsayılan 30 °C / 86 °F). */
  max?: MaybeFn<number | undefined>;
  /** Step (default 0.5 °C / 1 °F). @tr Adım (varsayılan 0.5 °C / 1 °F). */
  step?: MaybeFn<number | undefined>;
  /** Dial width in px (default 240). @tr Kadran genişliği, px (varsayılan 240). */
  size?: MaybeFn<number | undefined>;
  /** Cannot be changed. @tr Değiştirilemez. */
  disabled?: MaybeFn<boolean | undefined>;
  /** A change is finished. @tr Bir değişiklik bitti. */
  onCommit?: Handler<[state: { value: number; mode: ThermostatMode }]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ThermostatDialLabels | undefined;
  /** false / "none": needles stand on their values (reduced motion does the same). @tr false / "none": ibreler değerlerinde durur (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const SWEEP = 270;

/** What the thermostat does: "heating", "cooling", "holding" or "off" (half a step of slack). @tr Termostatın yaptığı: "heating", "cooling", "holding" ya da "off" (yarım adım tolerans). */
export function thermostatAction(mode: ThermostatMode, target: number, current: number | undefined, slack = 0.25): "heating" | "cooling" | "holding" | "off" {
  if (mode === "off") return "off";
  if (current == null) return mode === "cool" ? "cooling" : "heating";
  if ((mode === "heat" || mode === "auto") && current < target - slack) return "heating";
  if ((mode === "cool" || mode === "auto") && current > target + slack) return "cooling";
  return "holding";
}

/** `<ThermostatDial bind:value={$target} current={20.5} bind:mode={$mode} />` */
export function ThermostatDial(props: ThermostatDialProps): Element {
  const L = (): ThermostatDialLabels => props.labels ?? {};
  const [target, setTarget] = model<number>(props, 21);
  const [mode, setMode] = model<ThermostatMode>(props, "heat", "mode");
  const f = (): boolean => val(props.unit) === "F";
  const min = (): number => val(props.min) ?? (f() ? 50 : 10), max = (): number => val(props.max) ?? (f() ? 86 : 30), step = (): number => val(props.step) ?? (f() ? 1 : 0.5);
  const fmt = computed(() => new Intl.NumberFormat(locale(), { maximumFractionDigits: 1, minimumFractionDigits: step() < 1 ? 1 : 0 }));
  const deg = (v: number): string => `${fmt().format(v)}°`;
  const action = computed(() => thermostatAction(mode(), target(), val(props.current)));
  const locked = (): boolean => !!val(props.disabled) || mode() === "off";
  const set = (v: number): void => { const s = step(); setTarget(clamp(Math.round(v / s) * s, min(), max())); };
  const commit = (): void => { props.onCommit?.({ value: untrack(target), mode: untrack(mode) }); };
  const status = (): string => {
    const a = action(), tt = deg(target());
    return a === "heating" ? L().heating?.(tt) ?? t`Heating to ${tt}` : a === "cooling" ? L().cooling?.(tt) ?? t`Cooling to ${tt}` : a === "off" ? L().isOff ?? t`Off` : L().holding?.(tt) ?? t`Holding at ${tt}`;
  };
  const zones = computed(() => {
    const c = val(props.current), v = target(), a = action();
    if (c == null || a === "off" || a === "holding") return [];
    return [{ from: Math.min(c, v), to: Math.max(c, v), color: (a === "heating" ? "brand-orange" : "brand-blue") as "brand-orange" | "brand-blue" }];
  });
  const labelId = uid("m-thermo-dial");

  const gauge = h(Gauge, {
    class: "m-tdial-gauge", get value() { return target(); }, get min() { return min(); }, get max() { return max(); }, sweep: SWEEP, get size() { return val(props.size) ?? 240; },
    get zones() { return zones(); }, redline: false, get color() { return (action() === "cooling" ? "brand-blue" : action() === "off" ? "neutral" : "brand-orange") as never; },
    get needles() { const c = val(props.current); return c == null ? [] : [{ value: c, label: L().now ?? t`Now`, color: "neutral" as never, length: 0.55, width: 3 }]; },
    ticks: { minor: 1, labels: false }, readout: () => h("span", { class: "m-tdial-read" }, h("span", { class: "m-tdial-target" }, () => fmt().format(target())), h("span", { class: "m-tdial-deg" }, () => `°${f() ? "F" : "C"}`)),
    needle: still(props.motion) ? "none" : "spring", label: L().label ?? t`Thermostat`, parts: { glass: false },
  }) as HTMLElement;
  const dial = h("div", {
    class: "m-tdial-dial", role: "slider", tabindex: () => (locked() ? -1 : 0), "aria-labelledby": labelId, "aria-valuemin": min, "aria-valuemax": max, "aria-valuenow": target,
    "aria-valuetext": () => `${deg(target())}${val(props.current) != null ? `, ${L().now ?? t`Now`} ${deg(val(props.current)!)}` : ""}`, "aria-disabled": () => (locked() ? "true" : null),
    onKeyDown: (e: KeyboardEvent) => {
      if (locked()) return;
      const s = step(), cur = untrack(target);
      const next = e.key === "ArrowUp" || e.key === "ArrowRight" ? cur + s : e.key === "ArrowDown" || e.key === "ArrowLeft" ? cur - s
        : e.key === "PageUp" ? cur + s * 4 : e.key === "PageDown" ? cur - s * 4 : e.key === "Home" ? min() : e.key === "End" ? max() : null;
      if (next == null) return;
      e.preventDefault(); set(next); commit();
    },
  }, gauge) as HTMLElement;
  track(dial, {
    onStart: () => { if (locked()) return false; dial.focus(); },
    onMove: (p) => {
      const dx = p.px - p.rect.width / 2, dy = p.py - p.rect.height / 2;
      if (Math.hypot(dx, dy) < p.rect.width * 0.12) return;
      const a = clamp((Math.atan2(dx, -dy) * 180) / Math.PI, -SWEEP / 2, SWEEP / 2);
      set(min() + ((a + SWEEP / 2) / SWEEP) * (max() - min()));
    },
    onEnd: () => commit(),
  });

  const modes = (): readonly ThermostatMode[] => val(props.modes) ?? ["heat", "cool", "auto", "off"];
  const modeName = (m: ThermostatMode): string => (m === "heat" ? L().heat ?? t`Heat` : m === "cool" ? L().cool ?? t`Cool` : m === "auto" ? L().auto ?? t`Auto` : L().off ?? t`Off`);
  return h("div", { class: () => cx("m-tdial", `is-${action()}`, val(props.disabled) && "is-disabled", val(props.class)) },
    h("span", { class: "m-sr-only", id: labelId }, () => L().label ?? t`Thermostat`),
    dial,
    h("div", { class: "m-tdial-row" },
      h(IconButton, { class: "m-tdial-btn", icon: minus, label: () => L().cooler ?? t`Cooler`, disabled: locked, onClick: () => { set(untrack(target) - step()); commit(); } }),
      h("p", { class: "m-tdial-status", "aria-live": "polite" }, h("span", { class: "m-tdial-dot", "aria-hidden": "true" }), status),
      h(IconButton, { class: "m-tdial-btn", icon: plus, label: () => L().warmer ?? t`Warmer`, disabled: locked, onClick: () => { set(untrack(target) + step()); commit(); } })),
    () => (modes().length ? h(Segmented, { class: "m-tdial-modes", size: "sm" as const, "aria-label": L().mode ?? t`Mode`, value: live(mode), disabled: !!val(props.disabled),
      onChange: (v: ThermostatMode | null) => { if (v) { setMode(v); commit(); } }, get options() { return modes().map((m) => ({ value: m, label: modeName(m) })); } }) : null)) as Element;
}
