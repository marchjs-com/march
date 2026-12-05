// MonthPicker (march/time): pick a month ("2026-06") or, with view="year", a year ("2026"). A field opens a Popover with
// the year between PeriodNav arrows and a 3 × 4 grid of the locale's month names (a decade of years in the year view);
// the year in the header opens the years, so a far year is two presses away. Arrow keys move (across the year's edge
// too), PageUp / PageDown change the year, Home / End go to the row's ends, Enter or Space picks; min / max and
// isDisabled block months. The grid slides when the year changes (motion engine; replaceable or off). `inline` draws
// the panel alone, without the field.
import "./month-picker.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { model, cx, uid, type ControlProps } from "../../../forms/util.ts";
import { val, isRtl, type MaybeFn, type Handler } from "../../../core/util.ts";
import { dateFormat as dtf } from "../../../core/date.ts";
import { locked } from "../../../ui/behave.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, swapFrames } from "../../../motion/engine/parts.ts";
import { PeriodNav } from "../../navigation/period-nav/index.ts";
import { Button } from "../../actions/button/index.ts";
import { pickerField } from "../picker-field.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Texts of a MonthPicker (translated defaults). */
export interface MonthPickerLabels {
  /** Name of the panel and the field's popup (default "Choose month" / "Choose year"). */
  choose?: string | undefined;
  /** The field while nothing is chosen (default "Choose month" / "Choose year"). */
  placeholder?: string | undefined;
  /** The previous / next year buttons (default "Previous year" / "Next year"). */
  previousYear?: string | undefined;
  nextYear?: string | undefined;
  /** The previous / next decade buttons of the years (default "Previous years" / "Next years"). */
  previousYears?: string | undefined;
  nextYears?: string | undefined;
  /** The year in the header that opens the years (default "Choose a year"). */
  pickYear?: string | undefined;
}

/** How the grid moves when the year (or decade) changes: "slide" (default), "fade", "none" / false, or `(grid, direction) => playback`. */
export type MonthPickerMotion = "slide" | "fade" | "none" | false | ((el: HTMLElement, direction: 1 | -1) => Played | void);

export interface MonthPickerProps extends ControlProps<string | null> {
  /** "month" (default: the value is "YYYY-MM") or "year" (only a year is picked, from a decade grid: "YYYY"). @tr "month" (varsayılan: değer "YYYY-MM") ya da "year" (yalnız yıl seçilir, on yıllık ızgaradan: "YYYY"). */
  view?: "month" | "year" | undefined;
  /** Earliest pickable month ("YYYY-MM") or year ("YYYY"). @tr Seçilebilecek en erken ay ("YYYY-MM") ya da yıl ("YYYY"). */
  min?: string | null | undefined;
  /** Latest pickable month ("YYYY-MM") or year ("YYYY"). @tr Seçilebilecek en geç ay ("YYYY-MM") ya da yıl ("YYYY"). */
  max?: string | null | undefined;
  /** Returns `true` for a month ("YYYY-MM") or year ("YYYY") that cannot be picked. @tr Seçilemeyecek bir ay ("YYYY-MM") ya da yıl ("YYYY") için `true` döndürür. */
  isDisabled?: ((value: string) => boolean) | undefined;
  /** Locale of the month names and the year (default: the app locale). @tr Ay adlarının ve yılın dili (varsayılan: uygulamanın dili). */
  locale?: string | undefined;
  /** The clock: `() => epoch ms or Date` (default now); marks the current month and opens on its year with no value. Tests give a fixed date. @tr Saat: `() => epoch ms ya da Date` (varsayılan şimdi); bu ayı işaretler ve değer yokken onun yılında açılır. Testler sabit bir tarih verir. */
  now?: (() => number | Date) | undefined;
  /** The panel alone, always shown, without the field and its popup. @tr Alan ve açılır pencere olmadan, her zaman görünen panel. */
  inline?: boolean | undefined;
  /** Month names in the grid: "short" (default, "Jun"), "long" ("June") or "numeric" ("6"). @tr Izgaradaki ay adları: "short" (varsayılan, "Haz"), "long" ("Haziran") ya da "numeric" ("6"). */
  monthFormat?: "short" | "long" | "numeric" | undefined;
  /** The field while nothing is chosen (default "Choose month" / "Choose year"). @tr Hiçbir şey seçili değilken alanda görünen metin (varsayılan "Ay seçin" / "Yıl seçin"). */
  placeholder?: string | undefined;
  /** Text of the field: `(value) => text` (default: "June 2026" in the locale). @tr Alanın metni: `(value) => metin` (varsayılan: dile göre "Haziran 2026"). */
  format?: ((value: string) => string) | undefined;
  /** Texts (translated defaults). @tr Metinler (varsayılanlar çevrilir). */
  labels?: MonthPickerLabels | undefined;
  /** Icon at the start of the field (default a calendar); `false` removes it. @tr Alanın başındaki ikon (varsayılan takvim); `false` kaldırır. */
  icon?: IconProp;
  /** Content of the previous button instead of the chevron. @tr Önceki düğmesinde ok yerine gösterilen içerik. */
  prevIcon?: IconProp;
  /** Content of the next button instead of the chevron. @tr Sonraki düğmesinde ok yerine gösterilen içerik. */
  nextIcon?: IconProp;
  /** Content of a cell instead of the name: `(value, name) => node` (a dot under busy months, a total…). @tr Ad yerine hücrenin içeriği: `(value, name) => node` (dolu ayların altında nokta, bir toplam…). */
  renderCell?: ((value: string, name: string) => unknown) | undefined;
  /** Called with the value when a month (or year) is picked. @tr Bir ay (ya da yıl) seçilince değerle çağrılır. */
  onPick?: Handler<[value: string]> | undefined;
  /** How the grid moves when the year changes: "slide" (default), "fade", "none" / false, or `(grid, direction) => playback`. @tr Yıl değişince ızgaranın hareketi: "slide" (varsayılan), "fade", "none" / false ya da `(grid, direction) => playback`. */
  motion?: MaybeFn<MonthPickerMotion | undefined>;
}

