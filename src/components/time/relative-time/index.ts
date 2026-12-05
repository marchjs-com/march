// RelativeTime (march/time): "3 min ago", "in 2 hours", "yesterday" in a <time datetime> element that keeps itself
// true. Every RelativeTime on the page shares one clock (./scheduler.ts): each says when its text next changes — every
// second under a minute, every minute under an hour, every hour under a day… — one timer serves them all, and nothing
// runs while the tab is hidden. Intl.RelativeTimeFormat writes the words (numeric auto / always, long / short /
// narrow); past a threshold the text becomes an absolute date; the full date is the title (or a Tooltip). The number
// rolls gently when it changes (CountRoll, motion engine); a `now` clock makes tests and server time exact.
import "./relative-time.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { locale, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { Played } from "../../../motion/play.ts";
import { CountRoll } from "../../social/count-roll/index.ts";
import { Tooltip } from "../../overlays/tooltip/index.ts";
import { relativeJob, relativeClock } from "./scheduler.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { relativeClock };

/** The units RelativeTime counts in, smallest first. */
export type RelativeUnit = "second" | "minute" | "hour" | "day" | "week" | "month" | "year";

const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const SIZES: Record<RelativeUnit, number> = { second: SECOND, minute: MINUTE, hour: HOUR, day: DAY, week: 7 * DAY, month: 30.436875 * DAY, year: 365.2425 * DAY };
const ORDER: RelativeUnit[] = ["second", "minute", "hour", "day", "week", "month", "year"];
const LONGEST = 6 * HOUR;

/** What a distance reads as: the nearest whole number of the largest unit that fits, and the ms until that changes. */
export interface RelativeParts { value: number; unit: RelativeUnit; wait: number }

/**
 * `diff` = the moment − now (ms; negative in the past) → `{ value: -3, unit: "minute", wait }` ("3 minutes ago", changes
 * in `wait` ms). The value is rounded ("in 1 h 59 min" reads "in 2 hours"); a count that rounds up to the next unit
 * becomes that unit ("59 min 40 s ago" reads "1 hour ago").
 */
export function relativeParts(diff: number, minUnit: RelativeUnit = "second", maxUnit: RelativeUnit = "year"): RelativeParts {
  const a = Math.abs(diff), lo = ORDER.indexOf(minUnit), hi = Math.max(lo, ORDER.indexOf(maxUnit));
  let i = hi;
  while (i > lo && a < SIZES[ORDER[i]!]) i--;
  const base = SIZES[ORDER[i]!], up = i < hi ? ORDER[i + 1] : undefined, vb = Math.round(a / base);
  // the text changes when the base count crosses a half (or the base unit changes): as the distance grows in the past
  // or shrinks in the future
  let wait = diff > 0 ? a - (vb - 0.5) * base + 1 : (vb + 0.5) * base - a;
  if (diff > 0 && i > lo) wait = Math.min(wait, a - base + 1);
  if (diff <= 0 && up) wait = Math.min(wait, SIZES[up] - a);
  let unit = ORDER[i]!, v = vb;
  if (up && vb * base >= SIZES[up]) { unit = up; v = Math.round(a / SIZES[up]); }
  return { value: (diff < 0 ? -1 : 1) * v, unit, wait: Math.max(1, Math.min(Math.ceil(wait), LONGEST)) };
}

/** Own motion of the changing number: `(numberEl, from, to) => playback`. */
export type RelativeTimeMotion = boolean | "none" | ((el: HTMLElement, from: string, to: string) => Played | void);

