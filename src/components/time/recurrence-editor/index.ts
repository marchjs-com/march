// RecurrenceEditor (march/time): edit an RRULE (RFC 5545 subset) with presets, a custom part (every N days / weeks /
// months / years, weekday chips, day of the month or n-th weekday), the end (never, after N times, on a date), a human
// sentence in the locale and the next dates. The value is the RRULE string (`bind:value`). The rule logic is pure and
// exported (rrule.ts): parseRRule, formatRRule, expandRRule, describeRRule.
import "./recurrence-editor.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, locale, messages } from "../../../core/i18n.ts";
import { model, cx, uid, type ControlProps } from "../../../forms/util.ts";
import { val, type MaybeFn } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { todayIso, addMonths, firstDayOf, weekdayNames, dateFormat, utcDate, type IsoDate } from "../../../core/date.ts";
import { locked } from "../../../ui/behave.ts";
import { play } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { animateList, type ListPreset } from "../../../motion/list.ts";
import { RadioGroup } from "../../forms/radio-group/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { CheckboxGroup } from "../../forms/checkbox-group/index.ts";
import { IntInput } from "../../forms/number-input/index.ts";
import { DatePicker } from "../../forms/date-picker/index.ts";
import { parseRRule, formatRRule, expandRRule, describeRRule, weekdayOrdinal, WEEKDAYS, type RRule, type Freq, type Weekday, type ByDay } from "./rrule.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { parseRRule, formatRRule, expandRRule, describeRRule, weekdayOrdinal, WEEKDAYS };
export type { RRule, Freq, Weekday, ByDay, ExpandOptions, DescribeOptions } from "./rrule.ts";

/** The built-in presets. */
export type RecurrencePreset = "daily" | "weekdays" | "weekly" | "monthly" | "yearly" | "custom";
/** A preset of your own: an RRULE (without COUNT / UNTIL; the chosen end is kept) and its label. */
export interface RecurrencePresetDef { value: string; label?: string | undefined }
/** Texts RecurrenceEditor writes itself (each a string or an accessor). */
export interface RecurrenceLabels {
  presets?: MaybeFn<string | undefined>; custom?: MaybeFn<string | undefined>; every?: MaybeFn<string | undefined>;
  day?: MaybeFn<string | undefined>; week?: MaybeFn<string | undefined>; month?: MaybeFn<string | undefined>; year?: MaybeFn<string | undefined>;
  weekdays?: MaybeFn<string | undefined>; monthMode?: MaybeFn<string | undefined>; ends?: MaybeFn<string | undefined>;
  never?: MaybeFn<string | undefined>; after?: MaybeFn<string | undefined>; onDate?: MaybeFn<string | undefined>; times?: MaybeFn<string | undefined>;
  next?: MaybeFn<string | undefined>; none?: MaybeFn<string | undefined>; invalid?: MaybeFn<string | undefined>;
}
/** Motion of the editor: the list's enter / exit / move (animateList) and the reveal of a section. */
export interface RecurrenceMotion {
  /** How a new date comes in (default "rise"); `false`: no entrance. @tr Yeni tarihin girişi (varsayılan "rise"); `false`: giriş yok. */
  enter?: ListPreset | false | undefined;
  /** How a date leaves (default "fade"). @tr Tarihin çıkışı (varsayılan "fade"). */
  exit?: ListPreset | false | undefined;
  /** ms of a list move (default 420). @tr Liste hareketinin süresi, ms (varsayılan 420). */
  duration?: number | undefined;
  /** ms between dates entering together (default 30). @tr Birlikte giren tarihler arası, ms (varsayılan 30). */
  stagger?: number | undefined;
  /** A section that opens, and the sentence when it changes: `false` off, or your own `(el) => void`. @tr Açılan bölüm ve değişen cümle: `false` kapalı ya da kendi `(el) => void` işleviniz. */
  reveal?: false | ((el: HTMLElement) => void) | undefined;
}

