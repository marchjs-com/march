// BulkEditTable's text ↔ value layer (pure, no DOM): clipboard tables (TSV from spreadsheets, CSV from files), and
// one pasted cell → a typed value of its schema field (numbers in Turkish or English form, dates, yes / no words, picks
// by label). A cell that cannot be read keeps its text: the schema's validation then marks it.
import { locale } from "../../../core/i18n.ts";
import { fold } from "../../../core/text.ts";
import { TYPES, options, type Field } from "../../../schema/index.ts";

export type Decimal = "," | ".";
export type DateOrder = "dmy" | "mdy";
export interface ReadOptions { decimal?: Decimal | undefined; dateOrder?: DateOrder | undefined }

/** The locale's decimal mark ("," for tr, de, fr…; "." for en). */
export function localeDecimal(loc: string = locale()): Decimal {
  try { return new Intl.NumberFormat(loc).format(1.5).includes(",") ? "," : "."; } catch { return "."; }
}
/** The locale's day / month order (month first only for en-US style locales). */
export function localeDateOrder(loc: string = locale()): DateOrder {
  return /^en(-US)?$/i.test(loc) || /^en-(PH|CA)$/i.test(loc) ? "mdy" : "dmy";
}

// ------------------------------------------------------------------------------------------------ clipboard tables
/**
 * Split clipboard text into rows and cells. Tabs (what spreadsheets copy) win; without a tab, `mode: "auto"` reads CSV
 * only when every line has the same count of "," or ";" (so a single "1,5" stays one number). Quoted cells may hold
 * the separator, line breaks and "" for a quote.
 */
