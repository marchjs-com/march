// WorldClock (march/time): the time in several cities at once: analog dials (AnalogClock), flip cards (FlipClock) or
// big digits, each with its city, its day or night (a sun or a moon, the dial dims at night), the difference from your
// own zone ("+3 h", "−8 h") and "tomorrow" / "yesterday" when the date is not yours. With `editable` people add a city
// with TimeZonePicker and remove one with its ×; the list is yours through bind:zones.
//
// READ prop zones (bind), variant, layout, hour12, seconds, reference, time, editable, labels, size
// STATE zones (local when not bound)
// DERIVE each city: wall time, offset from the reference, day difference, night
// TIMER second (secondBeat from ui/clock: one beat for the digits; the dials keep their own)
// COMPOSE AnalogClock, FlipClock, TimeZonePicker (add), IconButton (remove)
// ANIMATE a city enters / leaves with a short pop (play), unless still(motion)
// FORMAT time, date (Intl, the page's language)
// TRANSLATE every text
import "./world-clock.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { secondBeat } from "../../../ui/clock.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { sun } from "../../../icons/glyphs/sun.ts";
import { moon } from "../../../icons/glyphs/moon.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { AnalogClock } from "../../data/analog-clock/index.ts";
import { FlipClock } from "../../data/flip-clock/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { TimeZonePicker } from "../time-zone-picker/index.ts";
import { wallTime, zoneOffset, cityOf, formatOffset } from "../time-zone-converter/tz.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A city on the clock: a time zone, or a zone with your own label. @tr Saatteki bir şehir: bir saat dilimi ya da kendi etiketinle bir dilim. */
export type WorldZone = string | { zone: string; label?: string | undefined };

/** Own texts. @tr Kendi metinler. */
export interface WorldClockLabels {
  same?: string | undefined;
  tomorrow?: string | undefined;
  yesterday?: string | undefined;
  add?: string | undefined;
  remove?: ((city: string) => string) | undefined;
  day?: string | undefined;
  night?: string | undefined;
  /** The list's accessible name. */
  label?: string | undefined;
}

export interface WorldClockProps {
  /** The cities; `bind:zones`. @tr Şehirler; `bind:zones`. */
  zones?: MaybeFn<readonly WorldZone[] | undefined>;
  /** Writes the cities back (`bind:zones`). @tr Şehirleri geri yazar (`bind:zones`). */
  setZones?: ((zones: WorldZone[]) => void) | undefined;
  /** "analog" (default: dials), "digital" (big digits) or "flip" (flip cards). @tr "analog" (varsayılan: kadranlar), "digital" (büyük rakamlar) ya da "flip" (çevrilen kartlar). */
  variant?: MaybeFn<"analog" | "digital" | "flip" | undefined>;
  /** "grid" (default) or "list" (rows). @tr "grid" (varsayılan) ya da "list" (satırlar). */
  layout?: MaybeFn<"grid" | "list" | undefined>;
  /** A 12-hour clock with AM / PM (default: the language's own). @tr ÖÖ / ÖS ile 12 saatlik saat (varsayılan: dilin kendi saati). */
  hour12?: MaybeFn<boolean | undefined>;
  /** Seconds (default true for analog and flip, false for digital). @tr Saniyeler (analog ve flip için varsayılan true, digital için false). */
  seconds?: MaybeFn<boolean | undefined>;
  /** The zone the differences are counted from (default the device's). @tr Farkların sayıldığı dilim (varsayılan aygıtınki). */
  reference?: MaybeFn<string | undefined>;
  /** A fixed time instead of now (a meeting planner, a test). @tr Şimdi yerine sabit bir zaman (toplantı planlayıcı, test). */
  time?: MaybeFn<Date | number | undefined>;
  /** Add (TimeZonePicker) and remove cities. @tr Şehir ekle (TimeZonePicker) ve kaldır. */
  editable?: MaybeFn<boolean | undefined>;
  /** Dial size in px (analog, default 120). @tr Kadran boyutu, px (analog, varsayılan 120). */
  size?: MaybeFn<number | undefined>;
  /** Own texts. @tr Kendi metinler. */
  labels?: WorldClockLabels | undefined;
  /** false / "none": hands jump, cities appear without a pop (reduced motion does the same). @tr false / "none": akrepler zıplar, şehirler animasyonsuz gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const zoneOf = (z: WorldZone): string => (typeof z === "string" ? z : z.zone);
const labelOf = (z: WorldZone): string => (typeof z === "string" ? cityOf(z) : z.label ?? cityOf(z.zone));
const localZone = (): string => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };

/** How a zone stands against a reference at an instant: hours ahead (may be fractional) and the calendar day difference. @tr Bir dilimin bir andaki referansa göre durumu: ileri saat (kesirli olabilir) ve takvim günü farkı. */
export function zoneDiff(zone: string, reference: string, ms: number): { hours: number; days: number } {
  const a = wallTime(zone, ms), b = wallTime(reference, ms);
  const days = Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / 86_400_000);
  return { hours: (zoneOffset(zone, ms) - zoneOffset(reference, ms)) / 60, days };
}

