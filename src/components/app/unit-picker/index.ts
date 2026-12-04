// UnitPicker (march/app): pick a unit of measure — length, mass, temperature, volume, speed, area, data — by its
// symbol or its name ("km", "Kilometre", "kilometre"), metric and imperial side by side or one of them (the locale's
// own system first: imperial in the United States, metric elsewhere). Each row shows what the unit is in the other
// system ("1 mi ≈ 1.61 km"), and with an `amount` the button tells it converted ("5 mi ≈ 8.05 km"). CurrencyPicker is
// the same picker for currencies: names and symbols from Intl (no table ships), the visitor's recent picks on top.
// A button that opens a Popover (SearchBox + OptionList) or the list inline; the symbol rolls to the new one.
//   <UnitPicker bind:value={$unit} dimension="length" amount={$distance} />
//   <CurrencyPicker bind:value={$currency} />
import "./unit-picker.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { cx, uid, val, type ClassProp, type MaybeFn } from "../../../ui/util.ts";
import type { Handler } from "../../../core/util.ts";
import { model, ctl, live, type ControlProps } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { rank } from "../../../ui/fold.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { persisted } from "../../../managers/storage/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Popover } from "../../overlays/popover/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { OptionList, type OptionItem } from "../../forms/option-list/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { chevronsUpDown } from "../../../icons/glyphs/chevronsUpDown.ts";
import { UNITS, UNIT_DIMENSIONS, dimensionName, unitName, unitOf, convert, counterpart, localeSystem, type Unit, type UnitDimension, type UnitSystem } from "./units.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { UNITS, UNIT_DIMENSIONS, dimensionName, unitName, unitOf, convert, counterpart, localeSystem, type Unit, type UnitDimension, type UnitSystem };

/** Texts of UnitPicker and CurrencyPicker; every one is optional. */
export interface UnitPickerLabels {
  title?: string; search?: string; empty?: string; choose?: string; recent?: string; all?: string;
  metric?: string; imperial?: string; both?: string; system?: string;
  /** Accessible name of the button: `(name) => "Unit: Kilometre"`. */
  button?: (name: string) => string;
}

/** What both pickers share. */
interface PickerBase extends ControlProps<string | null> {
  /** "button" (default: a button that opens the list) or "inline" (the list itself). @tr "button" (varsayılan: listeyi açan düğme) ya da "inline" (listenin kendisi). */
  view?: "button" | "inline" | undefined;
  /** The search field: true, false or "auto" (default: from 9 entries). @tr Arama alanı: true, false ya da "auto" (varsayılan: 9 girdiden itibaren). */
  search?: boolean | "auto" | undefined;
  /** Close the popover after a pick (default true). @tr Seçimden sonra açılır pencereyi kapat (varsayılan true). */
  closeOnPick?: boolean | undefined;
  /** Where the popover opens (default "bottom-start"). @tr Açılır pencerenin açıldığı yer (varsayılan "bottom-start"). */
  placement?: "bottom-start" | "bottom" | "bottom-end" | "top-start" | "top" | "top-end" | undefined;
  /** Button size. @tr Düğme boyutu. */
  size?: "sm" | "md" | "lg" | undefined;
  /** Movement: true (default: the popover scales in, the symbol rolls to the new one), "fade" / "rise", or false. @tr Hareket: true (varsayılan: açılır pencere ölçeklenerek açılır, sembol yenisine yuvarlanır), "fade" / "rise" ya da false. */
  motion?: boolean | "scale" | "fade" | "rise" | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: UnitPickerLabels | undefined;
  /** Open state of the popover (yours): a value or an accessor. @tr Açılır pencerenin açık durumu (senin): bir değer ya da erişimci. */
  open?: MaybeFn<boolean | undefined>;
  /** Called when the popover opens or closes. @tr Açılır pencere açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

export interface UnitPickerProps extends PickerBase {
  /** The dimensions offered: one ("length") or several (default: all seven). @tr Sunulan boyutlar: bir tane ("length") ya da birkaç (varsayılan: yedisi de). */
  dimension?: UnitDimension | readonly UnitDimension[] | undefined;
  /** Which system: "both" (default, the locale's own first), "metric", "imperial", or "auto" (the locale's own only); a switch lets the user change it. @tr Hangi sistem: "both" (varsayılan, yerel ayarınki önce), "metric", "imperial" ya da "auto" (yalnız yerel ayarınki); kullanıcı bir anahtarla değiştirebilir. */
  system?: "both" | "auto" | UnitSystem | undefined;
  /** Show the metric / imperial switch over the list (default true when both systems are offered). @tr Listenin üstünde metrik / emperyal anahtarını göster (varsayılan: iki sistem de sunuluyorsa true). */
  systemSwitch?: boolean | undefined;
  /** An amount in the picked unit: the button tells it in the other system too ("5 mi ≈ 8.05 km"). @tr Seçilen birimde bir miktar: düğme onu diğer sistemde de söyler ("5 mi ≈ 8,05 km"). */
  amount?: number | (() => number | null | undefined) | null | undefined;
  /** Each row shows the unit in the other system ("≈ 1.61 km"; default true). @tr Her satır birimi diğer sistemde gösterir ("≈ 1,61 km"; varsayılan true). */
  conversions?: boolean | undefined;
  /** Your own units (default UNITS: 47 units, exact factors). @tr Kendi birimlerin (varsayılan UNITS: 47 birim, kesin çarpanlar). */
  units?: readonly Unit[] | undefined;
  /** Every pick, with the unit. @tr Her seçimde birimle çağrılır. */
  onPick?: Handler<[unit: Unit]> | undefined;
}

