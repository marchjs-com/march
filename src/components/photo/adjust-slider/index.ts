// AdjustSlider (march/photo): the photo editor's adjustment slider. Folder: src/components/photo/adjust-slider/.
//   <AdjustSlider label="Exposure" bind:value={$ev} min={-5} max={5} step={0.01} unit="EV" onCommit={render} />
// A Slider (forms) with a centred fill from the neutral point, an optional painted track (temperature, tint, hue,
// saturation, light or your own stops), the signed live value (+12, −0.50 EV) and a reset (double-click, Delete,
// the reset button). onChange runs on every move (cheap previews), onCommit once a move is finished: the pointer is
// released or the key comes up (the full-resolution render).
import "./adjust-slider.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, setStyle, type ClassProp, type Handler, type MaybeFn } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { hasPart } from "../../../ui/parts.ts";
import { model, live, formatNumber, type ControlProps } from "../../../forms/util.ts";
import { Slider } from "../../forms/slider/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { refresh } from "../../../icons/glyphs/refresh.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Painted tracks: a preset name or your own CSS colour stops (from the low end to the high end). */
export type AdjustGradient = "temperature" | "tint" | "hue" | "saturation" | "light" | readonly string[];
/** The parts that can be turned off. */
export type AdjustPart = "label" | "value" | "reset";

