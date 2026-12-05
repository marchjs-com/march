// TimeZonePicker (march/time): choose an IANA time zone. A Combobox over every zone Intl knows, grouped by region, each
// row with its city, country (and flag), current UTC offset and the local time now; recent picks come first. The search
// finds a city, a country ("Almanya", "Brazil"), an abbreviation (CET, PST, TRT) or an offset ("+3", "GMT+3",
// "-03:30"). "Detect" takes the device's zone (Intl resolvedOptions). The zone arithmetic is TimeZoneConverter's
// (../time-zone-converter/tz.ts: offsets, cities, summer time from Intl alone); the country and abbreviation table is
// loaded the first time the picker is used, and the zone list is built then too, never on the first screen.
import "./time-zone-picker.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { model, cx, live, type ControlProps, type Option } from "../../../forms/util.ts";
import { later, load, save, type Handler } from "../../../core/util.ts";
import { dateFormat as dtf } from "../../../core/date.ts";
import { locked } from "../../../ui/behave.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Combobox } from "../../forms/combobox/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import type { IconProp } from "../../../icons/types.ts";
import { zoneOffset, isZone, allZones, cityOf, regionOf, formatOffset } from "../time-zone-converter/tz.ts";
import cities from "../time-zone-converter/tr.ts";
import tr from "./tr.ts";

// city names in Turkish are TimeZoneConverter's table (one list for both)
messages("tr", cities);
messages("tr", tr);

/** One row of the list (an Option of the Combobox with the zone's facts). */
export interface ZoneOption extends Option {
  value: string;
  /** The city ("İstanbul"). */
  label: string;
  /** Every searchable word: country names, code, abbreviations, offsets, the id. */
  hint: string;
  /** The region group ("Europe", "Recent"…), translated. */
  group: string;
  /** Country name in the locale ("" while unknown). */
  country: string;
  /** Flag emoji of the country ("" while unknown). */
  flag: string;
  /** Minutes ahead of UTC now. */
  offset: number;
  /** "UTC+3". */
  offsetText: string;
  /** Local time now ("14:05"). */
  time: string;
  /** Among the recent picks. */
  recent: boolean;
}

/** Texts of a TimeZonePicker (translated defaults). */
export interface TimeZonePickerLabels {
  /** Placeholder and name of the search (default "Search a city, country or UTC offset"). */
  placeholder?: string | undefined;
  /** The detect button (default "Use my time zone"). */
  detect?: string | undefined;
  /** Heading of the recent picks (default "Recent"). */
  recent?: string | undefined;
  /** Heading of the zones of no region, such as UTC (default "Other"). */
  other?: string | undefined;
  /** The list when nothing matches (default "No time zone found"). */
  noResults?: string | undefined;
}

export interface TimeZonePickerProps extends ControlProps<string | null> {
  /** Locale of names, countries and times (default: the app locale). @tr Adların, ülkelerin ve saatlerin dili (varsayılan: uygulamanın dili). */
  locale?: string | undefined;
  /** The clock: `() => epoch ms or Date` (default now): offsets and local times are read at this instant. Tests give a fixed date. @tr Saat: `() => epoch ms ya da Date` (varsayılan şimdi): farklar ve yerel saatler bu anda okunur. Testler sabit bir tarih verir. */
  now?: (() => number | Date) | undefined;
  /** 12-hour times (default: from the locale). @tr 12 saatlik saatler (varsayılan: dile göre). */
  hour12?: boolean | undefined;
  /** Only these zones (IANA ids; default every zone Intl knows, and UTC). @tr Yalnız bu dilimler (IANA kimlikleri; varsayılan: Intl'in bildiği her dilim ve UTC). */
  zones?: readonly string[] | undefined;
  /** Recent picks to start with (default: the remembered ones). @tr Başlangıçtaki son seçimler (varsayılan: hatırlananlar). */
  recent?: readonly string[] | undefined;
  /** How many recent picks are kept on top (default 4; 0 turns them off). @tr Üstte tutulan son seçim sayısı (varsayılan 4; 0 kapatır). */
  maxRecent?: number | undefined;
  /** Storage key under which the recent picks are remembered on this device (default "m.time-zone-picker"); `false` keeps them in memory. @tr Son seçimlerin bu cihazda saklandığı anahtar (varsayılan "m.time-zone-picker"); `false` yalnız bellekte tutar. */
  remember?: string | false | undefined;
  /** The "Detect" button: `false` hides it; a function returns the zone to use (default: the device's, from Intl). @tr "Bul" düğmesi: `false` gizler; işlev kullanılacak dilimi döndürür (varsayılan: cihazınki, Intl'den). */
  detect?: boolean | (() => string | null | undefined) | undefined;
  /** Icon of the detect button (default a map pin). @tr Bul düğmesinin ikonu (varsayılan harita iğnesi). */
  detectIcon?: IconProp;
  /** Country flags at the start of the rows (default true). @tr Satır başında ülke bayrakları (varsayılan true). */
  flags?: boolean | undefined;
  /** The current offset and local time at the end of the field (default true). @tr Alanın sonunda şimdiki fark ve yerel saat (varsayılan true). */
  showNow?: boolean | undefined;
  /** The name of a zone (default: its city, translated where March knows the name). @tr Bir dilimin adı (varsayılan: şehri; March adını biliyorsa çevrilir). */
  cityName?: ((zone: string) => string) | undefined;
  /** Draws a row instead of the default: `(option) => node`. @tr Varsayılan yerine bir satırı çizer: `(option) => node`. */
  renderZone?: ((option: ZoneOption) => unknown) | undefined;
  /** Placeholder of the search (default "Search a city, country or UTC offset"). @tr Aramanın yer tutucusu (varsayılan "Şehir, ülke ya da UTC farkı ara"). */
  placeholder?: string | undefined;
  /** Texts (translated defaults). @tr Metinler (varsayılanlar çevrilir). */
  labels?: TimeZonePickerLabels | undefined;
  /** Called with the zone when one is chosen (from the list or Detect). @tr Bir dilim seçilince (listeden ya da Bul ile) çağrılır. */
  onPick?: Handler<[zone: string]> | undefined;
}

