// WeekPicker (march/time): pick a whole week. A field ("Week 24 · 8–14 Jun") opens a Popover with a Calendar whose
// rows are weeks: the row under the pointer lights up as one, a press anywhere in it picks that week, and a week-number
// column runs down the start of the rows. The value is "2026-W24": ISO 8601 when the week starts on Monday (minimal
// days 4, as <input type="week">); a locale whose week starts on Sunday numbers its own weeks (week 1 holds 1 January).
// The first day comes from the locale or `firstDay`. Calendar (with its PeriodNav and keys) is reused as it is: the
// days, the month arrows, PageUp / PageDown, min / max; this module only turns days into weeks.
import "./week-picker.css";
import { signal, computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { model, cx, live, type ControlProps } from "../../../forms/util.ts";
import { type Handler } from "../../../core/util.ts";
import { addDays, diffDays, dayOfWeek, startOfWeek, isoOf, firstDayOf, dateFormat as dtf, utcDate, type IsoDate } from "../../../core/date.ts";
import { locked } from "../../../ui/behave.ts";
import { Calendar, type CalendarProps } from "../../forms/calendar/index.ts";
import { pickerField } from "../picker-field.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A week: its year (the week-year, which may differ from the calendar year at its ends), number and first day. */
export interface WeekInfo { year: number; week: number; start: IsoDate; end: IsoDate }

/** True for "YYYY-Www" ("2026-W24"). */
export const isWeekValue = (v: unknown): v is string => typeof v === "string" && /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/.test(v);
const pad = (n: number): string => String(n).padStart(2, "0");
// the first day of week 1 of a week-year: the week that holds at least `minDays` days of the year
const weekOne = (year: number, firstDay: number, minDays: number): IsoDate => {
  const jan1 = isoOf(year, 1, 1), s = startOfWeek(jan1, firstDay);
  return 7 - diffDays(s, jan1) >= minDays ? s : addDays(s, 7);
};
/** The week a day falls in (Monday + minDays 4 = ISO 8601). */
export function weekOf(iso: IsoDate, firstDay = 1, minDays = firstDay === 1 ? 4 : 1): WeekInfo {
  const start = startOfWeek(iso, firstDay), end = addDays(start, 6);
  let year = +end.slice(0, 4);
  if (start < weekOne(year, firstDay, minDays)) year -= 1;
  return { year, week: Math.floor(diffDays(weekOne(year, firstDay, minDays), start) / 7) + 1, start, end };
}
/** The week of a value "2026-W24"; null when it is not one (or the year has no such week). */
export function parseWeek(value: unknown, firstDay = 1, minDays = firstDay === 1 ? 4 : 1): WeekInfo | null {
  if (!isWeekValue(value)) return null;
  const year = +value.slice(0, 4), week = +value.slice(6), start = addDays(weekOne(year, firstDay, minDays), (week - 1) * 7);
  const w = weekOf(start, firstDay, minDays);
  return w.year === year && w.week === week ? w : null;
}
/** "2026-W24" of a week. */
export const weekValue = (w: { year: number; week: number }): string => `${String(w.year).padStart(4, "0")}-W${pad(w.week)}`;

/** Texts of a WeekPicker (translated defaults). */
export interface WeekPickerLabels {
  /** Name of the popup (default "Choose week"). */
  choose?: string | undefined;
  /** The field while nothing is chosen (default "Choose week"). */
  placeholder?: string | undefined;
  /** "Week 24": `(week) => text`. */
  week?: ((week: number) => string) | undefined;
  /** The whole field text: `(week, range, value) => text` (default "Week 24 · 8–14 Jun"). */
  field?: ((week: number, range: string, value: string) => string) | undefined;
  /** The calendar's month buttons (default "Previous month" / "Next month"). */
  prevMonth?: string | undefined;
  nextMonth?: string | undefined;
}

export interface WeekPickerProps extends ControlProps<string | null> {
  /** First day of the week: 0 = Sunday … 6 = Saturday (default: from the locale). Monday gives ISO 8601 weeks. @tr Haftanın ilk günü: 0 = Pazar … 6 = Cumartesi (varsayılan: dile göre). Pazartesi ISO 8601 haftaları verir. */
  firstDay?: number | undefined;
  /** Days of the new year week 1 must hold (default 4 when the week starts on Monday, as ISO 8601; else 1). @tr 1. haftanın yeni yıldan içermesi gereken gün sayısı (varsayılan: hafta pazartesi başlıyorsa ISO 8601 gibi 4, değilse 1). */
  minDays?: number | undefined;
  /** Earliest pickable week ("2026-W10"). @tr Seçilebilecek en erken hafta ("2026-W10"). */
  min?: string | null | undefined;
  /** Latest pickable week ("2026-W40"). @tr Seçilebilecek en geç hafta ("2026-W40"). */
  max?: string | null | undefined;
  /** Returns `true` for a week ("2026-W24") that cannot be picked. @tr Seçilemeyecek bir hafta ("2026-W24") için `true` döndürür. */
  isDisabled?: ((value: string) => boolean) | undefined;
  /** Locale of the names, dates and the first day (default: the app locale). @tr Adların, tarihlerin ve ilk günün dili (varsayılan: uygulamanın dili). */
  locale?: string | undefined;
  /** The clock: `() => epoch ms or Date` (default now): the month shown with no value and the current week's mark. Tests give a fixed date. @tr Saat: `() => epoch ms ya da Date` (varsayılan şimdi): değer yokken gösterilen ay ve bu haftanın işareti. Testler sabit bir tarih verir. */
  now?: (() => number | Date) | undefined;
  /** The week-number column (default true). @tr Hafta numarası sütunu (varsayılan true). */
  weekNumbers?: boolean | undefined;
  /** The calendar alone, always shown, without the field and its popup. @tr Alan ve açılır pencere olmadan, her zaman görünen takvim. */
  inline?: boolean | undefined;
  /** The field while nothing is chosen (default "Choose week"). @tr Hiçbir şey seçili değilken alanda görünen metin (varsayılan "Hafta seçin"). */
  placeholder?: string | undefined;
  /** Texts (translated defaults). @tr Metinler (varsayılanlar çevrilir). */
  labels?: WeekPickerLabels | undefined;
  /** Icon at the start of the field (default a calendar); `false` removes it. @tr Alanın başındaki ikon (varsayılan takvim); `false` kaldırır. */
  icon?: IconProp;
  /** Extra props for the Calendar (`{ renderDay, weekdays: false, prevIcon, nextIcon }`). @tr Calendar'a ek özellikler (`{ renderDay, weekdays: false, prevIcon, nextIcon }`). */
  calendar?: Partial<CalendarProps> | undefined;
  /** Called with the value when a week is picked. @tr Bir hafta seçilince değerle çağrılır. */
  onPick?: Handler<[value: string]> | undefined;
}

const toDate = (x: number | Date): Date => (x instanceof Date ? x : new Date(x));

/**
 * `<WeekPicker bind:value={$week} />` — "2026-W24"; the field shows "Week 24 · 8–14 Jun", the popup a calendar whose
 * rows are picked as weeks.
 */
export function WeekPicker(props: WeekPickerProps): Element {
  const [get, set] = model<string | null>(props, null);
  const loc = (): string => props.locale ?? locale();
  const fd = (): number => props.firstDay ?? firstDayOf(loc());
  const md = (): number => props.minDays ?? (fd() === 1 ? 4 : 1);
  const today = (): IsoDate => { const d = toDate(props.now ? props.now() : Date.now()); return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  const open = signal(false);
  const chosen = computed(() => parseWeek(get(), fd(), md()));
  const thisWeek = computed(() => weekOf(today(), fd(), md()));
  const bound = (v: string | null | undefined, end: boolean): IsoDate | null => { const w = parseWeek(v, fd(), md()); return w ? (end ? w.end : w.start) : null; };
  const L = (k: "choose" | "placeholder" | "prevMonth" | "nextMonth", d: () => string): string => props.labels?.[k] ?? d();
  const chooseText = (): string => L("choose", () => t`Choose week`);
  const weekText = (n: number): string => props.labels?.week?.(n) ?? t`Week ${n}`;

  const pick = (iso: IsoDate): void => {
    if (locked(props)) return;
    const v = weekValue(weekOf(iso, fd(), md()));
    if (props.isDisabled?.(v)) return;
    set(v);
    props.onPick?.(v);
    if (!props.inline) open.set(false);
  };
  // a day cell: its number, the week's number before the first day of a row, the current week marked
  const day = (iso: IsoDate, d: number, numbered: boolean): unknown => {
    const own = props.calendar?.renderDay, first = dayOfWeek(iso) === fd(), w = thisWeek();
    return [
      first && numbered ? h("span", { class: "m-wkp-num", "aria-hidden": "true" }, String(weekOf(iso, fd(), md()).week)) : null,
      h("span", { class: cx("m-wkp-day", iso >= w.start && iso <= w.end && "is-now") }, own ? own(iso, d) : String(d)),
    ];
  };
  const panel = (): Element => h("div", { class: () => cx("m-wkp", props.weekNumbers !== false && "is-numbered", props.inline && "is-inline", props.inline && props.class), role: props.inline ? "group" : null, "aria-label": props.inline ? chooseText : null },
    h(Calendar, {
      labels: { prevMonth: props.labels?.prevMonth, nextMonth: props.labels?.nextMonth }, ...props.calendar,
      class: cx("m-wkp-cal", props.calendar?.class as string | undefined),
      value: live(() => chosen()?.start ?? null), rangeFrom: live(() => chosen()?.start ?? null), rangeTo: live(() => chosen()?.end ?? null),
      initial: untrack(() => chosen()?.start ?? today()),
      min: live(() => bound(props.min, false)), max: live(() => bound(props.max, true)),
      isDisabled: (iso: IsoDate) => !!props.isDisabled?.(weekValue(weekOf(iso, fd(), md()))) || !!props.calendar?.isDisabled?.(iso),
      firstDay: untrack(fd), locale: live(() => loc()), autoFocus: !props.inline, disabled: props.disabled, readonly: props.readonly,
      // a new function when the number column is switched: the Calendar redraws its days
      renderDay: live(() => { const on = props.weekNumbers !== false; return (iso: IsoDate, d: number) => day(iso, d, on); }), onPick: pick, onEscape: props.inline ? undefined : () => open.set(false),
    })) as Element;
  if (props.inline) return panel();

  const fieldText = (): string => {
    const w = chosen();
    if (!w) return "";
    const range = dtf(loc(), { day: "numeric", month: "short" }) as Intl.DateTimeFormat & { formatRange?: (a: Date, b: Date) => string };
    const r = range.formatRange ? range.formatRange(utcDate(w.start), utcDate(w.end)) : `${range.format(utcDate(w.start))} – ${range.format(utcDate(w.end))}`;
    return props.labels?.field ? props.labels.field(w.week, r, weekValue(w)) : `${weekText(w.week)} · ${r}`;
  };
  return pickerField({
    props, cls: "m-wkp-field", open, label: chooseText, text: fieldText, value: () => (isWeekValue(get()) ? get()! : ""),
    placeholder: () => props.placeholder ?? L("placeholder", chooseText), panel,
  });
}