export interface CurrencyPickerProps extends PickerBase {
  /** The currency codes offered (ISO 4217: "TRY", "EUR"); default a list of widely used ones. @tr Sunulan para birimi kodları (ISO 4217: "TRY", "EUR"); varsayılan yaygın olanların listesi. */
  currencies?: readonly string[] | undefined;
  /** Recent picks kept in their own group on top (default 3; 0: none, nothing is remembered). @tr Üstte kendi grubunda tutulan son seçimler (varsayılan 3; 0: yok, hiçbir şey hatırlanmaz). */
  recent?: number | undefined;
  /** An amount: the button shows it formatted in the picked currency ("₺1.250,00"). @tr Bir miktar: düğme onu seçilen para biriminde biçimlenmiş gösterir ("₺1.250,00"). */
  amount?: number | (() => number | null | undefined) | null | undefined;
  /** Every pick, with the code, its name and its symbol. @tr Her seçimde kodu, adı ve sembolüyle çağrılır. */
  onPick?: Handler<[currency: CurrencyInfo]> | undefined;
}

/** A currency as CurrencyPicker shows it. */
export interface CurrencyInfo { code: string; name: string; symbol: string }

/** Currencies offered when none are given (prop-replaceable). */
export const DEFAULT_CURRENCIES: readonly string[] = [
  "TRY", "EUR", "USD", "GBP", "CHF", "JPY", "CNY", "INR", "RUB", "AED", "SAR", "QAR", "KWD", "AZN", "KZT", "GEL", "UAH", "PLN",
  "SEK", "NOK", "DKK", "CZK", "HUF", "RON", "BGN", "CAD", "AUD", "NZD", "BRL", "MXN", "ZAR", "EGP", "KRW", "SGD", "HKD", "IDR",
];

const fmt = new Map<string, Intl.NumberFormat>();
const numberIn = (loc: string, digits: number): Intl.NumberFormat => {
  const k = `${loc}|${digits}`;
  let f = fmt.get(k);
  if (!f) { f = new Intl.NumberFormat(loc, { maximumFractionDigits: digits }); fmt.set(k, f); }
  return f;
};
/** A converted number, short: 3 significant digits for small values, whole numbers past 1000. */
const short = (n: number, loc: string): string => numberIn(loc, Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 1 ? 2 : 4).format(n);