const REGIONS = ["Europe", "Asia", "America", "Africa", "Australia", "Pacific", "Atlantic", "Indian", "Antarctica", "Arctic", ""];
const MINUTE = 60000;
const toMs = (x: number | Date): number => (x instanceof Date ? x.getTime() : x);
const flagOf = (cc: string): string => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "");
// every way an offset is typed: "utc+3 gmt+3 +3 +03 +03:00 +0300" (ASCII minus too)
const offsetWords = (min: number): string => {
  if (!min) return "utc gmt +0 utc+0 gmt+0 z";
  const s = min < 0 ? "-" : "+", a = Math.abs(min), hh = Math.floor(a / 60), mm = a % 60, m2 = String(mm).padStart(2, "0"), h2 = String(hh).padStart(2, "0");
  const short = mm ? `${hh}:${m2}` : `${hh}`;
  return `utc${s}${short} gmt${s}${short} ${s}${short} ${s}${h2} ${s}${h2}:${m2} ${s}${h2}${m2}`;
};

let search: typeof import("./zone-search.ts") | null = null;
const loadSearch = (): Promise<typeof import("./zone-search.ts")> => import("./zone-search.ts").then((m) => (search = m));

/** The rows for a list of zones at an instant: recent ones first, then by region and city (exported for tests and own lists). */
export function zoneOptions(o: {
  zones: readonly string[]; recent?: readonly string[]; ms: number; locale: string; hour12?: boolean | undefined;
  cityName?: ((zone: string) => string) | undefined; withCountries?: boolean | undefined;
  /** Group headings (default "Recent" / "Other", translated). */
  recentName?: string | undefined; otherName?: string | undefined;
}): ZoneOption[] {
  const l = o.locale, name = o.cityName ?? ((z: string) => t(cityOf(z)));
  const countries = o.withCountries !== false && search ? search.zoneCountries() : null, abbr = search ? search.zoneAbbreviations() : null;
  let local: Intl.DisplayNames | null = null, english: Intl.DisplayNames | null = null;
  try { local = new Intl.DisplayNames(l, { type: "region" }); english = new Intl.DisplayNames("en", { type: "region" }); } catch { /* old engine */ }
  const time = dtf(l, { hour: "2-digit", minute: "2-digit", ...(o.hour12 != null ? { hour12: o.hour12 } : null) });
  const recent = (o.recent ?? []).filter((z) => o.zones.includes(z));
  const other = o.otherName ?? t`Other`, recentName = o.recentName ?? t`Recent`;
  const row = (z: string, isRecent: boolean): ZoneOption => {
    const off = zoneOffset(z, o.ms), cc = countries?.get(z) ?? "", region = regionOf(z);
    const country = cc ? local?.of(cc) ?? cc : "", en = cc ? english?.of(cc) ?? "" : "";
    const city = name(z);
    return {
      value: z, label: city, group: isRecent ? recentName : region ? t(region) : other, country, flag: flagOf(cc), offset: off,
      offsetText: formatOffset(off), time: time.format(o.ms + off * MINUTE), recent: isRecent,
      hint: [cityOf(z), country, en, cc, abbr?.get(z) ?? "", offsetWords(off), z.replace(/_/g, " ")].join(" "),
    };
  };
  const coll = new Intl.Collator(l);
  const rest = o.zones.filter((z) => !recent.includes(z)).map((z) => row(z, false));
  const rank = (z: string): number => { const i = REGIONS.indexOf(regionOf(z)); return i < 0 ? REGIONS.length : i; };
  rest.sort((a, b) => rank(a.value) - rank(b.value) || coll.compare(a.label, b.label));
  return [...recent.map((z) => row(z, true)), ...rest];
}

/**
 * `<TimeZonePicker bind:value={$zone} />` — a searchable list of every time zone with its offset and local time;
 * recent picks on top, Detect for the device's own zone.
 */
