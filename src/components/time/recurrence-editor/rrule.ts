// RRULE (RFC 5545, a subset) without a DOM: parse, write, expand and describe. FREQ DAILY / WEEKLY / MONTHLY / YEARLY,
// INTERVAL, BYDAY (with ordinals: 2TU, -1FR), BYMONTHDAY (negative from the month's end), BYMONTH, COUNT, UNTIL, WKST.
// Dates are ISO strings ("2026-03-14", "2026-03-14T09:30"); arithmetic runs on UTC day numbers, so DST never shifts a
// day and an occurrence keeps the time of day of its start (floating time, as a calendar shows it).
// Unknown parts (BYSETPOS, BYHOUR…) are kept in `other` and written back unchanged, but not expanded.

export type Freq = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
export type Weekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";
/** One BYDAY entry: a weekday, with an ordinal inside the month / year (`n: 2` second, `n: -1` last) or without one. */
export interface ByDay { day: Weekday; n?: number | undefined }
/** A parsed RRULE. `until` is ISO: "2026-12-31" or "2026-12-31T23:59:59Z". */
export interface RRule {
  freq: Freq;
  interval?: number | undefined;
  byDay?: ByDay[] | undefined;
  byMonthDay?: number[] | undefined;
  byMonth?: number[] | undefined;
  count?: number | undefined;
  until?: string | undefined;
  wkst?: Weekday | undefined;
  /** Parts this module does not expand, kept as written (`{ BYSETPOS: "-1" }`). */
  other?: Record<string, string> | undefined;
}
/** Options of expandRRule. */
export interface ExpandOptions {
  /** First date (or date-time) to return; earlier occurrences still count for COUNT. */
  from?: string | undefined;
  /** Last date (or date-time) to return. */
  to?: string | undefined;
  /** Most occurrences returned (default 100). */
  limit?: number | undefined;
}

/** The RRULE weekday codes in week order from Sunday (index = Date.getDay()). */
export const WEEKDAYS: readonly Weekday[] = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const FREQS: readonly Freq[] = ["DAILY", "WEEKLY", "MONTHLY", "YEARLY"];
const wdIndex = (d: Weekday): number => WEEKDAYS.indexOf(d);

const int = (key: string, v: string, lo: number, hi: number, zero = true): number => {
  if (!/^[+-]?\d+$/.test(v)) throw new Error(`RRULE: ${key} must be a whole number, not "${v}"`);
  const n = Number(v);
  if (n < lo || n > hi || (!zero && n === 0)) throw new Error(`RRULE: ${key}=${v} is out of range`);
  return n;
};
const list = (v: string): string[] => v.split(",").map((x) => x.trim()).filter(Boolean);

function parseUntil(v: string): string {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(v) ?? /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?(Z?))?$/.exec(v);
  if (!m) throw new Error(`RRULE: UNTIL "${v}" is not a date`);
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  return m[4] ? `${date}T${m[4]}:${m[5]}:${m[6] ?? "00"}${m[7] ?? ""}` : date;
}
const writeUntil = (u: string): string => u.replace(/[-:]/g, "").replace(/^(\d{8}T\d{4})$/, "$100");