export interface RelativeTimeProps {
  /** The moment: a Date, epoch ms or an ISO text (or an accessor). @tr An: Date, epoch ms ya da ISO metin (ya da erişimci). */
  date: MaybeFn<Date | number | string | null | undefined>;
  /** The clock: `() => epoch ms or Date` (default now). Tests pass a fixed date; a clock that reads a signal redraws at once. @tr Saat: `() => epoch ms ya da Date` (varsayılan şimdi). Testler sabit bir tarih verir; sinyal okuyan saat hemen yeniden çizer. */
  now?: (() => number | Date) | undefined;
  /** "auto" (default: "yesterday", "now") or "always" ("1 day ago", "in 0 seconds"). @tr "auto" (varsayılan: "dün", "şimdi") ya da "always" ("1 gün önce", "0 saniye içinde"). */
  numeric?: MaybeFn<"auto" | "always" | undefined>;
  /** Length of the words: "long" (default, "3 minutes ago"), "short" ("3 min. ago") or "narrow" ("3m ago"). @tr Kelimelerin uzunluğu: "long" (varsayılan, "3 dakika önce"), "short" ("3 dk. önce") ya da "narrow". */
  format?: MaybeFn<"long" | "short" | "narrow" | undefined>;
  /** Smallest unit (default "second"; "minute" shows "this minute" instead of seconds). @tr En küçük birim (varsayılan "second"; "minute" saniye yerine "bu dakika" gösterir). */
  minUnit?: RelativeUnit | undefined;
  /** Largest unit (default "year"; "day" says "45 days ago"). @tr En büyük birim (varsayılan "year"; "day" "45 gün önce" der). */
  maxUnit?: RelativeUnit | undefined;
  /** ms from now after which an absolute date is shown instead (default 30 days); `false` never. @tr Şimdiden bu kadar ms uzaktaysa göreli yerine tarih gösterilir (varsayılan 30 gün); `false` hiçbir zaman. */
  absoluteAfter?: MaybeFn<number | false | undefined>;
  /** The absolute date: Intl options (default `{ dateStyle: "medium" }`) or `(date) => text`. @tr Mutlak tarih: Intl seçenekleri (varsayılan `{ dateStyle: "medium" }`) ya da `(date) => metin`. */
  absoluteFormat?: Intl.DateTimeFormatOptions | ((date: Date) => string) | undefined;
  /** The full date on hover: "title" (default, the native hint), "tooltip" (a March Tooltip, on keyboard focus too) or `false`. @tr Üzerine gelince tam tarih: "title" (varsayılan, tarayıcının ipucu), "tooltip" (March Tooltip'i, klavye odağında da) ya da `false`. */
  tip?: "title" | "tooltip" | false | undefined;
  /** The full date's format: Intl options (default `{ dateStyle: "full", timeStyle: "short" }`) or `(date) => text`. @tr Tam tarihin biçimi: Intl seçenekleri (varsayılan `{ dateStyle: "full", timeStyle: "short" }`) ya da `(date) => metin`. */
  tipFormat?: Intl.DateTimeFormatOptions | ((date: Date) => string) | undefined;
  /** Time zone of the absolute and the full date (default: the device's). @tr Mutlak ve tam tarihin saat dilimi (varsayılan: cihazınki). */
  timeZone?: string | undefined;
  /** Locale of the words and dates (default: the app locale). @tr Kelimelerin ve tarihlerin dili (varsayılan: uygulamanın dili). */
  locale?: MaybeFn<string | undefined>;
  /** Your own text: `(date, now, parts) => text`; return null for the default (parts is null while absolute). @tr Kendi metniniz: `(date, now, parts) => metin`; varsayılan için null döndürün (mutlakken parts null). */
  formatter?: ((date: Date, now: Date, parts: RelativeParts | null) => string | null | undefined) | undefined;
  /** The number rolls when it changes within a unit (default true; reduced motion respected). `false`, "none": it changes at once; a function plays your own. @tr Sayı aynı birimde değişince döner (varsayılan true; azaltılmış hareket tercihine uyulur). `false`, "none": hemen değişir; işlev kendi hareketinizi oynatır. */
  motion?: MaybeFn<RelativeTimeMotion | undefined>;
  /** Extra classes on the <time> element. @tr <time> öğesine eklenen sınıflar. */
  class?: ClassProp;
}

const toMs = (v: unknown): number => (v instanceof Date ? v.getTime() : typeof v === "number" ? v : typeof v === "string" && v ? Date.parse(v) : NaN);
const rtfs = new Map<string, Intl.RelativeTimeFormat>();
const rtf = (l: string, numeric: "auto" | "always", width: "long" | "short" | "narrow"): Intl.RelativeTimeFormat => {
  const k = `${l}|${numeric}|${width}`;
  let f = rtfs.get(k);
  if (!f) { try { f = new Intl.RelativeTimeFormat(l, { numeric, style: width }); } catch { f = new Intl.RelativeTimeFormat("en", { numeric, style: width }); } rtfs.set(k, f); }
  return f;
};
const dtfs = new Map<string, Intl.DateTimeFormat>();
const dateText = (d: Date, l: string, o: Intl.DateTimeFormatOptions | ((date: Date) => string), zone: string | undefined): string => {
  if (typeof o === "function") return o(d);
  const k = `${l}|${zone ?? ""}|${JSON.stringify(o)}`;
  let f = dtfs.get(k);
  if (!f) { try { f = new Intl.DateTimeFormat(l, { ...o, ...(zone ? { timeZone: zone } : null) }); } catch { f = new Intl.DateTimeFormat("en", o); } dtfs.set(k, f); }
  return f.format(d);
};
const NUMBER_PARTS = new Set(["integer", "group", "decimal", "fraction", "minusSign", "plusSign"]);

/**
 * `<RelativeTime date={post.createdAt} />` → `<time datetime="2026-06-15T09:57:00.000Z" title="Monday, 15 June 2026 at 12:57">3 minutes ago</time>`,
 * kept true by one shared clock.
 */