export interface AdjustSliderProps extends ControlProps<number> {
  /** Smallest value (default −100). @tr En küçük değer (varsayılan −100). */
  min?: MaybeFn<number | undefined>;
  /** Largest value (default 100). @tr En büyük değer (varsayılan 100). */
  max?: MaybeFn<number | undefined>;
  /** Step between values (default 1); it also sets the decimals shown. @tr Değerler arasındaki adım (varsayılan 1); gösterilen ondalıkları da belirler. */
  step?: MaybeFn<number | undefined>;
  /** The neutral value the reset goes back to (default 0, or `min` when 0 is outside the range). @tr Sıfırlamanın döndüğü nötr değer (varsayılan 0; 0 aralık dışındaysa `min`). */
  default?: MaybeFn<number | undefined>;
  /** Fill from the neutral point instead of from the start (default: true when the neutral point lies inside the range). @tr Dolgu baştan değil nötr noktadan başlar (varsayılan: nötr nokta aralığın içindeyse true). */
  centered?: MaybeFn<boolean | undefined>;
  /** The visible name above the track, also the slider's accessible name. @tr Kaydırıcının üstündeki görünür ad; aynı zamanda erişilebilir adı. */
  label?: MaybeFn<string | undefined>;
  /** Unit after the number: "EV", "%", "°", "K"… @tr Sayıdan sonraki birim: "EV", "%", "°", "K"… */
  unit?: MaybeFn<string | undefined>;
  /** Your own value text (shown and spoken), e.g. `(v) => v + " K"`. @tr Kendi değer metniniz (gösterilir ve seslendirilir), ör. `(v) => v + " K"`. */
  format?: ((v: number) => string) | undefined;
  /** A painted track: "temperature", "tint", "hue", "saturation", "light" or your own colour stops. @tr Boyalı iz: "temperature", "tint", "hue", "saturation", "light" ya da kendi renk duraklarınız. */
  gradient?: MaybeFn<AdjustGradient | null | undefined>;
  /** Called once a move is finished (pointer released, key up, reset): the moment for the full-quality render. @tr Bir hareket bitince bir kez çağrılır (işaretçi bırakılınca, tuş kalkınca, sıfırlanınca): tam kaliteli çizimin anı. */
  onCommit?: Handler<[v: number]> | undefined;
  /** `false` turns the fill glide and the value roll off (reduced motion turns them off too). @tr `false` dolgu kaymasını ve değer yuvarlanmasını kapatır (azaltılmış hareket de kapatır). */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts: `reset` is the reset button's name (default "Reset <label>"). @tr Kendi metinleriniz: `reset` sıfırlama düğmesinin adı (varsayılan "<label> sıfırla"). */
  labels?: { reset?: string | undefined } | undefined;
  /** The parts shown: true (default), false, or the ones to keep: "label", "value", "reset". @tr Gösterilen parçalar: true (varsayılan), false ya da tutulacaklar: "label", "value", "reset". */
  parts?: MaybeFn<boolean | readonly AdjustPart[] | undefined>;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const MINUS = "−";
/** Decimals a step needs (0.01 → 2). */
const decimalsOf = (step: number): number => { const s = String(step); const i = s.indexOf("."); return i < 0 ? (/e-(\d+)/.exec(s) ? Number(/e-(\d+)/.exec(s)![1]) : 0) : s.length - i - 1; };

/**
 * The signed value text: +12, −0.50 EV, 35 %, 5500 K. A sign is shown when the range has negative values; a unit made
 * of letters gets a space ("EV", "K"), a symbol does not ("°", "%" in English).
 */
export function formatAdjust(v: number, o: { step?: number | undefined; unit?: string | undefined; signed?: boolean | undefined; locale?: string | undefined } = {}): string {
  const d = decimalsOf(o.step ?? 1);
  const n = Math.abs(v) < 10 ** -(d + 1) ? 0 : v;
  const body = formatNumber(Math.abs(n), o.locale, { decimals: d, minDecimals: d });
  const sign = n < 0 ? MINUS : o.signed && n > 0 ? "+" : "";
  const u = o.unit ?? "";
  return `${sign}${body}${u ? (/^[\p{L}]/u.test(u) ? ` ${u}` : u) : ""}`;
}

/** Adjustment slider: `<AdjustSlider label="Exposure" bind:value={$ev} min={-5} max={5} step={0.01} unit="EV" />`. */
export function AdjustSlider(props: AdjustSliderProps): unknown {
  const id = props.id ?? uid("m-adj");
  const min = (): number => val(props.min) ?? -100;
  const max = (): number => { const m = val(props.max) ?? 100; return m > min() ? m : min() + 1; };
  const step = (): number => val(props.step) ?? 1;
  const neutral = (): number => { const d = val(props.default); return clamp(d ?? (min() <= 0 && max() >= 0 ? 0 : min()), min(), max()); };
  const [get, set] = model<number>(props, untrack(neutral));
  const value = (): number => clamp(Number(get()), min(), max());
  const centered = (): boolean => val(props.centered) ?? (neutral() > min() && neutral() < max());
  const ro = (): boolean => locked(props);
  const quiet = (): boolean => still(props.motion);
  const show = (part: AdjustPart): boolean => hasPart(props.parts, part);

  // the value text: own format, else signed with the unit
  const text = (v: number): string => (props.format ? props.format(v) : formatAdjust(v, { step: step(), unit: val(props.unit), signed: min() < 0, locale: locale() }));
  const shown = computed(() => text(value()));

  // STATE dragging / keyboard: onCommit only when the move ends
  const dragging = signal(false);
  let keyed = false, lastCommit = untrack(value);
  const commit = (v = untrack(value)): void => { if (v === lastCommit) return; lastCommit = v; props.onCommit?.(v); };

  // DERIVE fill: from the neutral point (or the start) to the value, as a compositor transform
  const frac = (v: number): number => (v - min()) / (max() - min());
  const fill = h("span", { class: "m-adj-fill", "aria-hidden": "true" }) as HTMLElement;
  const tick = h("span", { class: "m-adj-tick", "aria-hidden": "true" }) as HTMLElement;
  const ends = computed(() => { const a = centered() ? frac(neutral()) : 0, b = frac(value()); return [Math.min(a, b), Math.abs(b - a)] as const; });
  const transformOf = ([a, b]: readonly [number, number]): string => `translateX(${(a * 100).toFixed(3)}%) scaleX(${b.toFixed(4)})`;
  effect(() => setStyle(fill, { transform: transformOf(ends()) }));
  effect(() => setStyle(tick, { left: `${(frac(neutral()) * 100).toFixed(3)}%`, display: centered() ? null : "none" }));

  const paint = h("span", { class: "m-adj-paint" }, h("span", { class: "m-adj-run" }, fill, tick)) as HTMLElement;
  // the painted track: a preset class or your own stops (a CSS variable, CSSOM)
  const grad = (): AdjustGradient | null => val(props.gradient) ?? null;
  effect(() => { const g = grad(); setStyle(paint, { "--m-adj-grad": Array.isArray(g) && g.length ? `linear-gradient(to right, ${g.join(", ")})` : null }); });

  let valueEl: HTMLElement | null = null;
  // ANIMATE: the fill glides back and the number rolls in (motion engine, light WAAPI path)
  const reset = (): void => {
    if (ro()) return;
    const from = untrack(ends), to = neutral(), before = untrack(value);
    if (before === to) return;
    set(to);
    commit(to);
    if (quiet()) return;
    play(fill, [{ transform: transformOf(from) }, { transform: transformOf(untrack(ends)) }], { duration: 420, easing: "expo" });
    if (valueEl) play(valueEl, [{ transform: `translateY(${before > to ? "-" : ""}70%)`, opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], { duration: 260, easing: "out" });
  };

  const inputId = `${id}-input`;
  const slider = h(Slider, {
    id: inputId, track: paint, showValue: false,
    min: live(min), max: live(max), step: live(step), value: live(value),
    onChange: (v: number) => { if (!ro()) set(v); },
    onCommit: (v: number) => { if (!keyed) commit(v); },
    valueText: (v: number) => text(v),
    disabled: live(() => props.disabled), readonly: live(() => props.readonly),
    "aria-label": live(() => props["aria-label"] ?? props.ariaLabel ?? (show("label") ? null : val(props.label)) ?? null),
    describedby: live(() => props.describedby ?? null), labelledby: live(() => props.labelledby ?? null),
    invalid: live(() => props.invalid), name: props.name, onBlur: props.onBlur, onFocus: props.onFocus,
  });

  const resetName = (): string => props.labels?.reset ?? (val(props.label) ? t`Reset ${val(props.label)}` : t`Reset`);
  const changed = (): boolean => value() !== neutral();
  const head = show("label") || show("value") || show("reset")
    ? h("div", { class: "m-adj-head" },
      show("label") && val(props.label) != null ? h("label", { class: "m-adj-label", for: inputId, onDblClick: reset }, () => val(props.label)) : h("span", { class: "m-adj-label" }),
      show("value") && h("span", { class: "m-adj-value-box", "aria-hidden": "true" },
        h("span", { class: "m-adj-value", ref: (el: HTMLElement) => { valueEl = el; } }, shown)),
      show("reset") && h(IconButton, {
        class: () => cx("m-adj-reset", !changed() && "is-idle"), icon: glyph(refresh), size: "xs", label: resetName,
        disabled: () => ro() || !changed(), onClick: reset,
      }))
    : null;

  return h("div", {
    class: () => cx("m-adj", centered() && "is-centered", grad() && "has-gradient", typeof grad() === "string" && `m-adj-g-${grad()}`, dragging() && "is-dragging", changed() && "is-changed", ro() && "is-locked", quiet() && "is-still", val(props.class)),
    "data-m-adj": "",
    onPointerDown: (e: PointerEvent) => { if ((e.target as Element).closest?.(".m-slider-rail")) { keyed = false; dragging.set(true); } },
    onPointerUp: () => { dragging.set(false); commit(); },
    onPointerCancel: () => { dragging.set(false); commit(); },
    onDblClick: (e: MouseEvent) => { if ((e.target as Element).closest?.(".m-slider-rail")) reset(); },
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.target as Element).id !== inputId) return;
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); reset(); return; }
      if (/^(Arrow|Page|Home|End)/.test(e.key)) keyed = true;
    },
    onKeyUp: (e: KeyboardEvent) => { if (keyed && (e.target as Element).id === inputId) { keyed = false; commit(); } },
  }, head, slider);
}