export function TimeZonePicker(props: TimeZonePickerProps): Element {
  const [get, set] = model<string | null>(props, null);
  const loc = (): string => props.locale ?? locale();
  const key = props.remember === false ? null : props.remember ?? "m.time-zone-picker";
  const max = (): number => Math.max(0, props.maxRecent ?? 4);
  const recent = signal<string[]>(((props.recent ?? (key ? load<string[]>(key, []) : [])) as string[]).filter(isZone).slice(0, untrack(max)));
  const tick = signal(0);
  const nowMs = (): number => { tick(); return toMs(props.now ? props.now() : Date.now()); };
  // the list is built the first time the picker is used (focus or pointer), with the search table loaded beside it
  const warm = signal(false), loaded = signal(false);
  const wake = (): void => {
    if (warm.peek()) return;
    warm.set(true);
    if (!search) void loadSearch().then(() => loaded.set(true), () => {}); else loaded.set(true);
  };
  const zones = computed((): string[] => { const z = props.zones ? [...props.zones] : allZones(); if (!props.zones && !z.includes("UTC")) z.unshift("UTC"); return z.filter(isZone); });
  const options = computed((): ZoneOption[] => {
    if (!warm()) return [];
    loaded();
    return zoneOptions({ zones: zones(), recent: max() ? recent() : [], ms: nowMs(), locale: loc(), hour12: props.hour12, cityName: props.cityName,
      recentName: props.labels?.recent, otherName: props.labels?.other });
  });
  // the clock: the local times move on once a minute (on the minute)
  effect(() => {
    nowMs();
    const id = later(() => tick.set(tick.peek() + 1), MINUTE - (Date.now() % MINUTE) + 50);
    onCleanup(() => clearTimeout(id));
  });

  const name = (z: string): string => (props.cityName ? props.cityName(z) : t(cityOf(z)));
  const choose = (z: string): void => {
    if (!isZone(z) || locked(props)) return;
    set(z);
    if (max()) {
      const next = [z, ...recent.peek().filter((x) => x !== z)].slice(0, max());
      recent.set(next);
      if (key) save(key, next);
    }
    props.onPick?.(z);
  };
  const detect = (): void => {
    const d = props.detect;
    let z: string | null | undefined;
    if (typeof d === "function") z = d();
    else { try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { z = null; } }
    if (z) choose(z);
  };
  const L = (k: keyof TimeZonePickerLabels, d: () => string): string => props.labels?.[k] ?? d();
  const placeholder = (): string => props.placeholder ?? L("placeholder", () => t`Search a city, country or UTC offset`);

  const row = (o: Option): unknown => {
    const z = o as ZoneOption;
    if (props.renderZone) return props.renderZone(z);
    return h("span", { class: "m-tzp-opt" },
      props.flags !== false ? h("span", { class: "m-tzp-flag", "aria-hidden": "true" }, z.flag) : null,
      h("span", { class: "m-tzp-name" }, h("span", { class: "m-tzp-city" }, z.label), z.country ? h("span", { class: "m-tzp-country" }, z.country) : null),
      h("span", { class: "m-tzp-off" }, z.offsetText),
      h("span", { class: "m-tzp-time" }, z.time));
  };
  // the chosen zone's offset and time now, at the end of the field
  const nowText = (): string => {
    const z = get();
    if (!z || !isZone(z)) return "";
    const ms = nowMs(), off = zoneOffset(z, ms);
    return `${formatOffset(off)} · ${dtf(loc(), { hour: "2-digit", minute: "2-digit", ...(props.hour12 != null ? { hour12: props.hour12 } : null) }).format(ms + off * MINUTE)}`;
  };
  return h("div", {
    class: () => cx("m-tzp", props.disabled && "is-disabled", props.class), onFocusIn: wake, onPointerEnter: wake,
  },
  h("div", { class: "m-tzp-field" },
    h(Combobox<string>, {
      id: props.id, name: props.name, onBlur: props.onBlur, onFocus: props.onFocus,
      // live: a Field or the app may change these after the picker is drawn
      get disabled() { return props.disabled; }, get readonly() { return props.readonly; }, get required() { return props.required; },
      get invalid() { return props.invalid; }, get describedby() { return props.describedby; }, get labelledby() { return props.labelledby; },
      get "aria-label"() { return props["aria-label"] ?? props.ariaLabel ?? placeholder(); },
      get placeholder() { return placeholder(); },
      class: "m-tzp-search", value: live(() => get()), setValue: (v: unknown) => { if (v == null) set(null); }, options, limit: 1000,
      labelOf: name, renderOption: row,
      labels: { noResults: () => L("noResults", () => t`No time zone found`) },
      onSelect: (o: Option) => choose(String(o.value)),
    }),
    props.showNow === false ? null : h("span", { class: "m-tzp-now", "aria-hidden": "true" }, nowText)),
  props.detect === false ? null : h(IconButton, {
    class: "m-tzp-detect", variant: "ghost", label: () => L("detect", () => t`Use my time zone`), disabled: () => locked(props),
    icon: () => ownIcon(props.detectIcon, mapPin, "m-tzp-detect-icon"), onClick: detect,
  })) as Element;
}
