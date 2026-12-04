// What a cell shows and what typing into a cell means, in the active locale: "1.234,5" is a number in Turkish,
// "12%" a percent, "25.11.2026" a date, "=A1*2" a formula. Number text goes through the shared formatCount (ui/format).
import { formatCount } from "../ui/format.ts";
import { dateSerial, isError, serialDate, type Scalar } from "./functions.ts";

/** How a number is shown. "general" (default) writes it as it is, in the locale's decimal sign. */
export type NumberFormat = "general" | "number" | "percent" | "currency" | "date" | "text";

/** A cell's look: bold, italic, underline, alignment, number format and decimals, text / fill colour (theme tokens), wrap. */
export interface CellStyle {
  b?: boolean | undefined;
  i?: boolean | undefined;
  u?: boolean | undefined;
  align?: "start" | "center" | "end" | undefined;
  fmt?: NumberFormat | undefined;
  /** Fraction digits for number / percent / currency. */
  dec?: number | undefined;
  /** Text colour: a theme token ("danger", "success", "brand-blue", "cat-3" …). */
  color?: string | undefined;
  /** Fill colour: a theme token. */
  fill?: string | undefined;
  wrap?: boolean | undefined;
}

export interface DisplayOptions {
  locale: string;
  /** ISO currency code for the "currency" format (default "TRY"). */
  currency?: string | undefined;
  /** Texts of TRUE and FALSE. */
  bools?: readonly [string, string] | undefined;
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();

/** The text a cell shows for its value and style. */
export function display(v: Scalar, s: CellStyle | undefined, o: DisplayOptions): string {
  if (v === null) return "";
  if (isError(v)) return v.error;
  if (typeof v === "boolean") return (o.bools ?? ["TRUE", "FALSE"])[v ? 0 : 1];
  if (typeof v === "string") return v;
  const fmt = s?.fmt ?? "general", dec = s?.dec;
  switch (fmt) {
    case "number": return formatCount(v, { decimals: dec ?? 2 }, o.locale);
    case "percent": return formatCount(v, dec != null ? { format: { style: "percent" }, decimals: dec } : { format: { style: "percent", maximumFractionDigits: 2 } }, o.locale);
    case "currency": return formatCount(v, { format: { style: "currency", currency: o.currency ?? "TRY" }, decimals: dec ?? 2 }, o.locale);
    case "date": {
      let f = dateFormats.get(o.locale);
      if (!f) dateFormats.set(o.locale, (f = new Intl.DateTimeFormat(o.locale, { dateStyle: "medium" })));
      return f.format(serialDate(v));
    }
    case "text": return String(v);
    default: return formatCount(v, { format: { maximumFractionDigits: 10, useGrouping: false } }, o.locale);
  }
}

/** What typing `text` into a cell means. `fmt` is a format the text suggests (a % sign, a currency sign, a date). */
export interface ParsedInput { v?: Scalar | undefined; f?: string | undefined; fmt?: NumberFormat | undefined }

const seps = new Map<string, { group: string; decimal: string }>();
const sepsOf = (locale: string): { group: string; decimal: string } => {
  let s = seps.get(locale);
  if (!s) {
    const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
    s = { group: parts.find((p) => p.type === "group")?.value ?? ",", decimal: parts.find((p) => p.type === "decimal")?.value ?? "." };
    seps.set(locale, s);
  }
  return s;
};

/** A number typed in the locale's way ("1.234,5" in Turkish, "1,234.5" in English, "12.5" in both); null if it is not one. */
export function parseNumber(text: string, locale: string): number | null {
  const t = text.trim().replace(/ | /g, " ");
  if (!t || !/^[-+]?[\d.,\s]+$/.test(t) || !/\d/.test(t)) return null;
  const { group, decimal } = sepsOf(locale);
  const g = group.trim() || " ";
  const grouped = new RegExp(`^[-+]?\\d{1,3}(${esc(g)}\\d{3})+(${esc(decimal)}\\d+)?$`);
  let n: string;
  if (grouped.test(t)) n = t.split(g).join("").replace(decimal, ".");
  else if (t.includes(decimal) && decimal !== ".") n = t.replace(decimal, ".");
  else n = t;
  n = n.replace(/\s/g, "");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(n)) return null;
  const v = Number(n);
  return Number.isFinite(v) ? v : null;
}
const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The meaning of text typed into a cell. */
export function parseInput(text: string, locale: string): ParsedInput {
  if (text.startsWith("=") && text.length > 1) return { f: text.slice(1) };
  if (text.startsWith("'")) return { v: text.slice(1) };
  const t = text.trim();
  if (t === "") return { v: null };
  const up = t.toUpperCase();
  if (up === "TRUE" || up === "FALSE") return { v: up === "TRUE" };
  if (t.endsWith("%")) { const n = parseNumber(t.slice(0, -1), locale); if (n != null) return { v: n / 100, fmt: "percent" }; }
  const cur = /^([₺$€£])\s*(.+)$/.exec(t) ?? /^(.+?)\s*([₺$€£]|TL)$/i.exec(t);
  if (cur) { const n = parseNumber(cur[1] && /[₺$€£]/.test(cur[1]) ? cur[2] as string : cur[1] as string, locale); if (n != null) return { v: n, fmt: "currency" }; }
  const n = parseNumber(t, locale);
  if (n != null) return { v: n };
  const d = parseDate(t, locale);
  if (d != null) return { v: d, fmt: "date" };
  return { v: text };
}

/** "2026-11-25", "25.11.2026" (day first) or "11/25/2026" (month first in en-US) → a date serial; null otherwise. */
export function parseDate(t: string, locale: string): number | null {
  let y: number, m: number, d: number;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t), loc = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(t);
  if (iso) { y = +(iso[1] as string); m = +(iso[2] as string); d = +(iso[3] as string); }
  else if (loc) {
    const monthFirst = /^en-US$|^en$/i.test(locale) && t.includes("/");
    y = +(loc[3] as string); m = +((monthFirst ? loc[1] : loc[2]) as string); d = +((monthFirst ? loc[2] : loc[1]) as string);
  } else return null;
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 && date.getDate() === d ? dateSerial(date) : null;
}

/** The text to put into an editor for a cell: its formula with "=", or its value in the locale's way. */
export function editText(input: { v?: Scalar | undefined; f?: string | undefined } | undefined, s: CellStyle | undefined, locale: string): string {
  if (!input) return "";
  if (input.f) return `=${input.f.replace(/^=/, "")}`;
  const v = input.v ?? null;
  if (v === null) return "";
  if (typeof v === "number") {
    if (s?.fmt === "percent") return `${formatCount(v * 100, { format: { maximumFractionDigits: 10, useGrouping: false } }, locale)}%`;
    if (s?.fmt === "date") { const d = serialDate(v); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
    return formatCount(v, { format: { maximumFractionDigits: 10, useGrouping: false } }, locale);
  }
  return display(v, undefined, { locale });
}
