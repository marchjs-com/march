// CSV / JSON export and file download (Blob + object URL, revoked right after).
import { applyPipe } from "../core/pipes.ts";
import { t } from "../core/i18n.ts";
import { valueOf, optionsOf, type Column, type Row } from "./filters.ts";

/** Display text of a cell: `format` (fn | pipe name | [pipe, ...args]), option labels, Yes/No, lists. */
export function formatValue<R>(row: R, col: Column<R>): unknown {
  const v = valueOf(row, col), f = col.format;
  if (typeof f === "function") return f(v, row);
  if (typeof f === "string") return applyPipe(f, v);
  if (Array.isArray(f)) { const [name, ...args] = f as readonly [string, ...unknown[]]; return applyPipe(name, v, ...args); }
  if (col.options) { const o = optionsOf(col).find((x) => x.value === v); if (o) return o.label; }
  if (typeof v === "boolean") return v ? t`Yes` : t`No`;
  if (Array.isArray(v)) return v.join(", ");
  if (v instanceof Date) return applyPipe("date", v);
  return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
}

/** Raw value → plain export value. */
export function rawValue(v: unknown): unknown {
  if (v == null) return "";
  if (v instanceof Date) return isNaN(v.getTime()) ? "" : v.toISOString();
  if (Array.isArray(v)) return v.map(rawValue).join("; ");
  if (typeof v === "object") return JSON.stringify(v);
  return v;
}

/** One value as one CSV cell: quoted when needed (RFC 4180). With `safe` (default), text starting with = + - @ gets a leading ' so spreadsheets do not run it as a formula. */
export function csvField(v: unknown, separator = ",", safe = true): string {
  let s = String(v ?? "");
  if (safe && /^[=+\-@\t\r]/.test(s) && !/^[+-]?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return /["\r\n]/.test(s) || s.includes(separator) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

type CellFormatter<R> = (row: R, col: Column<R>) => unknown;
export interface CSVOptions<R = Row> { bom?: boolean; formatted?: boolean; separator?: string; eol?: string; header?: boolean; safe?: boolean; format?: CellFormatter<R> }
export interface JSONOptions<R = Row> { formatted?: boolean; space?: number | string; format?: CellFormatter<R> }

const exportable = <R>(columns: readonly Column<R>[]): Column<R>[] => columns.filter((c) => c.export !== false && (c.key != null || c.exportValue));
function cell<R>(row: R, c: Column<R>, formatted: boolean, format: CellFormatter<R>): unknown {
  if (c.exportValue) return c.exportValue(row);
  return formatted ? format(row, c) : rawValue(valueOf(row, c));
}

/** Rows to CSV text, using the columns' keys and labels (formula-safe, optional BOM, raw or formatted values; pass `format: formatValue` for display text). */
export function toCSV<R>(rows: readonly R[], columns: readonly Column<R>[], opts: CSVOptions<R> = {}): string {
  const { bom = false, formatted = false, separator = ",", eol = "\r\n", header = true, safe = true, format = formatValue } = opts;
  const cols = exportable(columns);
  const lines: string[] = [];
  if (header) lines.push(cols.map((c) => csvField(c.label ?? c.key, separator, safe)).join(separator));
  for (const r of rows) lines.push(cols.map((c) => csvField(cell(r, c, formatted, format), separator, safe)).join(separator));
  return (bom ? String.fromCharCode(0xfeff) : "") + lines.join(eol);
}

/** Rows to a JSON array of objects keyed by column key (raw values unless `formatted`; `export: false` columns are left out). */
export function toJSON<R>(rows: readonly R[], columns: readonly Column<R>[], opts: JSONOptions<R> = {}): string {
  const { formatted = false, format = formatValue, space = 2 } = opts;
  const cols = exportable(columns);
  const out = rows.map((r) => {
    const o: Record<string, unknown> = {};
    // a computed column (exportValue, no key) is keyed by its label, as in the CSV header
    for (const c of cols) { const v = c.exportValue ? c.exportValue(r) : formatted ? format(r, c) : valueOf(r, c); o[String(c.key ?? c.label)] = v === undefined ? null : v; }
    return o;
  });
  return JSON.stringify(out, null, space);
}

/** Save text or a Blob as a file on the person's device (a temporary object URL and a clicked download link). Returns the URL, already released. */
export function download(filename: string, text: string | Blob, type = "text/plain;charset=utf-8"): string {
  const doc = globalThis.document;
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = doc.createElement("a");
  a.setAttribute("href", url);
  a.setAttribute("download", filename);
  // a detached link is enough for click(): nothing is added to the page
  try { a.click(); } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  return url;
}
