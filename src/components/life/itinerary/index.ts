// Itinerary (march/life): a trip, day by day. Each day is a Disclosure (its date, its title and how many stops) holding
// a Timeline of the stops: the time, a kind icon (flight, train, stay, food, sight, drive, any icon), the title, the
// place (a button when onPlace is given: open it on a map), a note, and the way to the next stop ("35 min walk") under
// it. With `now`, stops that are over are marked done, the current one pulses and today's day opens; the stops wave in.
//
// READ prop days, now, title, open (bind), onPlace, kinds, labels, motion
// STATE the open days (local when not bound)
// DERIVE each stop's state against now (done / now / next), today
// COMPOSE Disclosure (days), Timeline (stops), Button (place), Badge (counts)
// ANIMATE the stops wave in (play), the current dot pulses (CSS on the theme's duration)
// FORMAT date, time
// TRANSLATE every text
import "./itinerary.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { IconDef } from "../../../icons/svg.ts";
import { mapPin } from "../../../icons/glyphs/mapPin.ts";
import { truck } from "../../../icons/glyphs/truck.ts";
import { ticket } from "../../../icons/glyphs/ticket.ts";
import { Disclosure } from "../../layout/disclosure/index.ts";
import { Timeline, type TimelineItem } from "../../data/timeline/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { planeIcon, trainIcon, bedIcon, foodIcon, cameraIcon } from "../travel-icons.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A stop's kind: picks its icon and colour. @tr Bir durağın türü: ikonunu ve rengini seçer. */
export type StopKind = "flight" | "train" | "drive" | "stay" | "food" | "sight" | "event" | (string & {});
/** One stop of a day. @tr Bir günün bir durağı. */
export interface ItineraryStop {
  /** "09:30" (that day) or a full ISO time. */
  time?: string | undefined;
  /** When it ends ("11:00"). */
  end?: string | undefined;
  title: string;
  kind?: StopKind | undefined;
  place?: string | undefined;
  note?: string | undefined;
  /** The way to the next stop ("35 min walk"). */
  transfer?: string | undefined;
}
/** One day of the trip. @tr Gezinin bir günü. */
export interface ItineraryDay { date: string; title?: string | undefined; stops: readonly ItineraryStop[] }

/** Own texts. @tr Kendi metinler. */
export interface ItineraryLabels {
  stops?: ((n: number) => string) | undefined;
  days?: ((n: number) => string) | undefined;
  today?: string | undefined;
  now?: string | undefined;
  openPlace?: ((place: string) => string) | undefined;
}