/** `<WorldClock zones={["Europe/Istanbul", "America/New_York", "Asia/Tokyo"]} />` */
export function WorldClock(props: WorldClockProps): Element {
  const L = (): WorldClockLabels => props.labels ?? {};
  const [zones, setZones] = model<readonly WorldZone[]>(props, ["Europe/Istanbul", "Europe/London", "America/New_York", "Asia/Tokyo"], "zones");
  const tick = secondBeat();
  const now = computed(() => { const own = val(props.time); if (own != null) return own instanceof Date ? own.getTime() : own; tick.beat(); return Date.now(); });
  const reference = (): string => val(props.reference) ?? localZone();
  const variant = (): "analog" | "digital" | "flip" => val(props.variant) ?? "analog";
  const seconds = (): boolean => val(props.seconds) ?? variant() !== "digital";
  const list = computed(() => zones().map((z, i) => ({ key: `${zoneOf(z)}|${i}`, z })));
  const remove = (z: WorldZone): void => setZones(untrack(zones).filter((x) => x !== z));

  const city = (row: () => { key: string; z: WorldZone }): Element => {
    const z = (): WorldZone => row().z, zone = (): string => zoneOf(z());
    const wall = computed(() => wallTime(zone(), now()));
    // formatters per city: its zone, the page's language
    const fmt = computed(() => new Intl.DateTimeFormat(locale(), { hour: "numeric", minute: "2-digit", ...(seconds() ? { second: "2-digit" } : {}), ...(val(props.hour12) != null ? { hour12: !!val(props.hour12) } : {}), timeZone: zone() }));
    const dayFmt = computed(() => new Intl.DateTimeFormat(locale(), { weekday: "short", day: "numeric", month: "short", timeZone: zone() }));
    const night = (): boolean => { const hh = wall().hh; return hh < 6 || hh >= 19; };
    const diff = computed(() => zoneDiff(zone(), reference(), now()));
    const diffText = (): string => {
      const { hours, days } = diff();
      const off = hours === 0 ? L().same ?? t`Same time` : formatOffset(hours * 60).replace(/^UTC/, "") + " h";
      const day = days > 0 ? L().tomorrow ?? t`Tomorrow` : days < 0 ? L().yesterday ?? t`Yesterday` : "";
      return day ? `${off} · ${day}` : off;
    };
    const face = (): unknown => {
      const v = variant();
      if (v === "flip") return h(FlipClock, { class: "m-wclock-flip", get time() { return now(); }, get timeZone() { return zone(); }, get seconds() { return seconds(); }, label: () => labelOf(z()), get motion() { return val(props.motion); } });
      if (v === "digital") return h("span", { class: "m-wclock-digits" }, () => fmt().format(new Date(now())).replace(/ /g, " "));
      return h(AnalogClock, { class: "m-wclock-dial", get time() { return now(); }, get timeZone() { return zone(); }, get seconds() { return seconds() ? "tick" : false; }, get size() { return val(props.size) ?? 120; }, numerals: "quarters", label: () => labelOf(z()), get motion() { return val(props.motion); } });
    };
    const el = h("li", { class: () => cx("m-wclock-city", night() && "is-night") },
      untrack(face),
      h("div", { class: "m-wclock-info" },
        h("span", { class: "m-wclock-name" },
          h("span", { class: "m-wclock-daynight", title: () => (night() ? L().night ?? t`Night` : L().day ?? t`Day`), "aria-hidden": "true" }, () => svgIcon(night() ? moon : sun, "m-svg")),
          () => labelOf(z())),
        h("span", { class: "m-wclock-date" }, () => dayFmt().format(new Date(now()))),
        h("span", { class: "m-wclock-diff" }, diffText),
        variant() === "digital" ? null : h("span", { class: "m-sr-only" }, () => fmt().format(new Date(now())))),
      () => (val(props.editable) ? h(IconButton, { class: "m-wclock-remove", size: "xs", variant: "ghost", icon: xIcon, label: () => L().remove?.(labelOf(z())) ?? t`Remove ${labelOf(z())}`, onClick: () => remove(z()) }) : null)) as HTMLElement;
    if (!still(props.motion)) queueMicrotask(() => play(el, { opacity: [0, 1], transform: ["scale(.92)", "scale(1)"] }, { duration: 260, easing: "out" }));
    return el;
  };
  const root = h("div", { class: () => cx("m-wclock", `is-${variant()}`, `is-${val(props.layout) ?? "grid"}`, val(props.class)) },
    h("ul", { class: "m-wclock-list", "aria-label": () => L().label ?? t`World clock` }, h(For, { each: list, key: "key", children: city })),
    () => (val(props.editable) ? h("div", { class: "m-wclock-add" }, h(TimeZonePicker, { placeholder: L().add ?? t`Add a city`, onPick: (zone: string) => { if (zone && !untrack(zones).some((x) => zoneOf(x) === zone)) setZones([...untrack(zones), zone]); } })) : null)) as HTMLElement;
  if (val(props.time) == null) tick.watch(root);
  return root;
}