export function RelativeTime(props: RelativeTimeProps): unknown {
  const tick = signal(0);
  const loc = (): string => val(props.locale) ?? locale();
  const nowMs = (): number => { tick(); const n = props.now ? props.now() : Date.now(); return n instanceof Date ? n.getTime() : n; };
  const target = computed(() => toMs(val(props.date)));
  // what is shown: the parts (null while absolute or invalid) and the ms until it changes
  const state = computed(() => {
    const d = target(), n = nowMs();
    if (!Number.isFinite(d)) return { parts: null, wait: Infinity, absolute: false, n };
    const diff = d - n, a = Math.abs(diff), after = val(props.absoluteAfter) ?? 30 * DAY;
    if (after !== false && a >= after) return { parts: null, wait: diff > 0 ? a - after + 1 : Infinity, absolute: true, n };
    const parts = relativeParts(diff, props.minUnit, props.maxUnit);
    return { parts, wait: after !== false && diff > 0 ? Math.min(parts.wait, Math.max(1, a - after + 1)) : parts.wait, absolute: false, n };
  });
  // the one shared clock wakes us when the text changes
  const job = relativeJob(() => tick.set(tick.peek() + 1));
  onCleanup(() => job.stop());
  effect(() => { const w = state().wait; untrack(() => job.next(w)); });

  // the words: [before the number, the number, after it] (the number is empty for "yesterday", "now", a date)
  const pieces = computed((): [string, string, string] => {
    const s = state(), d = target();
    if (!Number.isFinite(d)) return ["", "", ""];
    const date = new Date(d), l = loc();
    const own = props.formatter?.(date, new Date(s.n), s.parts);
    if (own != null) return [own, "", ""];
    if (!s.parts) return [dateText(date, l, props.absoluteFormat ?? { dateStyle: "medium" }, props.timeZone), "", ""];
    const fmt = rtf(l, val(props.numeric) ?? "auto", val(props.format) ?? "long").formatToParts(s.parts.value, s.parts.unit);
    let before = "", num = "", after = "";
    for (const p of fmt) {
      if (NUMBER_PARTS.has(p.type) && !after) num += p.value;
      else if (num) after += p.value;
      else before += p.value;
    }
    return [before, num, after];
  });
  const iso = (): string | null => { const d = target(); return Number.isFinite(d) ? new Date(d).toISOString() : null; };
  const full = (): string => { const d = target(); return Number.isFinite(d) ? dateText(new Date(d), loc(), props.tipFormat ?? { dateStyle: "full", timeStyle: "short" }, props.timeZone) : ""; };

  // the number: CountRoll rolls it while the unit stays (3 → 4 minutes); a new unit is drawn at once; an own motion
  // gets plain text it animates itself (switching between them swaps the part)
  let lastUnit: string | null = null, lastNum = "";
  const rollNow = signal(false);
  const numberEl = h("span", { class: "m-reltime-num" }) as HTMLElement;
  const value = computed(() => { const [, num] = pieces(); return num ? Number(num.replace(/[^\d]/g, "")) : null; });
  // both parts are made here, once (made inside the effect they would be disposed with its next run)
  const rollPart = h(CountRoll, { value, format: "full", formatter: () => untrack(pieces)[1], spoken: () => untrack(pieces)[1], roll: () => rollNow.peek() }) as Node;
  const ownPart = h("span", { class: "m-reltime-own" }) as HTMLElement;
  effect(() => {
    const [, num] = pieces(), s = state(), m = val(props.motion);
    untrack(() => {
      const unit = s.parts ? s.parts.unit : null;
      const same = unit != null && unit === lastUnit && num !== lastNum && lastNum !== "";
      if (typeof m === "function") {
        if (ownPart.parentNode !== numberEl) numberEl.replaceChildren(ownPart);
        ownPart.textContent = num;
        if (same && !still(m)) m(ownPart, lastNum, num);
      } else {
        rollNow.set(same && m !== false && m !== "none");
        if (rollPart.parentNode !== numberEl) numberEl.replaceChildren(rollPart);
      }
      lastUnit = unit; lastNum = num;
    });
  });

  const tipMode = props.tip ?? "title";
  const root = h("time", {
    class: () => cx("m-reltime", state().absolute && "is-absolute", val(props.class)),
    datetime: iso, title: tipMode === "title" ? full : null,
  },
  h("span", { class: "m-reltime-text" }, () => pieces()[0]),
  () => (pieces()[1] ? numberEl : null),
  h("span", { class: "m-reltime-text" }, () => pieces()[2]));
  return tipMode === "tooltip" ? h(Tooltip, { text: full }, root) : root;
}