/** True for "YYYY-MM". */
export const isMonthValue = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const isYearValue = (v: unknown): v is string => typeof v === "string" && /^\d{4}$/.test(v);
/** "YYYY-MM" of a year and a month index (0 = January). */
export const monthValue = (y: number, m: number): string => `${String(y).padStart(4, "0")}-${String(m + 1).padStart(2, "0")}`;
const yearValue = (y: number): string => String(y).padStart(4, "0");
// a month or year against a bound of either length: "2026-05" is inside max "2026", "2026" inside min "2026-03"
const cmp = (a: string, b: string): number => { const n = Math.min(a.length, b.length), x = a.slice(0, n), y = b.slice(0, n); return x < y ? -1 : x > y ? 1 : 0; };
const toDate = (x: number | Date): Date => (x instanceof Date ? x : new Date(x));

/**
 * `<MonthPicker bind:value={$month} min="2025-01" max="2027-12" />` — a field with a month grid in a popover;
 * `view="year"` picks a year; `inline` shows the grid alone.
 */
export function MonthPicker(props: MonthPickerProps): Element {
  const [get, set] = model<string | null>(props, null);
  const years = (): boolean => props.view === "year";
  const loc = (): string => props.locale ?? locale();
  const now = (): Date => toDate(props.now ? props.now() : Date.now());
  const open = signal(false);
  // the cursor: an absolute month (year × 12 + month) while months show, a year while years show
  const mode = signal<"month" | "year">(untrack(years) ? "year" : "month");
  const start = (): number => {
    const v = untrack(get), n = untrack(now);
    if (isMonthValue(v)) return +v.slice(0, 4) * 12 + +v.slice(5) - 1;
    if (isYearValue(v)) return +v * 12 + n.getMonth();
    const lo = props.min, hi = props.max, at = n.getFullYear() * 12 + n.getMonth();
    const m = (s: string): number => +s.slice(0, 4) * 12 + (s.length > 4 ? +s.slice(5) - 1 : 0);
    return lo && at < m(lo) ? m(lo) : hi && at > m(hi) ? m(hi) : at;
  };
  const cursor = signal(mode.peek() === "year" ? Math.floor(start() / 12) : start());
  const keyOf = (md: "month" | "year", a: number): string => (md === "month" ? monthValue(Math.floor(a / 12), a % 12) : yearValue(a));
  const first = (md: "month" | "year", a: number): number => (md === "month" ? Math.floor(a / 12) * 12 : Math.floor(a / 10) * 10 - 1);
  // the value's level is what a pick sets; the years of a month picker are only a way to jump
  const level = (): "month" | "year" => (years() ? "year" : "month");
  const off = (md: "month" | "year", key: string): boolean =>
    (!!props.min && cmp(key, props.min) < 0) || (!!props.max && cmp(key, props.max) > 0) || (md === level() && !!props.isDisabled?.(key));
  const L = (k: keyof MonthPickerLabels, d: () => string): string => props.labels?.[k] ?? d();
  const chooseText = (): string => L("choose", () => (years() ? t`Choose year` : t`Choose month`));

  let moveFocus = false, shown = "", shownMode = mode.peek(), shownFirst = NaN, played: Played | void;
  const titleId = uid("m-mpk");
  const title = h("span", { class: "m-mpk-title", id: titleId, "aria-live": "polite" }) as HTMLElement;
  const body = h("div", { class: "m-mpk-body" }) as HTMLElement;
  const go = (a: number, keyboard: boolean): void => { moveFocus = keyboard; cursor.set(a); };
  const step = (n: number) => (): void => go(cursor.peek() + n * (mode.peek() === "month" ? 12 : 10), false);
  const pick = (a: number): void => {
    const md = mode.peek(), key = keyOf(md, a);
    if (off(md, key)) return;
    if (md === "year" && !years()) { moveFocus = true; mode.set("month"); cursor.set(a * 12 + (untrack(start) % 12)); return; }
    if (locked(props)) return;
    set(key);
    props.onPick?.(key);
    if (!props.inline) open.set(false);
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    const md = mode.peek(), a = cursor.peek(), f = first(md, a), i = a - f, k = e.key;
    if (k === "PageUp" || k === "PageDown") { e.preventDefault(); go(a + (k === "PageUp" ? -1 : 1) * (md === "month" ? (e.shiftKey ? 120 : 12) : 10), true); return; }
    if (k === "Enter" || k === " ") { e.preventDefault(); pick(a); return; }
    const rtl = isRtl(e.currentTarget as Element);
    const next = moveCursor({ key: k, index: i, count: 12, columns: 3, rtl });
    if (next == null) return;
    e.preventDefault();
    // an arrow at the grid's edge goes on into the previous / next year
    const edge: Record<string, number> = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -3, ArrowDown: 3 };
    go(next === i && k in edge ? a + edge[k]! : f + next, true);
  };
  const grid = h("div", {
    role: "grid", class: "m-mpk-grid", "aria-labelledby": titleId, onKeyDown,
    "aria-disabled": () => (props.disabled ? "true" : null), "aria-readonly": () => (props.readonly ? "true" : null),
    onClick: (e: MouseEvent) => { const b = (e.target as Element).closest?.("[data-at]"); if (b) { const a = +b.getAttribute("data-at")!; cursor.set(a); pick(a); } },
  }, body) as HTMLElement;

  const slide = (dir: 1 | -1, kind: "slide" | "zoom"): void => {
    const m = val(props.motion) ?? "slide";
    played?.cancel?.();
    if (still(m)) return;
    if (typeof m === "function") { played = m(body, dir); return; }
    const s = (isRtl(grid) ? -dir : dir) as 1 | -1;
    played = play(body, swapFrames(kind === "zoom" ? "zoom" : m === "fade" ? "fade" : "slide", s, 28).enter, { duration: 280, easing: "out", fill: "none" });
  };

  effect(() => {
    const md = mode(), a = cursor(), v = get(), l = loc(), mf = props.monthFormat ?? "short", n = now(), rd = props.renderCell;
    untrack(() => {
      const f = first(md, a), page = `${md}|${f}|${l}|${mf}`;
      if (page !== shown) {
        const was = shownFirst, wasMode = shownMode, initial = shown === "";
        shown = page; shownFirst = f; shownMode = md;
        const yearFmt = dtf(l, { year: "numeric" }), long = dtf(l, { month: "long", year: "numeric" });
        const names = md === "month" ? dtf(l, { month: mf }) : yearFmt;
        title.textContent = md === "month" ? yearFmt.format(Date.UTC(Math.floor(a / 12), 0, 1)) : `${yearFmt.format(Date.UTC(f + 1, 0, 1))}–${yearFmt.format(Date.UTC(f + 10, 0, 1))}`;
        const rows: Element[] = [];
        for (let r = 0; r < 4; r++) {
          rows.push(h("div", { role: "row", class: "m-mpk-row" }, Array.from({ length: 3 }, (_, c) => {
            const at = f + r * 3 + c, y = md === "month" ? Math.floor(at / 12) : at, when = Date.UTC(y, md === "month" ? at % 12 : 0, 1);
            const name = names.format(when), out = md === "year" && (at === f || at === f + 11);
            return h("button", {
              type: "button", role: "gridcell", class: cx("m-mpk-cell", out && "is-out"), "data-at": String(at), "data-value": keyOf(md, at),
              "aria-label": md === "month" ? long.format(when) : name,
            }, rd && md === level() ? rd(keyOf(md, at), name) : name);
          })));
        }
        body.replaceChildren(...rows);
        if (!initial) { if (md !== wasMode) slide(1, "zoom"); else if (f !== was) slide(f > was ? 1 : -1, "slide"); }
      }
      const sel = v == null ? null : md === "year" ? v.slice(0, 4) : v;
      const today = keyOf(md, md === "month" ? n.getFullYear() * 12 + n.getMonth() : n.getFullYear());
      for (const b of body.querySelectorAll<HTMLElement>("[data-at]")) {
        const at = +b.getAttribute("data-at")!, key = b.getAttribute("data-value")!;
        b.setAttribute("tabindex", at === a ? "0" : "-1");
        b.setAttribute("aria-selected", String(key === sel));
        b.classList.toggle("is-focus", at === a);
        if (off(md, key)) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
        if (key === today) b.setAttribute("aria-current", "date"); else b.removeAttribute("aria-current");
      }
      if (moveFocus) { moveFocus = false; body.querySelector<HTMLElement>(`[data-at="${a}"]`)?.focus(); }
    });
  });
  // a value set from outside brings its year into view
  effect(() => { const v = get(); untrack(() => { if (isMonthValue(v) || isYearValue(v)) cursor.set(mode.peek() === "year" ? +v.slice(0, 4) : isMonthValue(v) ? +v.slice(0, 4) * 12 + +v.slice(5) - 1 : cursor.peek()); }); });

  // the header: arrows around the year; in a month picker the year is a button that opens the years
  const head = h(PeriodNav, {
    class: "m-mpk-head", size: "sm", onPrev: step(-1), onNext: step(1), prevIcon: props.prevIcon, nextIcon: props.nextIcon,
    labels: {
      previous: () => (mode() === "month" ? L("previousYear", () => t`Previous year`) : L("previousYears", () => t`Previous years`)),
      next: () => (mode() === "month" ? L("nextYear", () => t`Next year`) : L("nextYears", () => t`Next years`)),
    },
    partClass: { prev: "m-mpk-nav m-mpk-prev", next: "m-mpk-nav m-mpk-next" },
  }, years() ? title : h(Button, {
    class: "m-mpk-up", variant: "ghost", size: "sm", "aria-label": () => `${L("pickYear", () => t`Choose a year`)}: ${title.textContent}`,
    "aria-expanded": () => String(mode() === "year"), onClick: () => { moveFocus = true; if (mode.peek() === "month") { mode.set("year"); cursor.set(Math.floor(cursor.peek() / 12)); } else { mode.set("month"); cursor.set(cursor.peek() * 12 + (untrack(start) % 12)); } },
  }, title));
  const panel = (): Element => {
    // opening in the popup: the cursor starts on the value (or this month) and takes the focus
    if (!props.inline) { mode.set(years() ? "year" : "month"); cursor.set(mode.peek() === "year" ? Math.floor(untrack(start) / 12) : untrack(start)); moveFocus = true; queueMicrotask(() => { if (moveFocus) { moveFocus = false; body.querySelector<HTMLElement>(`[data-at="${cursor.peek()}"]`)?.focus(); } }); }
    return h("div", { class: () => cx("m-mpk", years() && "is-years", props.inline && "is-inline", props.inline && props.class), role: props.inline ? "group" : null, "aria-label": props.inline ? chooseText : null }, head, grid) as Element;
  };
  if (props.inline) return panel();

  const fieldText = (): string => {
    const v = get();
    if (props.format && v) return props.format(v);
    if (isMonthValue(v) && !years()) return dtf(loc(), { month: "long", year: "numeric" }).format(Date.UTC(+v.slice(0, 4), +v.slice(5) - 1, 1));
    if (v && (isYearValue(v) || isMonthValue(v))) return dtf(loc(), { year: "numeric" }).format(Date.UTC(+v.slice(0, 4), 0, 1));
    return "";
  };
  return pickerField({
    props, cls: "m-mpk-field", open, label: chooseText, text: fieldText, value: () => get() ?? "",
    placeholder: () => props.placeholder ?? L("placeholder", chooseText), panel,
  });
}