export interface ItineraryProps {
  /** The days, in order. @tr Sırayla günler. */
  days: MaybeFn<readonly ItineraryDay[]>;
  /** The trip's title over the days. @tr Günlerin üstünde gezinin başlığı. */
  title?: MaybeFn<string | undefined>;
  /** The time it is (epoch ms or a Date): marks done, now and today. @tr Şu anki zaman (epoch ms ya da Date): biten, şimdiki ve bugünü işaretler. */
  now?: MaybeFn<number | Date | undefined>;
  /** The open days (their dates); `bind:open` (default today, else the first). @tr Açık günler (tarihleri); `bind:open` (varsayılan bugün, yoksa ilk gün). */
  open?: MaybeFn<readonly string[] | undefined>;
  /** Writes the open days back (`bind:open`). @tr Açık günleri geri yazar (`bind:open`). */
  setOpen?: ((v: string[]) => void) | undefined;
  /** Makes the place a button: open it on a map, copy it. @tr Yeri bir düğme yapar: haritada aç, kopyala. */
  onPlace?: Handler<[stop: ItineraryStop, day: ItineraryDay]> | undefined;
  /** Own kinds: `{ kind: { icon, color } }` (color a theme token). @tr Kendi türlerin: `{ kind: { icon, color } }` (color bir tema jetonu). */
  kinds?: Readonly<Record<string, { icon?: IconDef | undefined; color?: string | undefined }>> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ItineraryLabels | undefined;
  /** false / "none": no wave, no pulse (reduced motion does the same). @tr false / "none": dalga yok, nabız yok (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const KINDS: Record<string, { icon: IconDef; color: string }> = {
  flight: { icon: planeIcon, color: "brand-blue" }, train: { icon: trainIcon, color: "brand-purple" }, drive: { icon: truck, color: "cat-4" },
  stay: { icon: bedIcon, color: "brand-pink" }, food: { icon: foodIcon, color: "brand-orange" }, sight: { icon: cameraIcon, color: "brand-green" }, event: { icon: ticket, color: "brand-gold" },
};
const ms = (v: number | Date | undefined): number | null => (v == null ? null : v instanceof Date ? v.getTime() : v);
/** The instant of a stop: a full ISO time, or "HH:MM" on its day (local time). @tr Bir durağın anı: tam ISO zaman ya da kendi gününde "HH:MM" (yerel saat). */
export function stopTime(day: string, time: string | undefined): number | null {
  if (!time) return null;
  if (/T|\d{4}-/.test(time)) { const v = Date.parse(time); return Number.isNaN(v) ? null : v; }
  const m = /^(\d{1,2}):(\d{2})/.exec(time), d = /^(\d{4})-(\d{2})-(\d{2})/.exec(day);
  if (!m || !d) return null;
  return new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(m[1]), Number(m[2])).getTime();
}
const dayKey = (v: number): string => { const d = new Date(v); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** `<Itinerary days={trip} now={Date.now()} onPlace={(s) => openMap(s.place)} />` */
export function Itinerary(props: ItineraryProps): Element {
  const L = (): ItineraryLabels => props.labels ?? {};
  const days = (): readonly ItineraryDay[] => val(props.days) ?? [];
  const now = (): number | null => ms(val(props.now));
  const today = computed(() => { const n = now(); return n == null ? null : dayKey(n); });
  const [open, setOpen] = model<readonly string[]>(props, untrack(() => { const d = today(); const list = days(); return list.some((x) => x.date.slice(0, 10) === d) ? [d!] : list[0] ? [list[0].date] : []; }), "open");
  const dateFmt = computed(() => new Intl.DateTimeFormat(locale(), { weekday: "long", day: "numeric", month: "long" }));
  // the current stop: the last one that has started on the timeline of the whole trip
  const current = computed(() => {
    const n = now();
    if (n == null) return null;
    let best: string | null = null, at = -Infinity;
    for (const d of days()) d.stops.forEach((s, i) => { const v = stopTime(d.date, s.time); if (v != null && v <= n && v > at) { at = v; best = `${d.date}|${i}`; } });
    return best;
  });
  const stateOf = (d: ItineraryDay, i: number): "done" | "now" | "next" | null => {
    const n = now();
    if (n == null) return null;
    const key = `${d.date}|${i}`, v = stopTime(d.date, d.stops[i]?.time);
    if (key === current()) {
      const end = stopTime(d.date, d.stops[i]?.end), next = stopTime(d.date, d.stops[i + 1]?.time);
      return (end ?? next ?? Infinity) > n ? "now" : "done";
    }
    return v != null && v < n ? "done" : "next";
  };
  const kindOf = (k: string | undefined): { icon?: IconDef | undefined; color?: string | undefined } => (k ? props.kinds?.[k] ?? KINDS[k] ?? {} : {});
  const dateText = (d: string): string => { const v = Date.parse(`${d.slice(0, 10)}T12:00:00`); return Number.isNaN(v) ? d : dateFmt().format(v); };

  const items = (d: ItineraryDay): TimelineItem[] => d.stops.map((s, i) => {
    const k = kindOf(s.kind), st = stateOf(d, i);
    return {
      time: s.end ? `${s.time ?? ""}–${s.end}` : s.time,
      title: s.title,
      icon: k.icon,
      color: (st === "done" ? "neutral" : k.color) as never,
      class: cx("m-itin-stop", st && `is-${st}`),
      body: h("div", { class: "m-itin-body" },
        st === "now" ? h(Badge, { class: "m-itin-now", tone: "success", dot: true, pulse: !still(props.motion), size: "xs" }, L().now ?? t`Now`) : null,
        s.place ? (props.onPlace ? h(Button, { class: "m-itin-place", variant: "link", size: "sm", icon: mapPin, "aria-label": L().openPlace?.(s.place) ?? t`Open ${s.place} on the map`, onClick: () => props.onPlace?.(s, d) }, s.place)
          : h("span", { class: "m-itin-place" }, s.place)) : null,
        s.note ? h("p", { class: "m-itin-note" }, s.note) : null,
        s.transfer && i < d.stops.length - 1 ? h("p", { class: "m-itin-transfer" }, s.transfer) : null),
    };
  });
  const day = (d: ItineraryDay): Element => {
    const isToday = (): boolean => today() === d.date.slice(0, 10);
    const tl = h(Timeline, { class: "m-itin-timeline", get items() { return items(d); } }) as HTMLElement;
    return h(Disclosure, {
      class: () => cx("m-itin-day", isToday() && "is-today"), open: () => open().includes(d.date),
      onToggle: (o: boolean) => {
        const cur = untrack(open);
        setOpen(o ? [...cur.filter((x) => x !== d.date), d.date] : cur.filter((x) => x !== d.date));
        if (o && !still(props.motion)) queueMicrotask(() => [...tl.querySelectorAll(".m-tl-item")].forEach((el, i) => play(el, { opacity: [0, 1], transform: ["translateY(6px)", "none"] }, { duration: 260, delay: i * 45, easing: "out" })));
      },
      title: h("span", { class: "m-itin-head" },
        h("span", { class: "m-itin-date" }, () => dateText(d.date)),
        d.title ? h("span", { class: "m-itin-title" }, d.title) : null,
        () => (isToday() ? h(Badge, { tone: "info", size: "xs" }, L().today ?? t`Today`) : null),
        h("span", { class: "m-itin-count" }, () => L().stops?.(d.stops.length) ?? t`${d.stops.length} stops`)),
    }, tl) as Element;
  };

  return h("section", { class: () => cx("m-itin", val(props.class)) },
    () => (val(props.title) ? h("header", { class: "m-itin-top" }, h("h2", { class: "m-itin-trip" }, () => val(props.title)), h("span", { class: "m-itin-sub" }, () => L().days?.(days().length) ?? t`${days().length} days`)) : null),
    () => days().map(day)) as Element;
}