export function parseTable(text: string, mode: "auto" | "tsv" | "csv" = "auto"): string[][] {
  let s = String(text ?? "").replace(/\r\n?/g, "\n");
  if (s.endsWith("\n")) s = s.slice(0, -1);
  if (!s) return [];
  let sep = "\t";
  if (mode === "csv" || (mode === "auto" && !s.includes("\t"))) {
    const lines = s.split("\n").filter((l) => l.trim());
    const count = (c: string): number[] => lines.map((l) => l.split(c).length - 1);
    const pick = [";", ","].find((c) => { const n = count(c); return n[0] && n.every((x) => x === n[0]) && (lines.length > 1 || /^"/.test(s)); });
    sep = pick ?? (mode === "csv" ? "," : "\t");
  }
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, i = 0, atStart = true;
  while (i < s.length) {
    const ch = s[i] as string;
    if (quoted) {
      if (ch === "\"") { if (s[i + 1] === "\"") { cell += "\""; i += 2; continue; } quoted = false; i++; continue; }
      cell += ch; i++; continue;
    }
    if (ch === "\"" && atStart) { quoted = true; atStart = false; i++; continue; }
    if (ch === sep) { row.push(cell); cell = ""; atStart = true; i++; continue; }
    if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; atStart = true; i++; continue; }
    cell += ch; atStart = false; i++;
  }
  row.push(cell); rows.push(row);
  return rows;
}

/** Rows of cell texts → TSV (spreadsheets paste it back as cells); cells with a tab, line break or quote are quoted. */
export function toTSV(rows: readonly (readonly string[])[]): string {
  const q = (x: string): string => (/[\t\n\r"]/.test(x) ? `"${x.replace(/"/g, "\"\"")}"` : x);
  return rows.map((r) => r.map(q).join("\t")).join("\n");
}

// ------------------------------------------------------------------------------------------------ numbers and dates
/**
 * "1.234,56" · "1,234.56" · "12,5" · "-3" · "(12)" · "₺1.250" · "1 250" → number; "" → null; text → NaN. With one kind
 * of mark followed by exactly three digits ("1.234") the locale decides: thousands when it is not the decimal mark.
 */
export function parseNumber(raw: unknown, decimal: Decimal = localeDecimal()): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : NaN;
  let s = String(raw ?? "").trim();
  if (!s) return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/[\s  ']/g, "").replace(/%$/, "").replace(/^[^\d,.+\-]+/, "").replace(/[^\d,.]+$/, "");
  if (s.startsWith("-")) { neg = !neg; s = s.slice(1); } else if (s.startsWith("+")) s = s.slice(1);
  s = s.replace(/^[^\d,.]+/, "");
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN;
  const dot = s.lastIndexOf("."), comma = s.lastIndexOf(",");
  let dec: Decimal | null = null;
  if (dot >= 0 && comma >= 0) dec = dot > comma ? "." : ",";
  else if (dot >= 0 || comma >= 0) {
    const mark: Decimal = dot >= 0 ? "." : ",";
    const marks = s.split(mark).length - 1, after = s.length - s.lastIndexOf(mark) - 1;
    dec = marks > 1 ? null : after === 3 && mark !== decimal ? null : mark;
    if (marks > 1 && !new RegExp(`^\\d{1,3}(\\${mark}\\d{3})+$`).test(s)) return NaN;
  }
  const thousands = dec === "." ? "," : dec === "," ? "." : dot >= 0 ? "." : ",";
  const n = Number(s.split(thousands).join("").replace(dec ?? "#", "."));
  return Number.isFinite(n) ? (neg ? -n : n) : NaN;
}

const pad = (n: number): string => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
};
/**
 * "2026-11-25" · "25.11.2026" · "25/11/26" · "11/25/2026" (month first when the order says so, or when the first
 * number cannot be a month… either way round) · a spreadsheet serial day number (45000…) → "yyyy-mm-dd"; null when
 * empty; the text itself when it is not a date.
 */
export function parseDate(raw: unknown, order: DateOrder = localeDateOrder()): string | null {
  if (raw instanceof Date) return isNaN(raw.getTime()) ? "invalid" : raw.toISOString().slice(0, 10);
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?:[T\s].*)?$/.exec(s);
  if (m) return ymd(+m[1]!, +m[2]!, +m[3]!) ?? s;
  m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{2}|\d{4})(?:\s.*)?$/.exec(s);
  if (m) {
    const a = +m[1]!, b = +m[2]!;
    let y = +m[3]!;
    if (m[3]!.length === 2) y += y < 70 ? 2000 : 1900;
    const [d, mo] = a > 12 ? [a, b] : b > 12 ? [b, a] : order === "mdy" ? [b, a] : [a, b];
    return ymd(y, mo, d) ?? s;
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) { // spreadsheet serial day (1900 system): day 25569 is 1970-01-01
    const t = new Date((Math.floor(+s) - 25569) * 864e5);
    return t.toISOString().slice(0, 10);
  }
  return s;
}
/** "9:5" · "14.30" · "2:30 PM" → "HH:MM"; the text itself otherwise. */
export function parseTime(raw: unknown): string {
  const s = String(raw ?? "").trim();
  const m = /^(\d{1,2})[:.](\d{1,2})(?::\d{1,2})?\s*([ap]\.?m\.?)?$/i.exec(s);
  if (!m) return s;
  let hh = +m[1]!;
  const mm = +m[2]!, ap = m[3]?.toLowerCase()[0];
  if (ap === "p" && hh < 12) hh += 12;
  if (ap === "a" && hh === 12) hh = 0;
  return hh < 24 && mm < 60 ? `${pad(hh)}:${pad(mm)}` : s;
}

const YES = new Set(["true", "yes", "y", "evet", "e", "1", "x", "✓", "✔", "on", "doğru", "dogru", "var", "açık", "acik", "ja", "oui", "sí", "si"]);
const NO = new Set(["false", "no", "n", "hayır", "hayir", "h", "0", "off", "yanlış", "yanlis", "yok", "kapalı", "kapali", "-", "✗", "✘", "nein", "non"]);
/** yes / no words in English and Turkish (and 1 / 0, x, ✓) → boolean; null when empty; the text otherwise. */
export function parseBool(raw: unknown): boolean | string | null {
  if (typeof raw === "boolean") return raw;
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const k = s.toLocaleLowerCase("tr");
  return YES.has(k) || YES.has(s.toLowerCase()) ? true : NO.has(k) || NO.has(s.toLowerCase()) ? false : s;
}

// ------------------------------------------------------------------------------------------------ one cell
export const NUMERIC = new Set(["number", "int", "money", "percent"]);
const empty = (f: Field): unknown => { const e = (TYPES[f.type] ?? TYPES["text"])?.empty ?? null; return Array.isArray(e) ? [] : e; };
/** A pick / multi option by its value or its label (case and accents folded); undefined when none matches. */
export function matchOption(f: Field, raw: string): { value: unknown } | undefined {
  const k = fold(raw.trim());
  return options(f).find((o) => o.value === raw || fold(String(o.value)) === k || fold(o.label) === k);
}

/**
 * One cell's text (or a value from an editor) → the field's value. Text that does not read as the type is returned
 * as it is, so validation shows it as an error instead of losing what was pasted.
 */
export function coerceCell(f: Field, raw: unknown, o: ReadOptions = {}): unknown {
  if (raw == null || (typeof raw === "string" && !raw.trim())) return empty(f);
  if (typeof raw !== "string") return raw;
  const s = raw.replace(/\r/g, "");
  switch (f.type) {
    case "number": case "int": case "money": case "percent": {
      const n = parseNumber(s, o.decimal);
      if (n == null) return null;
      if (Number.isNaN(n)) return s.trim();
      return f.type === "percent" && s.includes("%") ? n / 100 : f.type === "int" && Number.isInteger(n) ? n : n;
    }
    case "bool": { const b = parseBool(s); return b ?? false; }
    case "date": return parseDate(s, o.dateOrder);
    case "datetime": {
      const [d, t] = s.trim().split(/[T\s]+/);
      const day = parseDate(d, o.dateOrder);
      if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return s.trim();
      const clockTime = t ? parseTime(t) : "00:00";
      if (!/^\d{2}:\d{2}$/.test(clockTime)) return s.trim();
      const [y, mo, dd] = day.split("-").map(Number) as [number, number, number];
      const [hh, mm] = clockTime.split(":").map(Number) as [number, number];
      return new Date(y, mo - 1, dd, hh, mm).toISOString();
    }
    case "time": return parseTime(s);
    case "pick": return matchOption(f, s)?.value ?? s.trim();
    case "multi": return s.split(/\s*[;,|\n]\s*/).filter(Boolean).map((x) => matchOption(f, x)?.value ?? x);
    case "list": return s.split(/\s*[;,|\n]\s*/).map((x) => x.trim()).filter(Boolean);
    case "color": { const c = s.trim().replace(/^#?/, "#").toLowerCase(); return /^#[0-9a-f]{3}$/.test(c) ? `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}` : c; }
    case "email": case "url": return s.trim();
    case "phone": return s.trim();
    default: return s;
  }
}

/** A value that did not read as its field's type (kept as typed text): shown as typed and marked. */
export function isRaw(f: Field, v: unknown): boolean {
  if (typeof v !== "string") return false;
  if (NUMERIC.has(f.type) || f.type === "bool") return true;
  if (f.type === "date") return !/^\d{4}-\d{2}-\d{2}$/.test(v);
  if (f.type === "datetime") return Number.isNaN(Date.parse(v));
  if (f.type === "pick") return !options(f).some((x) => x.value === v);
  return false;
}

/** A value → the text a spreadsheet reads back (copy): plain numbers with the locale's decimal mark, ISO dates, labels. */
export function cellText(f: Field | undefined, v: unknown, o: { decimal?: Decimal | undefined; yes: string; no: string }): string {
  if (v == null) return "";
  if (!f) return typeof v === "object" ? JSON.stringify(v) : String(v);
  if (typeof v === "number") {
    const n = f.type === "percent" ? `${+(v * 100).toFixed(10)}%` : String(v);
    return (o.decimal ?? localeDecimal()) === "," ? n.replace(".", ",") : n;
  }
  if (typeof v === "boolean") return v ? o.yes : o.no;
  if (f.type === "pick") return options(f).find((x) => x.value === v)?.label ?? String(v);
  if (Array.isArray(v)) return v.map((x) => (f.type === "multi" ? options(f).find((y) => y.value === x)?.label ?? String(x) : String(x))).join(", ");
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}

/** Next values of a fill: an arithmetic series of numbers or dates continues; anything else repeats in order. */
export function series(seed: readonly unknown[], count: number): unknown[] {
  const out: unknown[] = [];
  if (!seed.length) return out;
  const nums = seed.every((x) => typeof x === "number" && Number.isFinite(x));
  const dates = !nums && seed.every((x) => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x));
  if (seed.length > 1 && (nums || dates)) {
    const at = (x: unknown): number => (nums ? (x as number) : Date.parse(`${x as string}T00:00:00Z`));
    const step = at(seed[1]) - at(seed[0]);
    const even = seed.every((x, i) => i === 0 || Math.abs(at(x) - at(seed[i - 1]) - step) < 1e-9);
    if (even) {
      const last = at(seed[seed.length - 1]);
      for (let i = 1; i <= count; i++) {
        const n = last + step * i;
        out.push(nums ? +n.toFixed(10) : new Date(n).toISOString().slice(0, 10));
      }
      return out;
    }
  }
  for (let i = 0; i < count; i++) out.push(seed[i % seed.length]);
  return out;
}