const currencyNames = new Map<string, Intl.DisplayNames | null>();
/** A currency's name in `loc` and its narrow symbol ("Turkish Lira", "₺"). */
export function currencyInfo(code: string, loc: string = untrack(locale)): CurrencyInfo {
  if (!currencyNames.has(loc)) { try { currencyNames.set(loc, new Intl.DisplayNames([loc], { type: "currency" })); } catch { currencyNames.set(loc, null); } }
  let name = code, symbol = code;
  try { name = currencyNames.get(loc)?.of(code) ?? code; } catch { /* unknown code */ }
  try { symbol = new Intl.NumberFormat(loc, { style: "currency", currency: code, currencyDisplay: "narrowSymbol" }).formatToParts(0).find((p) => p.type === "currency")?.value ?? code; } catch { /* unknown code */ }
  return { code, name: name.charAt(0).toLocaleUpperCase(loc) + name.slice(1), symbol };
}

interface ShellOptions {
  items: (query: string) => OptionItem<string>[];
  head?: (() => unknown) | undefined;
  count: () => number;
  trigger: () => unknown;
  sign: () => string;
  name: () => string | undefined;
  pick: (value: string) => void;
  kind: "unit" | "currency";
}

// the shared picker: a button and a Popover, or the list inline; search, keys and the rolling sign
function shell(props: PickerBase, get: () => string | null, o: ShellOptions): unknown {
  const c = ctl(props);
  const ro = (): boolean => locked(props);
  const L = (): UnitPickerLabels => props.labels ?? {};
  const view = untrack(() => props.view ?? "button");
  const quiet = (): boolean => props.motion === false || still(undefined);
  const query = signal(""), active = signal(-1), isOpen = signal(false);
  const listId = uid("m-unitpick-list");
  let field: HTMLInputElement | null = null;
  const title = (): string => L().title ?? (o.kind === "unit" ? t`Unit` : t`Currency`);
  const showSearch = (): boolean => (props.search === "auto" || props.search == null ? o.count() > 8 : props.search);
  const items = computed(() => o.items(query().trim()));
  effect(() => { query(); active.set(untrack(query) ? 0 : -1); });

  const choose = (v: string): void => {
    if (ro()) return;
    o.pick(v);
    if (view !== "inline" && props.closeOnPick !== false) setOpen(false, true);
  };
  const panel = (): unknown => h("div", { class: () => cx("m-unitpick-panel", `m-unitpick-in-${view}`) },
    o.head ? o.head() : null,
    () => (showSearch() ? h(SearchBox, {
      class: "m-unitpick-search", value: query, debounce: 0, size: "sm", controls: listId,
      placeholder: L().search ?? (o.kind === "unit" ? t`Search units…` : t`Search currencies…`), label: L().search ?? (o.kind === "unit" ? t`Search units` : t`Search currencies`),
      inputRef: (el: HTMLInputElement) => { field = el; el.setAttribute("data-autofocus", ""); },
    }) : null),
    () => {
      const keyed = showSearch();
      return h(OptionList<string>, {
        id: listId, class: "m-unitpick-list", options: () => items(), value: live(get), onPick: (v: string) => choose(v), overflow: "ellipsis",
        label: title, active, keysFrom: keyed ? () => field : undefined, empty: () => L().empty ?? t`Nothing matches`,
      });
    });

  if (view === "inline") {
    return h("div", { class: () => cx("m-unitpick", "m-unitpick-inline", ro() && "is-readonly", val(props.class)), role: "group", "aria-label": () => c["aria-label"]() ?? title() }, panel());
  }
  effect(() => { const v = val(props.open); if (v != null) isOpen.set(v); });
  function setOpen(v: boolean, refocus = false): void {
    if (v === isOpen.peek() || (v && ro())) return;
    isOpen.set(v);
    props.onOpenChange?.(v);
    if (!v) { query.set(""); active.set(-1); if (refocus) trigger.focus(); }
  }
  const signEl = h("span", { class: "m-unitpick-sign" }, () => o.sign()) as HTMLElement;
  let first = true;
  effect(() => {
    get();
    if (first) { first = false; return; }
    if (!quiet()) untrack(() => play(signEl, [{ transform: "translateY(70%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "back" }));
  });
  const trigger = h(Button, {
    id: c.id, class: "m-unitpick-trigger", variant: "secondary", size: props.size, iconEnd: chevronsUpDown, disabled: live(() => !!props.disabled),
    "aria-label": () => c["aria-label"]() ?? (L().button ?? ((n: string) => t`${title()}: ${n}`))(o.name() ?? L().choose ?? t`Choose`),
    "aria-describedby": c["aria-describedby"], onBlur: props.onBlur, onFocus: props.onFocus,
  }, signEl, o.trigger()) as HTMLElement;
  const entrance = (): "scale" | "fade" | "rise" | "none" => (props.motion === false ? "none" : typeof props.motion === "string" ? props.motion : "scale");
  return h(Popover, {
    class: () => cx("m-unitpick", val(props.class)), trigger, open: live(() => isOpen()), onOpenChange: (v: boolean) => setOpen(v),
    placement: props.placement ?? "bottom-start", motion: entrance(), flush: true, panelClass: "m-unitpick-pop", label: title,
    children: () => panel(),
  });
}

const amountOf = (a: UnitPickerProps["amount"]): number | null => { const v = typeof a === "function" ? a() : a; return v == null || !Number.isFinite(v) ? null : v; };

/** Unit picker: `<UnitPicker bind:value={$unit} dimension="length" />`; the value is the unit's id ("km", "degF"). */
export function UnitPicker(props: UnitPickerProps): unknown {
  const [get, set] = model<string | null>(props, null);
  const L = (): UnitPickerLabels => props.labels ?? {};
  const all = (): readonly Unit[] => props.units ?? UNITS;
  const dims = (): readonly UnitDimension[] => { const d = props.dimension; return d == null ? UNIT_DIMENSIONS : typeof d === "string" ? [d] : d; };
  const own = localeSystem(untrack(locale));
  const startSystem = untrack(() => (props.system === "auto" ? own : props.system === "metric" || props.system === "imperial" ? props.system : "both"));
  const system = signal<"both" | UnitSystem>(startSystem);
  const order = (s: Unit["system"]): number => (s === own ? 0 : s ? 1 : 2);
  const offered = computed(() => all().filter((u) => dims().includes(u.dimension)));
  const shown = (): Unit[] => offered().filter((u) => system() === "both" || !u.system || u.system === system());
  const current = (): Unit | undefined => unitOf(get(), all());
  const loc = (): string => locale();
  const otherLine = (u: Unit, n = 1): string | undefined => {
    const o = counterpart(u, all());
    if (!o) return undefined;
    return `${short(n, loc())} ${u.symbol} ≈ ${short(convert(n, u, o, all()), loc())} ${o.symbol}`;
  };

  const items = (q: string): OptionItem<string>[] => {
    loc();
    const list = shown();
    const item = (u: Unit, group?: string): OptionItem<string> => ({
      value: u.id, group,
      label: h("span", { class: "m-unitpick-name" }, unitName(u)),
      hint: props.conversions === false ? undefined : otherLine(u),
      trailing: h("span", { class: "m-unitpick-symbol", "aria-hidden": "true" }, u.symbol),
    });
    if (q) return rank(q, list, (u) => ({ title: unitName(u), keywords: [u.symbol, u.id, u.name, dimensionName(u.dimension)] })).map((r) => item(r.item));
    const grouped = dims().length > 1;
    return dims().flatMap((d) => list.filter((u) => u.dimension === d).sort((a, b) => order(a.system) - order(b.system)).map((u) => item(u, grouped ? dimensionName(d) : undefined)));
  };
  const systems = new Set(offered().map((u) => u.system).filter(Boolean));
  const switchOn = props.systemSwitch ?? (systems.size > 1 && props.system !== "auto");
  const head = switchOn ? (): unknown => h("div", { class: "m-unitpick-head" }, h(Segmented, {
    class: "m-unitpick-system", size: "sm" as const, ariaLabel: L().system ?? t`Measuring system`, value: system,
    get options() { return [{ value: "both", label: L().both ?? t`All` }, { value: "metric", label: L().metric ?? t`Metric` }, { value: "imperial", label: L().imperial ?? t`Imperial` }]; },
  })) : undefined;

  const amountLine = (): unknown => {
    const u = current(), n = amountOf(props.amount);
    if (!u || n == null) return null;
    return h("span", { class: "m-unitpick-amount" }, otherLine(u, n) ?? `${short(n, loc())} ${u.symbol}`);
  };
  return shell(props, get, {
    kind: "unit", items, head, count: () => shown().length,
    sign: () => current()?.symbol ?? "—", name: () => { const u = current(); return u ? unitName(u) : undefined; },
    trigger: () => [h("span", { class: "m-unitpick-label" }, () => { const u = current(); return u ? unitName(u) : L().choose ?? t`Choose a unit`; }), amountLine],
    pick: (v) => {
      if (untrack(get) !== v) set(v);
      const u = unitOf(v, untrack(all));
      if (u) props.onPick?.(u);
    },
  });
}

/** Currency picker: `<CurrencyPicker bind:value={$code} />`; the value is the ISO 4217 code ("TRY"). */
export function CurrencyPicker(props: CurrencyPickerProps): unknown {
  const [get, set] = model<string | null>(props, null);
  const L = (): UnitPickerLabels => props.labels ?? {};
  const keep = props.recent ?? 3;
  const recent = keep > 0 ? persisted<string[]>("march-currency.recent", []) : signal<string[]>([]);
  const codes = (): readonly string[] => props.currencies ?? DEFAULT_CURRENCIES;
  const infos = computed(() => { const l = locale(); return codes().map((c) => currencyInfo(c, l)); });
  const current = (): CurrencyInfo | undefined => { const g = get(); return g ? infos().find((x) => x.code === g) ?? currencyInfo(g, locale()) : undefined; };
  const items = (q: string): OptionItem<string>[] => {
    const all = infos();
    const item = (x: CurrencyInfo, group?: string): OptionItem<string> => ({
      value: x.code, group, label: h("span", { class: "m-unitpick-name" }, x.name), hint: x.symbol !== x.code ? x.symbol : undefined,
      trailing: h("span", { class: "m-unitpick-symbol", "aria-hidden": "true" }, x.code),
    });
    if (q) return rank(q, all, (x) => ({ title: x.name, keywords: [x.code, x.symbol, currencyInfo(x.code, "en").name] })).map((r) => item(r.item));
    const top = keep > 0 ? recent().slice(0, keep).map((c) => all.find((x) => x.code === c)).filter((x): x is CurrencyInfo => !!x) : [];
    const rest = all.filter((x) => !top.includes(x));
    return [...top.map((x) => item(x, L().recent ?? t`Recent`)), ...rest.map((x) => item(x, top.length ? L().all ?? t`All currencies` : undefined))];
  };
  const amountLine = (): unknown => {
    const x = current(), n = amountOf(props.amount);
    if (!x || n == null) return null;
    let text = `${n} ${x.code}`;
    try { text = new Intl.NumberFormat(locale(), { style: "currency", currency: x.code }).format(n); } catch { /* unknown code */ }
    return h("span", { class: "m-unitpick-amount" }, text);
  };
  return shell(props, get, {
    kind: "currency", items, count: () => codes().length,
    sign: () => current()?.symbol ?? "¤", name: () => current()?.name,
    trigger: () => [h("span", { class: "m-unitpick-label" }, () => current()?.code ?? L().choose ?? t`Choose a currency`), amountLine],
    pick: (v) => {
      if (keep > 0) recent.set([v, ...recent.peek().filter((x) => x !== v)].slice(0, 8));
      if (untrack(get) !== v) set(v);
      props.onPick?.(currencyInfo(v, untrack(locale)));
    },
  });
}