export interface RecurrenceEditorProps extends ControlProps<string | null> {
  /** First date of the series (ISO "2026-03-14" or "2026-03-14T19:00"); presets and the preview start from it (default today). @tr Serinin ilk tarihi (ISO "2026-03-14" ya da "2026-03-14T19:00"); hazır kalıplar ve önizleme buradan başlar (varsayılan bugün). */
  dtstart?: MaybeFn<string | undefined>;
  /** Locale of the sentence, weekday and month names (default: the app locale; sentences in Turkish and English). @tr Cümlenin, gün ve ay adlarının dili (varsayılan: uygulamanın dili; cümleler Türkçe ve İngilizce). */
  locale?: MaybeFn<string | undefined>;
  /** First day of the week for the weekday chips: 0 = Sunday … 6 = Saturday (default: from the locale). @tr Gün çiplerinde haftanın ilk günü: 0 = Pazar … 6 = Cumartesi (varsayılan: dile göre). */
  firstDay?: number | undefined;
  /** Which presets, in order (default all), your own `{ value: RRULE, label }`, or `false` for none. @tr Hangi hazır kalıplar, bu sırayla (varsayılan hepsi), kendi `{ value: RRULE, label }` kalıplarınız ya da hiçbiri için `false`. */
  presets?: false | readonly (RecurrencePreset | RecurrencePresetDef)[] | undefined;
  /** The custom part (interval, frequency, weekdays, day of month): `false` hides it, `true` keeps it open. @tr Özel bölüm (aralık, sıklık, günler, ayın günü): `false` gizler, `true` açık tutar. */
  custom?: boolean | undefined;
  /** The end part (never, after N times, on a date): `false` hides it. @tr Bitiş bölümü (hiç, N kez sonra, bir tarihte): `false` gizler. */
  ends?: boolean | undefined;
  /** The human sentence: `false` hides it. @tr İnsan diliyle cümle: `false` gizler. */
  sentence?: boolean | undefined;
  /** Writes the sentence (and preset labels) yourself: `(rule, locale, dtstart) => text`. @tr Cümleyi (ve kalıp adlarını) kendiniz yazın: `(rule, locale, dtstart) => metin`. */
  describe?: ((rule: RRule, locale: string, dtstart: string) => string) | undefined;
  /** How many next dates the preview lists (default 6); 0 hides it. @tr Önizlemenin listelediği sonraki tarih sayısı (varsayılan 6); 0 gizler. */
  previewCount?: MaybeFn<number | undefined>;
  /** The preview starts here (ISO; default: today or the start, whichever is later). @tr Önizleme buradan başlar (ISO; varsayılan: bugün ya da başlangıç, hangisi sonraysa). */
  previewFrom?: MaybeFn<string | undefined>;
  /** Draws one date of the preview: `(iso, index) => node`. @tr Önizlemedeki bir tarihi çizer: `(iso, index) => node`. */
  renderOccurrence?: ((iso: string, index: number) => unknown) | undefined;
  /** Texts (translated defaults). @tr Metinler (varsayılanlar çevrilir). */
  labels?: RecurrenceLabels | undefined;
  /** Motion: `false` / "none" off, `true` default, or `{ enter, exit, duration, stagger, reveal }`. Reduced motion is respected. @tr Hareket: `false` / "none" kapalı, `true` varsayılan ya da `{ enter, exit, duration, stagger, reveal }`. Azaltılmış hareket tercihine uyulur. */
  motion?: MaybeFn<boolean | "none" | RecurrenceMotion | undefined>;
  /** Theme colour token of the chips, marks and dates (default: the accent). @tr Çiplerin, işaretlerin ve tarihlerin tema renk belirteci (varsayılan: vurgu rengi). */
  color?: ColorToken | undefined;
}

