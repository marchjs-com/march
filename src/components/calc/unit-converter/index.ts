// UnitConverter (march/calc): an amount in one unit and its value in another, both picked with UnitPicker (symbol or
// name search, metric and imperial side by side), the dimension chosen with a ChoicePicker (length, mass, temperature,
// volume, speed, area, data). The swap button turns the pair around; the result glides to its new value on the motion
// engine. Under it, the amount in every unit of the dimension: pressing a row makes it the target. All conversions are
// UnitPicker's exact factors (`convert`), temperatures by formula.
//
// READ prop value (bind), dimension (bind), from (bind), to (bind), dimensions, system, units, precision, table, labels, motion
// STATE amount, dimension, from, to (local when not bound)
// DERIVE result, the table rows
// COMPOSE NumberInput, UnitPicker, IconButton (swap), ChoicePicker (dimension), ListRow (table rows)
// ANIMATE the result tweens (motion/values tween), the swap icon turns (play)
// FORMAT number (Intl, significant digits)
// EMIT onConvert
// TRANSLATE every text
import "./unit-converter.css";
import { computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { tween } from "../../../motion/values.ts";
import { repeat } from "../../../icons/glyphs/repeat.ts";
import { NumberInput } from "../../forms/number-input/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ListRow } from "../../data/list-row/index.ts";
import { UnitPicker, UNITS, UNIT_DIMENSIONS, convert, counterpart, dimensionName, unitName, unitOf, localeSystem, type Unit, type UnitDimension, type UnitSystem } from "../../app/unit-picker/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts. @tr Kendi metinler. */
export interface UnitConverterLabels {
  amount?: string | undefined;
  from?: string | undefined;
  to?: string | undefined;
  swap?: string | undefined;
  dimension?: string | undefined;
  table?: string | undefined;
  /** The spoken result, e.g. "5 mi = 8.05 km". */
  result?: ((amount: string, from: string, result: string, to: string) => string) | undefined;
}

/** One conversion, as onConvert reports it. @tr onConvert'in bildirdiği bir dönüşüm. */
export interface Conversion { value: number; from: string; to: string; result: number }

export interface UnitConverterProps {
  /** The amount; `bind:value` (default 1). @tr Miktar; `bind:value` (varsayılan 1). */
  value?: MaybeFn<number | null | undefined>;
  /** Writes the amount back (`bind:value`). @tr Miktarı geri yazar (`bind:value`). */
  setValue?: ((v: number) => void) | undefined;
  /** The dimension; `bind:dimension` (default "length"). @tr Boyut; `bind:dimension` (varsayılan "length"). */
  dimension?: MaybeFn<UnitDimension | undefined>;
  /** Writes the dimension back (`bind:dimension`). @tr Boyutu geri yazar (`bind:dimension`). */
  setDimension?: ((v: UnitDimension) => void) | undefined;
  /** The unit converted from (an id: "km"); `bind:from`. @tr Dönüştürülen birim (bir kimlik: "km"); `bind:from`. */
  from?: MaybeFn<string | undefined>;
  /** Writes the source unit back (`bind:from`). @tr Kaynak birimi geri yazar (`bind:from`). */
  setFrom?: ((v: string) => void) | undefined;
  /** The unit converted to; `bind:to`. @tr Dönüştürülen hedef birim; `bind:to`. */
  to?: MaybeFn<string | undefined>;
  /** Writes the target unit back (`bind:to`). @tr Hedef birimi geri yazar (`bind:to`). */
  setTo?: ((v: string) => void) | undefined;
  /** The dimensions offered (default all seven; one hides the picker). @tr Sunulan boyutlar (varsayılan yedisi de; tek boyut seçiciyi gizler). */
  dimensions?: MaybeFn<readonly UnitDimension[] | undefined>;
  /** "both" (default), "auto" (the locale's own system), "metric" or "imperial": the units in the pickers and the table. @tr "both" (varsayılan), "auto" (yerel ayarın sistemi), "metric" ya da "imperial": seçicilerdeki ve tablodaki birimler. */
  system?: MaybeFn<"both" | "auto" | UnitSystem | undefined>;
  /** Your own units (default UnitPicker's UNITS). @tr Kendi birimlerin (varsayılan UnitPicker'ın UNITS listesi). */
  units?: readonly Unit[] | undefined;
  /** Significant digits of the result (default 6). @tr Sonucun anlamlı basamak sayısı (varsayılan 6). */
  precision?: MaybeFn<number | undefined>;
  /** The amount in every unit of the dimension under the result (default true). @tr Sonucun altında, boyutun her birimindeki miktar (varsayılan true). */
  table?: MaybeFn<boolean | undefined>;
  /** Called with every new conversion. @tr Her yeni dönüşümle çağrılır. */
  onConvert?: Handler<[c: Conversion]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: UnitConverterLabels | undefined;
  /** false / "none": the result jumps, the swap icon stays still (reduced motion does the same). @tr false / "none": sonuç atlar, değiştir ikonu durur (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** Format a value with `digits` significant digits in the page's language. @tr Bir değeri sayfanın dilinde `digits` anlamlı basamakla biçimler. */
export function formatMeasure(v: number, digits = 6, loc?: string): string {
  if (!Number.isFinite(v)) return "—";
  const abs = Math.abs(v);
  const o: Intl.NumberFormatOptions = abs !== 0 && (abs >= 1e12 || abs < 1e-6) ? { notation: "scientific", maximumSignificantDigits: digits } : { maximumSignificantDigits: digits };
  return new Intl.NumberFormat(loc ?? untrack(locale), o).format(v);
}

/** `<UnitConverter />`, `<UnitConverter bind:value={$n} dimension="temperature" from="degC" to="degF" />` */
export function UnitConverter(props: UnitConverterProps): Element {
  const L = (): UnitConverterLabels => props.labels ?? {};
  const units = (): readonly Unit[] => props.units ?? UNITS;
  const [amount, setAmount] = model<number | null>(props, 1);
  const [dimension, setDimension] = model<UnitDimension>(props, "length", "dimension");
  const sysOf = (): UnitSystem | null => { const s = val(props.system) ?? "both"; return s === "both" ? null : s === "auto" ? localeSystem(locale()) : s; };
  const inDim = computed(() => units().filter((u) => u.dimension === dimension() && (!sysOf() || !u.system || u.system === sysOf())));
  const firstOf = (d: UnitDimension): string => {
    const own = units().filter((u) => u.dimension === d), sys = localeSystem(untrack(locale));
    return (own.find((u) => u.system === sys && (u.factor ?? 1) === 1) ?? own.find((u) => u.system === sys) ?? own[0])?.id ?? "";
  };
  const [from, setFrom] = model<string>(props, untrack(() => firstOf(dimension())), "from");
  const [to, setTo] = model<string>(props, untrack(() => { const u = unitOf(from(), units()); return (u && counterpart(u, units())?.id) ?? firstOf(dimension()); }), "to");
  // a new dimension brings its own pair (unless the bound units already belong to it)
  let lastDim = untrack(dimension);
  effect(() => {
    const d = dimension();
    if (d === lastDim) return;
    lastDim = d;
    untrack(() => {
      if (unitOf(from(), units())?.dimension !== d) { const f = firstOf(d); setFrom(f); const u = unitOf(f, units()); setTo((u && counterpart(u, units())?.id) ?? f); }
    });
  });

  const result = computed(() => convert(amount() ?? 0, from(), to(), units()));
  const motionOff = (): boolean => still(props.motion);
  const glide = tween(() => (Number.isFinite(result()) ? result() : 0), { duration: 360 });
  const shown = (): number => (motionOff() || !Number.isFinite(result()) ? result() : glide());
  const digits = (): number => Math.max(1, Math.min(21, val(props.precision) ?? 6));
  effect(() => { const r = result(); if (Number.isFinite(r)) { const c = { value: amount() ?? 0, from: from(), to: to(), result: r }; untrack(() => props.onConvert?.(c)); } });

  let swapBtn: Element | null = null;
  const swap = (): void => {
    const a = untrack(from), b = untrack(to), r = untrack(result);
    setFrom(b); setTo(a);
    if (Number.isFinite(r)) setAmount(Number(r.toPrecision(digits())));
    const icon = swapBtn?.querySelector("svg");
    if (icon && !motionOff()) play(icon, { transform: ["rotate(0deg)", "rotate(180deg)"] }, { duration: 320, easing: "out" });
  };
  const sym = (id: string): string => unitOf(id, units())?.symbol ?? id;
  const spoken = (): string => {
    const a = formatMeasure(amount() ?? 0, digits(), locale()), r = formatMeasure(result(), digits(), locale());
    return L().result?.(a, sym(from()), r, sym(to())) ?? `${a} ${sym(from())} = ${r} ${sym(to())}`;
  };
  const dims = (): readonly UnitDimension[] => val(props.dimensions) ?? UNIT_DIMENSIONS;
  const picker = (which: "from" | "to"): unknown => h(UnitPicker, {
    class: `m-uconv-${which}`, value: live(() => (which === "from" ? from() : to())), onChange: (v: string | null) => { if (v) (which === "from" ? setFrom : setTo)(v); },
    get dimension() { return dimension(); }, get system() { return val(props.system) ?? "both"; }, units: props.units, conversions: false,
    "aria-label": which === "from" ? L().from ?? t`From unit` : L().to ?? t`To unit`, get motion() { return still(props.motion) ? false : true; },
  });

  return h("div", { class: () => cx("m-uconv", val(props.class)) },
    () => (dims().length > 1 ? h(ChoicePicker, { class: "m-uconv-dims", "aria-label": L().dimension ?? t`Dimension`, value: live(dimension), onChange: (v: UnitDimension | null) => { if (v) setDimension(v); },
      get options() { return dims().map((d) => ({ value: d, label: dimensionName(d) })); } }) : null),
    h("div", { class: "m-uconv-pair" },
      h("div", { class: "m-uconv-side" },
        h(NumberInput, { class: "m-uconv-amount", value: live(amount), onChange: (v: number | null) => setAmount(v ?? 0), "aria-label": L().amount ?? t`Amount`, decimals: 10, grouping: true }),
        picker("from")),
      (swapBtn = h(IconButton, { class: "m-uconv-swap", icon: repeat, label: () => L().swap ?? t`Swap units`, onClick: swap }) as Element),
      h("div", { class: "m-uconv-side is-result" },
        h("output", { class: "m-uconv-result", "aria-live": "polite", "aria-label": spoken }, () => formatMeasure(shown(), digits(), locale())),
        picker("to"))),
    () => (val(props.table) === false ? null : h("ul", { class: "m-uconv-table", "aria-label": L().table ?? t`In every unit` },
      h(For, { each: () => inDim().filter((u) => u.id !== from()), key: "id", children: (u: () => Unit) =>
        h("li", { class: "m-uconv-item" }, h(ListRow, { class: () => cx("m-uconv-row", u().id === to() && "is-target"), as: "button", size: "sm", active: () => u().id === to(),
          title: () => unitName(u()), trail: () => `${formatMeasure(convert(amount() ?? 0, from(), u().id, units()), digits(), locale())} ${u().symbol}`,
          onClick: () => setTo(u().id) })) })))) as Element;
}