/** Read an RRULE ("FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;COUNT=10", "RRULE:" prefix allowed). Throws on a broken rule. */
export function parseRRule(text: string): RRule {
  const src = String(text ?? "").trim().replace(/^RRULE:/i, "");
  const rule: Partial<RRule> & { other?: Record<string, string> } = {};
  for (const part of src.split(";")) {
    if (!part.trim()) continue;
    const eq = part.indexOf("=");
    if (eq < 1) throw new Error(`RRULE: "${part}" is not KEY=VALUE`);
    const key = part.slice(0, eq).trim().toUpperCase(), v = part.slice(eq + 1).trim().toUpperCase();
    switch (key) {
      case "FREQ":
        if (!(FREQS as readonly string[]).includes(v)) throw new Error(`RRULE: FREQ=${v} is not supported`);
        rule.freq = v as Freq; break;
      case "INTERVAL": rule.interval = int(key, v, 1, 10000); break;
      case "COUNT": rule.count = int(key, v, 1, 100000); break;
      case "UNTIL": rule.until = parseUntil(v); break;
      case "WKST":
        if (!(WEEKDAYS as readonly string[]).includes(v)) throw new Error(`RRULE: WKST=${v} is not a weekday`);
        rule.wkst = v as Weekday; break;
      case "BYMONTH": rule.byMonth = list(v).map((x) => int(key, x, 1, 12)); break;
      case "BYMONTHDAY": rule.byMonthDay = list(v).map((x) => int(key, x, -31, 31, false)); break;
      case "BYDAY":
        rule.byDay = list(v).map((x) => {
          const m = /^([+-]?\d{1,2})?(MO|TU|WE|TH|FR|SA|SU)$/.exec(x);
          if (!m) throw new Error(`RRULE: BYDAY "${x}" is not a weekday`);
          return m[1] ? { day: m[2] as Weekday, n: int(key, m[1], -53, 53, false) } : { day: m[2] as Weekday };
        });
        break;
      default: (rule.other ??= {})[key] = v;
    }
  }
  if (!rule.freq) throw new Error("RRULE: FREQ is missing");
  if (rule.count != null && rule.until != null) throw new Error("RRULE: COUNT and UNTIL cannot both be given");
  return rule as RRule;
}

/** Write a rule as an RRULE value (no "RRULE:" prefix), parts in a fixed order; INTERVAL=1 is left out. */
export function formatRRule(rule: RRule): string {
  const out = [`FREQ=${rule.freq}`];
  if (rule.interval && rule.interval !== 1) out.push(`INTERVAL=${rule.interval}`);
  if (rule.byDay?.length) out.push(`BYDAY=${rule.byDay.map((d) => (d.n ? `${d.n}${d.day}` : d.day)).join(",")}`);
  if (rule.byMonthDay?.length) out.push(`BYMONTHDAY=${rule.byMonthDay.join(",")}`);
  if (rule.byMonth?.length) out.push(`BYMONTH=${rule.byMonth.join(",")}`);
  if (rule.count != null) out.push(`COUNT=${rule.count}`);
  else if (rule.until) out.push(`UNTIL=${writeUntil(rule.until)}`);
  if (rule.wkst) out.push(`WKST=${rule.wkst}`);
  for (const [k, v] of Object.entries(rule.other ?? {})) out.push(`${k}=${v}`);
  return out.join(";");
}