const PRESETS: readonly RecurrencePreset[] = ["daily", "weekdays", "weekly", "monthly", "yearly", "custom"];
const core = (r: RRule): string => formatRRule({ ...r, count: undefined, until: undefined, wkst: undefined });
const safe = (s: string | null | undefined): { rule: RRule | null; error: string | null } => {
  if (!s) return { rule: null, error: null };
  try { return { rule: parseRRule(s), error: null }; } catch (e) { return { rule: null, error: (e as Error).message }; }
};
// the order of the weekday codes by `firstDay`
const weekOrder = (fd: number): Weekday[] => Array.from({ length: 7 }, (_, i) => WEEKDAYS[(fd + i) % 7]!);
const sortDays = (bd: ByDay[]): ByDay[] => [...bd].sort((a, b) => ((WEEKDAYS.indexOf(a.day) + 6) % 7) - ((WEEKDAYS.indexOf(b.day) + 6) % 7));

/**
 * `<RecurrenceEditor bind:value={$rrule} dtstart="2026-03-10T19:00" />` — presets, custom part, end, sentence and the
 * next dates; `parseRRule` / `formatRRule` / `expandRRule` / `describeRRule` are exported for your own use.
 */
export function RecurrenceEditor(props: RecurrenceEditorProps): Element {
  const [get, set] = model<string | null>(props, null);
  const loc = (): string => val(props.locale) ?? locale();
  const start = (): string => val(props.dtstart) ?? todayIso();
  const startDay = (): IsoDate => start().slice(0, 10);
  const fd = (): number => props.firstDay ?? firstDayOf(loc());
  const L = (k: keyof RecurrenceLabels, d: () => string): string => val(props.labels?.[k]) ?? d();
  const say = (r: RRule): string => (props.describe ? props.describe(r, loc(), start()) : describeRRule(r, loc(), { dtstart: start() }));
  const off = (): boolean => locked(props);
  const m = (): RecurrenceMotion | null => { const x = val(props.motion); return still(x as unknown) ? null : typeof x === "object" && x ? x : {}; };

  const parsed = computed(() => safe(get()));
  const ord = computed(() => weekdayOrdinal(startDay()));
  const fallback = (): RRule => ({ freq: "WEEKLY", byDay: [{ day: ord().day }] });
  const rule = computed<RRule>(() => parsed().rule ?? fallback());
  const write = (r: RRule): void => { if (!off()) set(formatRRule(r)); };
  const patch = (p: Partial<RRule>): void => write({ ...untrack(rule), ...p });

  // ---- presets ----
  const presetRule = (p: RecurrencePreset): RRule | null => {
    const o = ord();
    switch (p) {
      case "daily": return { freq: "DAILY" };
      case "weekdays": return { freq: "WEEKLY", byDay: ["MO", "TU", "WE", "TH", "FR"].map((day) => ({ day: day as Weekday })) };
      case "weekly": return { freq: "WEEKLY", byDay: [{ day: o.day }] };
      case "monthly": return { freq: "MONTHLY", byDay: [{ day: o.day, n: o.n > 4 ? -1 : o.n }] };
      case "yearly": return { freq: "YEARLY" };
      default: return null;
    }
  };
  const presetList = computed(() => {
    if (props.presets === false) return [];
    return (props.presets ?? PRESETS).map((p) => {
      if (typeof p === "object") { const r = safe(p.value).rule; return { value: p.value, label: p.label ?? (r ? say(r) : p.value), rule: r }; }
      const r = presetRule(p);
      return { value: p, label: r ? say(r) : L("custom", () => t`Custom…`), rule: r };
    });
  });
  const customOpen = signal(props.custom === true);
  const preset = computed(() => {
    const c = core(rule());
    const hit = presetList().find((p) => p.rule && core(p.rule) === c);
    return customOpen() || !hit ? "custom" : hit.value;
  });
  const pickPreset = (v: unknown): void => {
    if (v === "custom") { customOpen.set(true); return; }
    const p = untrack(presetList).find((x) => x.value === v);
    if (!p?.rule) return;
    customOpen.set(props.custom === true);
    const cur = untrack(rule);
    write({ ...p.rule, count: cur.count, until: cur.until, wkst: cur.wkst });
  };

  // ---- custom part ----
  const freqOptions = (): { value: Freq; label: string }[] => [
    { value: "DAILY", label: L("day", () => t`day`) }, { value: "WEEKLY", label: L("week", () => t`week`) },
    { value: "MONTHLY", label: L("month", () => t`month`) }, { value: "YEARLY", label: L("year", () => t`year`) },
  ];
  const setFreq = (f: Freq): void => {
    const cur = untrack(rule), o = untrack(ord);
    const keep = { interval: cur.interval, count: cur.count, until: cur.until, wkst: cur.wkst };
    write(f === "WEEKLY" ? { freq: f, ...keep, byDay: cur.byDay?.filter((x) => !x.n).length ? cur.byDay.filter((x) => !x.n) : [{ day: o.day }] }
      : f === "MONTHLY" ? { freq: f, ...keep, byMonthDay: [Number(untrack(startDay).slice(8))] }
        : { freq: f, ...keep });
  };
  // the day of the month, its n-th weekday, or its last weekday (monthly and yearly)
  type Mode = "day" | "nth" | "last";
  const mode = computed<Mode>(() => { const bd = rule().byDay?.[0]; return bd?.n === -1 ? "last" : bd?.n ? "nth" : "day"; });
  const modeRule = (md: Mode, f: Freq): RRule => {
    const o = ord(), [, mon, d] = startDay().split("-").map(Number) as [number, number, number];
    const base: RRule = { freq: f, ...(f === "YEARLY" ? { byMonth: [mon] } : null) };
    return md === "day" ? { ...base, byMonthDay: [d] } : { ...base, byDay: [{ day: o.day, n: md === "last" ? -1 : o.n }] };
  };
  const modeOptions = computed(() => {
    const f = rule().freq === "YEARLY" ? "YEARLY" : "MONTHLY", o = ord();
    const modes: Mode[] = ["day", ...(o.n <= 4 ? ["nth" as Mode] : []), ...(o.last ? ["last" as Mode] : [])];
    return modes.map((md) => ({ value: md, label: say(modeRule(md, f)) }));
  });
  const setMode = (md: Mode): void => { const cur = untrack(rule); write({ ...modeRule(md, cur.freq), interval: cur.interval, count: cur.count, until: cur.until, wkst: cur.wkst }); };
  const dayOptions = computed(() => { const names = weekdayNames(loc(), fd(), "short"), long = weekdayNames(loc(), fd(), "long"); return weekOrder(fd()).map((d, i) => ({ value: d, label: names[i]!, title: long[i] })); });
  const chosenDays = computed(() => (rule().byDay ?? []).filter((x) => !x.n).map((x) => x.day));

  // ---- ends ----
  type End = "never" | "count" | "until";
  const end = computed<End>(() => (rule().count != null ? "count" : rule().until ? "until" : "never"));
  const setEnd = (e: End): void => {
    const cur = untrack(rule);
    write({ ...cur, count: e === "count" ? cur.count ?? 10 : undefined, until: e === "until" ? cur.until ?? addMonths(untrack(startDay), 3) : undefined });
  };

  // ---- sentence and preview ----
  const sentence = computed(() => (parsed().error ? L("invalid", () => t`This rule cannot be read.`) : say(rule())));
  const count = (): number => val(props.previewCount) ?? 6;
  const from = (): string => { const f = val(props.previewFrom); if (f) return f; const s = startDay(), today = todayIso(); return s > today ? s : today; };
  const dates = computed(() => (count() > 0 ? expandRRule(rule(), start(), { from: from(), limit: count() }) : []));
  const nice = (iso: string): { wd: string; day: string; mon: string; year: string | null; time: string | null } => {
    const d = utcDate(iso.slice(0, 10)), l = loc();
    return {
      wd: dateFormat(l, { weekday: "short" }).format(d), day: String(d.getUTCDate()), mon: dateFormat(l, { month: "short" }).format(d),
      year: iso.slice(0, 4) !== todayIso().slice(0, 4) ? iso.slice(0, 4) : null, time: iso.length > 10 ? iso.slice(11, 16) : null,
    };
  };
  const full = (iso: string): string => dateFormat(loc(), { dateStyle: "full" }).format(utcDate(iso.slice(0, 10))) + (iso.length > 10 ? ` ${iso.slice(11, 16)}` : "");

  // ---- motion ----
  const reveal = (el: HTMLElement): void => {
    const x = untrack(m);
    if (!x || x.reveal === false) return;
    if (typeof x.reveal === "function") { x.reveal(el); return; }
    play(el, motionPreset("rise"), { duration: 280, easing: "expo" });
  };

  // ---- parts ----
  const ids = { presets: uid("m-rrule-p"), every: uid("m-rrule-e"), days: uid("m-rrule-d"), mode: uid("m-rrule-m"), ends: uid("m-rrule-n"), next: uid("m-rrule-x") };
  const label = (id: string, k: keyof RecurrenceLabels, d: () => string): Element => h("span", { class: "m-rrule-label", id }, () => L(k, d));
  const showCustom = computed(() => props.custom !== false && (props.custom === true || preset() === "custom" || props.presets === false));
  const section = (cls: string, shown: () => boolean, ...kids: unknown[]): HTMLElement => {
    const el = h("div", { class: `m-rrule-section ${cls}`, hidden: () => !shown() }, ...kids) as HTMLElement;
    let was = untrack(shown);
    effect(() => { const s = shown(); untrack(() => { if (s && !was) reveal(el); was = s; }); });
    return el;
  };

  const presetsPart = props.presets === false ? null : h("div", { class: "m-rrule-presets" },
    label(ids.presets, "presets", () => t`Repeat`),
    h(RadioGroup, { variant: "chip" as const, inline: true, labelledby: ids.presets, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
      options: () => presetList().map((p) => ({ value: p.value, label: p.label })), get value() { return preset(); }, onChange: pickPreset }));

  const customPart = section("m-rrule-custom", showCustom,
    h("div", { class: "m-rrule-row" },
      label(ids.every, "every", () => t`Every`),
      h(IntInput, { class: "m-rrule-interval", min: 1, max: 999, get "aria-label"() { return L("every", () => t`Every`); }, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
        get value() { return rule().interval ?? 1; }, onChange: (n: number | null) => patch({ interval: n && n > 1 ? n : undefined }) }),
      h(Segmented, { class: "m-rrule-freq", size: "sm" as const, labelledby: ids.every, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
        options: freqOptions, get value() { return rule().freq; }, onChange: (f: unknown) => setFreq(f as Freq) })),
    section("m-rrule-days", () => rule().freq === "WEEKLY",
      label(ids.days, "weekdays", () => t`On days`),
      h(CheckboxGroup, { variant: "chip" as const, inline: true, labelledby: ids.days, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
        options: () => dayOptions(), get value() { return chosenDays(); },
        onChange: (v: unknown) => { const list = (v as Weekday[]) ?? []; patch({ byDay: list.length ? sortDays(list.map((day) => ({ day }))) : undefined }); } })),
    section("m-rrule-mode", () => rule().freq === "MONTHLY" || rule().freq === "YEARLY",
      label(ids.mode, "monthMode", () => t`Which day`),
      h(RadioGroup, { variant: "chip" as const, inline: true, labelledby: ids.mode, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
        options: () => modeOptions(), get value() { return mode(); }, onChange: (v: unknown) => setMode(v as Mode) })));

  const endsPart = props.ends === false ? null : h("div", { class: "m-rrule-section m-rrule-ends" },
    h("div", { class: "m-rrule-row" },
      label(ids.ends, "ends", () => t`Ends`),
      h(Segmented, { class: "m-rrule-end", size: "sm" as const, labelledby: ids.ends, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
        options: () => [{ value: "never", label: L("never", () => t`Never`) }, { value: "count", label: L("after", () => t`After`) }, { value: "until", label: L("onDate", () => t`On date`) }],
        get value() { return end(); }, onChange: (e: unknown) => setEnd(e as End) }),
      section("m-rrule-count", () => end() === "count",
        h(IntInput, { class: "m-rrule-count-input", min: 1, max: 9999, get "aria-label"() { return L("times", () => t`times`); }, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
          get value() { return rule().count ?? 10; }, onChange: (n: number | null) => patch({ count: n && n > 0 ? n : 1, until: undefined }) }),
        h("span", { class: "m-rrule-unit" }, () => L("times", () => t`times`))),
      section("m-rrule-until", () => end() === "until",
        h(DatePicker, { class: "m-rrule-until-input", get locale() { return loc(); }, get min() { return startDay(); }, get "aria-label"() { return L("onDate", () => t`On date`); }, get disabled() { return !!props.disabled; }, get readonly() { return !!props.readonly; },
          get value() { return rule().until?.slice(0, 10) ?? null; }, onChange: (d: string | null) => { if (d) patch({ until: d, count: undefined }); } }))));

  const sentenceEl = props.sentence === false ? null : h("p", { class: () => cx("m-rrule-sentence", parsed().error && "is-invalid"), "aria-live": "polite", title: () => parsed().error ?? null }, sentence) as HTMLElement | null;
  if (sentenceEl) effect(() => { sentence(); untrack(() => { if (sentenceEl.isConnected) reveal(sentenceEl); }); });

  // the preview: one list item per date, kept by date so moves and new dates animate (animateList)
  const list = h("ol", { class: "m-rrule-list", "aria-labelledby": ids.next }) as HTMLElement;
  const items = new Map<string, HTMLElement>();
  effect(() => {
    const ds = dates();
    untrack(() => {
      const next = ds.map((iso, i) => {
        let li = items.get(iso);
        if (!li) {
          const n = nice(iso);
          li = h("li", { class: "m-rrule-date", "data-date": iso, "aria-label": full(iso) },
            props.renderOccurrence ? props.renderOccurrence(iso, i) : [
              h("span", { class: "m-rrule-wd", "aria-hidden": "true" }, n.wd),
              h("span", { class: "m-rrule-day", "aria-hidden": "true" }, n.day),
              h("span", { class: "m-rrule-mon", "aria-hidden": "true" }, n.year ? `${n.mon} ${n.year}` : n.mon),
              n.time ? h("span", { class: "m-rrule-time", "aria-hidden": "true" }, n.time) : null,
            ]) as HTMLElement;
          items.set(iso, li);
        }
        return li;
      });
      for (const [k, el] of items) if (!ds.includes(k)) { items.delete(k); el.remove(); }
      next.forEach((el, i) => { if (list.children[i] !== el) list.insertBefore(el, list.children[i] ?? null); });
    });
  });
  effect(() => {
    const x = m();
    if (!x || !count()) return;
    const stop = animateList(list, { enter: x.enter ?? "rise", exit: x.exit ?? "fade", duration: x.duration ?? 420, stagger: x.stagger ?? 30 });
    onCleanup(stop);
  });
  const previewPart = h("div", { class: "m-rrule-preview", hidden: () => count() <= 0 },
    h("span", { class: "m-rrule-label", id: ids.next }, () => L("next", () => t`Next dates`)),
    list,
    h("p", { class: "m-rrule-none", hidden: () => dates().length > 0 }, () => L("none", () => t`No more dates.`)));

  return h("div", {
    class: () => cx("m-rrule", off() && "is-locked", props.class), "data-m-color": () => colorAttr(props.color), role: "group",
    "aria-label": () => props["aria-label"] ?? props.ariaLabel ?? null, "aria-labelledby": () => props.labelledby ?? null, id: props.id ?? undefined,
  }, presetsPart, customPart, endsPart, sentenceEl, previewPart) as Element;
}