// ---- day numbers (days since 1970-01-01, UTC) ----
const DAY = 86400000;
const dayOf = (y: number, m: number, d: number): number => Date.UTC(y, m - 1, d) / DAY;
const ymdOf = (n: number): [number, number, number] => { const d = new Date(n * DAY); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()]; };
const isoDay = (n: number): string => { const [y, m, d] = ymdOf(n); return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`; };
const wdOf = (n: number): number => (((n + 4) % 7) + 7) % 7; // 1970-01-01 was a Thursday (4)
const monthLen = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
const parseDay = (iso: string): number => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number) as [number, number, number]; return dayOf(y, m, d); };

/** Days with weekday `wd` between two day numbers (inclusive), the n-th of them (from the end when negative) or all. */
function weekdaysIn(a: number, b: number, wd: number, n: number | undefined): number[] {
  const first = a + ((wd - wdOf(a) + 7) % 7);
  const all: number[] = [];
  for (let d = first; d <= b; d += 7) all.push(d);
  if (!n) return all;
  const x = n > 0 ? all[n - 1] : all[all.length + n];
  return x == null ? [] : [x];
}

// the days of one month a rule gives (BYMONTHDAY and BYDAY intersect when both are there)
function monthDays(y: number, m: number, rule: RRule, startDom: number, ordinalInMonth = true): number[] {
  const len = monthLen(y, m), a = dayOf(y, m, 1), b = a + len - 1;
  const md = rule.byMonthDay?.length ? rule.byMonthDay.map((v) => (v > 0 ? v : len + 1 + v)).filter((v) => v >= 1 && v <= len).map((v) => a + v - 1) : null;
  const bd = rule.byDay?.length ? rule.byDay.flatMap((x) => weekdaysIn(a, b, wdIndex(x.day), ordinalInMonth ? x.n : undefined)) : null;
  if (md && bd) return md.filter((d) => bd.includes(d));
  if (md) return md;
  if (bd) return bd;
  return startDom <= len ? [a + startDom - 1] : [];
}

/** The candidate days of the k-th period of a rule (unsorted, may contain days before the start). */
function period(rule: RRule, k: number, start: number): number[] {
  const step = Math.max(1, rule.interval ?? 1);
  const [y0, m0, d0] = ymdOf(start);
  const inMonth = (d: number): boolean => !rule.byMonth?.length || rule.byMonth.includes(ymdOf(d)[1]);
  switch (rule.freq) {
    case "DAILY": {
      const d = start + k * step;
      if (!inMonth(d)) return [];
      if (rule.byMonthDay?.length) { const [y, m, dd] = ymdOf(d), len = monthLen(y, m); if (!rule.byMonthDay.some((v) => (v > 0 ? v : len + 1 + v) === dd)) return []; }
      if (rule.byDay?.length && !rule.byDay.some((x) => wdIndex(x.day) === wdOf(d))) return [];
      return [d];
    }
    case "WEEKLY": {
      const ws = wdIndex(rule.wkst ?? "MO");
      const weekStart = start - ((wdOf(start) - ws + 7) % 7) + k * step * 7;
      const days = rule.byDay?.length ? rule.byDay.map((x) => wdIndex(x.day)) : [wdOf(start)];
      return days.map((wd) => weekStart + ((wd - ws + 7) % 7)).filter(inMonth);
    }
    case "MONTHLY": {
      const idx = m0 - 1 + k * step, y = y0 + Math.floor(idx / 12), m = (idx % 12) + 1;
      if (rule.byMonth?.length && !rule.byMonth.includes(m)) return [];
      return monthDays(y, m, rule, d0);
    }
    case "YEARLY": {
      const y = y0 + k * step;
      if (rule.byMonth?.length) return rule.byMonth.flatMap((m) => monthDays(y, m, rule, d0));
      if (rule.byMonthDay?.length) return Array.from({ length: 12 }, (_, i) => monthDays(y, i + 1, rule, d0, false)).flat();
      if (rule.byDay?.length) { const a = dayOf(y, 1, 1), b = dayOf(y, 12, 31); return rule.byDay.flatMap((x) => weekdaysIn(a, b, wdIndex(x.day), x.n)); }
      return d0 <= monthLen(y, m0) ? [dayOf(y, m0, d0)] : [];
    }
  }
}

// compare an occurrence ("2026-03-14" + time) with a bound: a date-only bound compares days only
const seconds = (s: string): string => (s.length === 16 ? `${s}:00` : s.slice(0, 19));
const cmp = (date: string, time: string, bound: string): number => {
  const b = bound.replace(/Z$/, "");
  if (b.length <= 10) return date < b ? -1 : date > b ? 1 : 0;
  const x = seconds(`${date}${time || "T00:00"}`), y = seconds(b);
  return x < y ? -1 : x > y ? 1 : 0;
};
// the year a period starts in (the walk stops past 9999)
const periodYear = (r: RRule, k: number, start: number): number => {
  const step = Math.max(1, r.interval ?? 1), [y0, m0] = ymdOf(start);
  return r.freq === "YEARLY" ? y0 + k * step : r.freq === "MONTHLY" ? y0 + Math.floor((m0 - 1 + k * step) / 12) : ymdOf(start + k * step * (r.freq === "WEEKLY" ? 7 : 1))[0];
};

/**
 * The occurrences of a rule from `dtstart` ("2026-03-14" or "2026-03-14T09:30"), as ISO strings in the same shape.
 * The start counts only when it matches the rule (as most calendars do). `from` / `to` cut the window, `limit`
 * (default 100) the count; COUNT always counts from the start.
 */
export function expandRRule(rule: RRule | string, dtstart: string, opts: ExpandOptions = {}): string[] {
  const r = typeof rule === "string" ? parseRRule(rule) : rule;
  const start = parseDay(dtstart), time = dtstart.length > 10 ? dtstart.slice(10) : "";
  const limit = opts.limit ?? 100, out: string[] = [];
  let seen = 0;
  for (let k = 0; k < 50000; k++) {
    if (periodYear(r, k, start) > 9999) break;
    const days = [...new Set(period(r, k, start))].sort((a, b) => a - b);
    for (const d of days) {
      if (d < start) continue;
      const iso = isoDay(d);
      if (r.until && cmp(iso, time, r.until) > 0) return out;
      if (r.count != null && seen >= r.count) return out;
      seen++;
      if (opts.to && cmp(iso, time, opts.to) > 0) return out;
      if (opts.from && cmp(iso, time, opts.from) < 0) continue;
      out.push(iso + time);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

// ---- describe ----
const capital = (s: string, loc: string): string => s.charAt(0).toLocaleUpperCase(loc) + s.slice(1);
const fmt = (loc: string, o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o });
const dayName = (loc: string, d: Weekday): string => fmt(loc, { weekday: "long" }).format(new Date(Date.UTC(2026, 0, 4 + wdIndex(d))));
const monthName = (loc: string, m: number): string => fmt(loc, { month: "long" }).format(new Date(Date.UTC(2026, m - 1, 1)));
const join = (loc: string, xs: string[]): string => {
  try { return new Intl.ListFormat(loc, { type: "conjunction" }).format(xs); } catch { return xs.join(", "); }
};
const WORKDAYS = ["MO", "TU", "WE", "TH", "FR"];
const isWorkdays = (bd: ByDay[] | undefined): boolean => !!bd && bd.length === 5 && !bd.some((x) => x.n) && WORKDAYS.every((d) => bd.some((x) => x.day === d));

const enOrd = (n: number): string => {
  const s = new Intl.PluralRules("en", { type: "ordinal" }).select(n);
  return `${n}${({ one: "st", two: "nd", few: "rd" } as Record<string, string>)[s] ?? "th"}`;
};
const trOrd = (n: number): string => (n === -1 ? "son" : n < 0 ? `sondan ${-n}.` : `${n}.`);

/** Optional context for describeRRule: the start fills in the parts a rule leaves to it (weekday, day of month). */
export interface DescribeOptions { dtstart?: string | undefined }

/**
 * A sentence for a rule in a locale: Turkish ("Her 2 haftada bir Salı ve Perşembe, 10 kez") or English ("Every 2 weeks
 * on Tuesday and Thursday, 10 times"); other locales get the English sentence.
 */
export function describeRRule(rule: RRule | string, locale = "en", o: DescribeOptions = {}): string {
  const r = typeof rule === "string" ? parseRRule(rule) : rule;
  const tr = locale.toLowerCase().startsWith("tr");
  const loc = tr ? "tr" : "en";
  const i = r.interval ?? 1;
  const start = o.dtstart ? parseDay(o.dtstart) : null;
  const sy = start != null ? ymdOf(start) : null;
  const days = (bd: ByDay[]): string => join(loc, bd.map((x) => dayName(loc, x.day)));
  const ordDay = (x: ByDay): string => tr
    ? `${x.n ? trOrd(x.n) + " " : ""}${dayName(loc, x.day)}`
    : `${x.n ? (x.n === -1 ? "last" : x.n < 0 ? `${enOrd(-x.n)} to last` : enOrd(x.n)) + " " : ""}${dayName(loc, x.day)}`;
  const monthDay = (v: number): string => tr ? (v === -1 ? "son" : v < 0 ? `sondan ${-v}.` : `${v}.`) : (v === -1 ? "last day" : v < 0 ? `${enOrd(-v)} to last day` : enOrd(v));
  const months = (ms: number[]): string => join(loc, ms.map((m) => monthName(loc, m)));
  let s: string;
  const bd = r.byDay?.length ? r.byDay : null;
  const md = r.byMonthDay?.length ? r.byMonthDay : null;
  switch (r.freq) {
    case "DAILY":
    case "WEEKLY": {
      const daily = r.freq === "DAILY";
      const list = bd ?? (!daily && start != null ? [{ day: WEEKDAYS[wdOf(start)]! }] : null);
      if (tr) {
        const head = i === 1 ? (daily ? "Her gün" : "Her hafta") : `Her ${i} ${daily ? "günde" : "haftada"} bir`;
        s = list ? (isWorkdays(list) ? (i === 1 ? "Hafta içi her gün" : `${head} hafta içi her gün`) : `${i === 1 && daily ? "Her" : head} ${days(list)}`) : head;
      } else {
        const head = i === 1 ? (daily ? "Every day" : "Every week") : `Every ${i} ${daily ? "days" : "weeks"}`;
        s = list ? (isWorkdays(list) ? (i === 1 ? "Every weekday" : `${head} on weekdays`) : i === 1 && daily ? `Every ${days(list)}` : `${head} on ${days(list)}`) : head;
      }
      if (md) s += tr ? `, ayın ${join(loc, md.map(monthDay))} günü` : `, on the ${join(loc, md.map(monthDay))}`;
      if (r.byMonth?.length) s += tr ? ` (${months(r.byMonth)})` : ` in ${months(r.byMonth)}`;
      break;
    }
    case "MONTHLY": {
      const what = bd ? (tr ? `${join(loc, bd.map(ordDay))} günü` : `the ${join(loc, bd.map(ordDay))}`)
        : md ? (tr ? `${join(loc, md.map(monthDay))} günü` : `the ${join(loc, md.map(monthDay))}`)
          : sy ? (tr ? `${sy[2]}. günü` : `the ${enOrd(sy[2])}`) : null;
      if (tr) s = what ? (i === 1 ? `Her ayın ${what}` : `Her ${i} ayda bir, ayın ${what}`) : i === 1 ? "Her ay" : `Her ${i} ayda bir`;
      else s = `${i === 1 ? "Every month" : `Every ${i} months`}${what ? ` on ${what}` : ""}`;
      if (r.byMonth?.length) s += tr ? ` (${months(r.byMonth)})` : ` in ${months(r.byMonth)}`;
      break;
    }
    case "YEARLY": {
      const head = tr ? (i === 1 ? "Her yıl" : `Her ${i} yılda bir`) : i === 1 ? "Every year" : `Every ${i} years`;
      const ms = r.byMonth?.length ? r.byMonth : sy ? [sy[1]] : null;
      let what: string | null = null;
      if (bd && ms) what = tr ? `${months(ms)} ayının ${join(loc, bd.map(ordDay))} günü` : `on the ${join(loc, bd.map(ordDay))} of ${months(ms)}`;
      else if (bd) what = tr ? `yılın ${join(loc, bd.map(ordDay))} günü` : `on the ${join(loc, bd.map(ordDay))} of the year`;
      else if (ms) {
        const dd = md ?? (sy ? [sy[2]] : null);
        if (dd) what = tr ? `${join(loc, dd.map((v) => (v < 0 ? monthDay(v) + " günü" : String(v))))} ${months(ms)}` : `on ${months(ms)} ${join(loc, dd.map((v) => (v < 0 ? `the ${monthDay(v)}` : String(v))))}`;
        else what = tr ? months(ms) : `in ${months(ms)}`;
      } else if (md) what = tr ? `her ayın ${join(loc, md.map(monthDay))} günü` : `on the ${join(loc, md.map(monthDay))} of every month`;
      s = what ? `${head} ${what}` : head;
      break;
    }
  }
  if (r.count != null) s += tr ? `, ${r.count} kez` : `, ${r.count === 1 ? "once" : `${r.count} times`}`;
  else if (r.until) {
    const u = fmt(loc, { dateStyle: "long" }).format(new Date(parseDay(r.until) * DAY));
    s += tr ? `, ${u} tarihine kadar` : `, until ${u}`;
  }
  return capital(s, loc);
}

/** The ordinal of a date's weekday in its month: 2 for the second Tuesday; `last` when it is also the last one. */
export function weekdayOrdinal(iso: string): { day: Weekday; n: number; last: boolean } {
  const d = parseDay(iso), [y, m, dd] = ymdOf(d);
  return { day: WEEKDAYS[wdOf(d)]!, n: Math.ceil(dd / 7), last: dd + 7 > monthLen(y, m) };
}
