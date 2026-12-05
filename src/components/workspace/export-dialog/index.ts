// ExportDialog (march/workspace): the "Export" window of a table or a list. The person picks the format (CSV, TSV,
// JSON, Excel .xlsx), which columns and in which order (checkboxes; drag or Space + arrows to reorder, on
// march/behaviors/sortable), which rows (all, the filtered ones, the selected ones), the file name, the header row and
// the separator / decimal mark, and sees the first rows of the file as it will be written. Download goes through
// march/table's `download` (CSV cells formula-safe with `csvField`); `onExport` gets the file for your own saving or
// sending. The Excel writer is its own module, loaded only when .xlsx is chosen.
import "./export-dialog.css";
import { signal, computed, effect, untrack, batch, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { formatCount } from "../../../ui/format.ts";
import { csvField, rawValue, download } from "../../../table/export.ts";
import { sortable, reorder } from "../../../behaviors/sortable/index.ts";
import type { Schema, Values } from "../../../schema/index.ts";
import { Dialog, type DialogMotion, type DialogSize } from "../../overlays/dialog/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Checkbox } from "../../forms/checkbox/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Button } from "../../actions/button/index.ts";
import { CodeView } from "../../typography/code-view/index.ts";
import { live } from "../../../forms/util.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type ExportFormat = "csv" | "tsv" | "json" | "xlsx";
export type ExportScope = "all" | "filtered" | "selected";

/** One column that can be exported. */
export interface ExportColumn<R = Values> {
  key: string;
  /** Header text (default: the key). */
  label?: string | undefined;
  /** The value of a row (default: `row[key]`). */
  value?: ((row: R) => unknown) | undefined;
  /** Ticked when the dialog opens (default true). */
  on?: boolean | undefined;
}

/** What the person chose. */
export interface ExportSettings {
  format: ExportFormat;
  /** Ticked column keys, in order. */
  columns: string[];
  scope: ExportScope;
  /** Without the extension. */
  filename: string;
  header: boolean;
  /** CSV only. */
  delimiter: "," | ";";
  /** Decimal mark of numbers in CSV / TSV. */
  decimal: "." | ",";
}

/** The file that is written. */
export interface ExportFile {
  /** With the extension. */
  name: string;
  /** Media type. */
  type: string;
  data: string | Uint8Array;
  rows: number;
  settings: ExportSettings;
}

/** Own texts. */
export interface ExportDialogLabels {
  title?: string | undefined; format?: string | undefined; columns?: string | undefined; rows?: string | undefined;
  scope?: Partial<Record<ExportScope, string>> | undefined; filename?: string | undefined; header?: string | undefined;
  delimiter?: string | undefined; decimal?: string | undefined; preview?: string | undefined; all?: string | undefined; none?: string | undefined;
  export?: string | undefined; cancel?: string | undefined; reorder?: string | undefined;
  summary?: ((rows: number, columns: number) => string) | undefined;
}

export interface ExportDialogProps<R = Values> {
  /** Shown while true. @tr Doğruyken görünür. */
  open: MaybeFn<boolean | null | undefined>;
  /** Called when it closes (Cancel, Escape, ×, or after an export). @tr Kapanınca çağrılır (Vazgeç, Escape, × ya da dışa aktarımdan sonra). */
  onClose: Handler<[]>;
  /** Every row. @tr Bütün satırlar. */
  rows: MaybeFn<readonly R[]>;
  /** The rows the current filters show: adds the "Filtered" choice. @tr Geçerli süzgeçlerin gösterdiği satırlar: "Süzülenler" seçeneğini ekler. */
  filtered?: MaybeFn<readonly R[] | undefined>;
  /** The selected rows: adds the "Selected" choice. @tr Seçili satırlar: "Seçilenler" seçeneğini ekler. */
  selected?: MaybeFn<readonly R[] | undefined>;
  /** The columns: `{ key, label, value(row), on }` (default: the schema's columns, else the first row's keys). @tr Sütunlar: `{ key, label, value(row), on }` (varsayılan: şemanın sütunları, yoksa ilk satırın anahtarları). */
  columns?: MaybeFn<readonly ExportColumn<R>[] | undefined>;
  /** A schema to take the columns (labels) from. @tr Sütunların (etiketlerin) alınacağı şema. */
  schema?: Schema | undefined;
  /** Formats offered, in order (default csv, xlsx, tsv, json). @tr Sunulan biçimler, sırayla (varsayılan csv, xlsx, tsv, json). */
  formats?: readonly ExportFormat[] | undefined;
  /** Starting choices (format, scope, filename, header, delimiter, decimal). @tr Başlangıç seçimleri (biçim, kapsam, dosya adı, başlık, ayraç, ondalık). */
  defaults?: Partial<ExportSettings> | undefined;
  /** Rows shown in the preview (default 5); 0 or false hides it. @tr Önizlemede gösterilen satırlar (varsayılan 5); 0 ya da false gizler. */
  preview?: number | false | undefined;
  /** Save the file on the device (default true); false: only `onExport`. @tr Dosyayı cihaza kaydeder (varsayılan true); false: yalnız `onExport`. */
  download?: boolean | undefined;
  /** Called with the file and the choices; return a promise to keep the button busy, throw to keep the dialog open. @tr Dosya ve seçimlerle çağrılır; düğmeyi meşgul tutmak için söz (promise) döndürün, pencereyi açık tutmak için fırlatın. */
  onExport?: ((file: ExportFile) => unknown) | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ExportDialogLabels | undefined;
  /** Dialog size (default "md"). @tr Pencere boyutu (varsayılan "md"). */
  size?: MaybeFn<DialogSize | undefined>;
  /** Entrance of the window: "scale" (default), "fade", "rise", "none"; false also keeps the column glide still. @tr Pencerenin girişi: "scale" (varsayılan), "fade", "rise", "none"; false sütun kaymasını da durdurur. */
  motion?: DialogMotion | false | undefined;
  /** Extra classes on the dialog. @tr Pencereye eklenen sınıflar. */
  class?: ClassProp;
}

const MIME: Record<ExportFormat, string> = { csv: "text/csv;charset=utf-8", tsv: "text/tab-separated-values;charset=utf-8", json: "application/json", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };

/** One value as text in CSV / TSV: dates as ISO, lists joined, numbers with the chosen decimal mark. */
export function exportCell(v: unknown, decimal: "." | "," = "."): string {
  if (typeof v === "number") return decimal === "," ? String(v).replace(".", ",") : String(v);
  return String(rawValue(v));
}

/** The rows as CSV, TSV or JSON text (Excel is `exportBytes`). */
export function exportText<R>(rows: readonly R[], cols: readonly ExportColumn<R>[], s: Pick<ExportSettings, "format" | "header" | "delimiter" | "decimal">): string {
  const get = (r: R, c: ExportColumn<R>): unknown => (c.value ? c.value(r) : (r as Record<string, unknown> | null)?.[c.key]);
  if (s.format === "json") return JSON.stringify(rows.map((r) => Object.fromEntries(cols.map((c) => [c.key, get(r, c) ?? null]))), null, 2);
  const sep = s.format === "tsv" ? "\t" : s.delimiter;
  const line = (cells: string[]): string => cells.map((x) => (s.format === "tsv" ? x.replace(/[\t\r\n]+/g, " ") : csvField(x, sep))).join(sep);
  const out = rows.map((r) => line(cols.map((c) => exportCell(get(r, c), s.decimal))));
  if (s.header) out.unshift(line(cols.map((c) => c.label ?? c.key)));
  return out.join("\r\n");
}

/** The whole file for the settings (the Excel writer is loaded only for .xlsx). */
export async function exportFile<R>(rows: readonly R[], cols: readonly ExportColumn<R>[], s: ExportSettings): Promise<ExportFile> {
  const name = `${s.filename.trim() || "export"}.${s.format}`;
  if (s.format !== "xlsx") {
    const text = exportText(rows, cols, s);
    // a BOM so spreadsheets read CSV / TSV as UTF-8
    return { name, type: MIME[s.format], data: s.format === "json" ? text : `﻿${text}`, rows: rows.length, settings: s };
  }
  const { writeXlsx } = await import("./xlsx-write.ts");
  const get = (r: R, c: ExportColumn<R>): unknown => { const v = c.value ? c.value(r) : (r as Record<string, unknown> | null)?.[c.key]; return typeof v === "number" || typeof v === "boolean" ? v : rawValue(v); };
  const table = rows.map((r) => cols.map((c) => get(r, c)));
  if (s.header) table.unshift(cols.map((c) => c.label ?? c.key));
  return { name, type: MIME.xlsx, data: writeXlsx(table, { header: s.header, sheet: s.filename }), rows: rows.length, settings: s };
}

/**
 * `<ExportDialog open={$exporting} onClose={() => $exporting = false} rows={orders} filtered={shown} selected={picked}
 * schema={Order} defaults={{ filename: "orders" }} />`
 */
export function ExportDialog<R = Values>(props: ExportDialogProps<R>): unknown {
  const L = (): ExportDialogLabels => props.labels ?? {};
  const d = props.defaults ?? {};
  const formats = (): readonly ExportFormat[] => props.formats ?? ["csv", "xlsx", "tsv", "json"];
  const allCols = computed((): ExportColumn<R>[] => {
    const own = val(props.columns);
    if (own) return [...own];
    if (props.schema) return props.schema.fields.map((f) => ({ key: f.name, label: f.label }));
    const first = val(props.rows)[0] as Record<string, unknown> | undefined;
    return first ? Object.keys(first).map((k) => ({ key: k })) : [];
  });
  const format = signal<ExportFormat>(d.format && formats().includes(d.format) ? d.format : formats()[0] ?? "csv");
  const scope = signal<ExportScope>(d.scope ?? "all");
  const filename = signal(d.filename ?? "export");
  const header = signal(d.header ?? true);
  const delimiter = signal<"," | ";">(d.delimiter ?? ",");
  const decimal = signal<"." | ",">(d.decimal ?? ".");
  // the column order and ticks; filled from the columns each time the dialog opens
  const order = signal<string[]>([]);
  const off = signal<ReadonlySet<string>>(new Set());
  const tick = (key: string, on: boolean): void => { const n = new Set(untrack(off)); if (on) n.delete(key); else n.add(key); off.set(n); };
  effect(() => {
    if (!val(props.open)) return;
    const cols = allCols(), keep = d.columns;
    untrack(() => batch(() => {
      order.set(keep ? [...keep.filter((k) => cols.some((c) => c.key === k)), ...cols.map((c) => c.key).filter((k) => !keep.includes(k))] : cols.map((c) => c.key));
      off.set(new Set(cols.filter((c) => (keep ? !keep.includes(c.key) : c.on === false)).map((c) => c.key)));
    }));
  });
  const scopes = (): ExportScope[] => ["all", ...(val(props.filtered) ? ["filtered" as const] : []), ...(val(props.selected) ? ["selected" as const] : [])];
  const scopeRows = (): readonly R[] => (scope() === "selected" ? val(props.selected) : scope() === "filtered" ? val(props.filtered) : undefined) ?? val(props.rows);
  const chosen = (): ExportColumn<R>[] => { const by = new Map(allCols().map((c) => [c.key, c])), no = off(); return order().filter((k) => !no.has(k)).map((k) => by.get(k)).filter((c): c is ExportColumn<R> => !!c); };
  const settings = (): ExportSettings => ({ format: format(), columns: chosen().map((c) => c.key), scope: scope(), filename: filename(), header: header(), delimiter: delimiter(), decimal: decimal() });
  const busy = signal(false);

  const scopeName = (s: ExportScope): string => L().scope?.[s] ?? ({ all: t`All rows`, filtered: t`Filtered`, selected: t`Selected` })[s];
  const fmtName: Record<ExportFormat, string> = { csv: "CSV", tsv: "TSV", json: "JSON", xlsx: "Excel" };
  const previewN = (): number => (props.preview === false ? 0 : props.preview ?? 5);
  const previewText = (): string => {
    const s = settings(), f = s.format === "xlsx" ? "tsv" : s.format;
    return exportText(scopeRows().slice(0, previewN()), chosen(), { ...s, format: f });
  };

  const go = async (): Promise<void> => {
    if (busy.peek() || !untrack(chosen).length) return;
    busy.set(true);
    try {
      const file = await exportFile(untrack(scopeRows), untrack(chosen), untrack(settings));
      await props.onExport?.(file);
      if (props.download !== false) download(file.name, file.data instanceof Uint8Array ? new Blob([file.data as BlobPart], { type: file.type }) : file.data, file.type);
      props.onClose();
    } catch { /* the app's onExport threw: the dialog stays open */ } finally { busy.set(false); }
  };

  // the column list: tick boxes, reordered by drag or Space + arrows (sortable behavior)
  const columnList = (): unknown => h("ul", {
    class: "m-export-cols", "aria-label": () => L().columns ?? t`Columns`,
    ref: (el: HTMLElement) => {
      const off = sortable(el, { motion: props.motion === false ? false : undefined, labels: { hint: L().reorder ?? t`Press Space to reorder, then the arrow keys.` },
        onDrop: (dr) => order.set(reorder(untrack(order), dr.fromIndex, dr.index)) });
      onCleanup(off);
    },
  }, () => {
    const by = new Map(allCols().map((c) => [c.key, c]));
    return order().map((k) => h("li", { class: () => cx("m-export-col", off().has(k) && "is-off"), "data-key": k, tabindex: "0", "aria-label": by.get(k)?.label ?? k },
      h("span", { class: "m-export-grip", "aria-hidden": "true" }),
      h(Checkbox, { value: live(() => !off().has(k)), label: by.get(k)?.label ?? k, onChange: (v: boolean) => tick(k, v) })));
  });

  return h(Dialog, {
    open: () => val(props.open), onClose: () => props.onClose(), title: () => L().title ?? t`Export`, size: () => val(props.size) ?? "md",
    motion: props.motion === false ? "none" : props.motion, class: cx("m-export", val(props.class)),
    footer: [
      h("span", { class: "m-export-sum", "aria-live": "polite" }, () => (L().summary ?? ((r: number, c: number) => t`${formatCount(r, "full")} rows × ${formatCount(c, "full")} columns`))(scopeRows().length, chosen().length)),
      h(Button, { class: "m-export-cancel", onClick: () => props.onClose() }, () => L().cancel ?? t`Cancel`),
      h(Button, { class: "m-export-go", variant: "primary", loading: busy, disabled: () => !chosen().length, onClick: () => void go() }, () => L().export ?? t`Download`),
    ],
    children: h("div", { class: "m-export-body" },
      h("div", { class: "m-export-side" },
        h("div", { class: "m-export-field" }, h("span", { class: "m-export-label" }, () => L().format ?? t`File format`),
          h(ChoicePicker, { "aria-label": live(() => L().format ?? t`File format`), options: live(() => formats().map((f) => ({ value: f, label: fmtName[f] }))), value: live(format), onChange: (v: unknown) => format.set((v as ExportFormat) ?? "csv") })),
        () => (scopes().length > 1 ? h("div", { class: "m-export-field" }, h("span", { class: "m-export-label" }, () => L().rows ?? t`Rows`),
          h(ChoicePicker, { "aria-label": live(() => L().rows ?? t`Rows`), options: live(() => scopes().map((s) => ({ value: s, label: scopeName(s) }))), value: live(scope), onChange: (v: unknown) => scope.set((v as ExportScope) ?? "all") })) : null),
        h("div", { class: "m-export-field" }, h("span", { class: "m-export-label" }, () => L().filename ?? t`File name`),
          h(TextInput, { "aria-label": live(() => L().filename ?? t`File name`), value: live(filename), onChange: (v: string) => filename.set(v), suffix: live(() => `.${format()}`) })),
        h(Toggle, { value: live(header), onChange: (v: boolean | null) => header.set(!!v), label: () => L().header ?? t`Header row` }),
        () => (format() === "csv" ? h("div", { class: "m-export-field" }, h("span", { class: "m-export-label" }, () => L().delimiter ?? t`Separator`),
          h(ChoicePicker, { "aria-label": live(() => L().delimiter ?? t`Separator`), options: [{ value: ",", label: t`Comma ,` }, { value: ";", label: t`Semicolon ;` }], value: live(delimiter), onChange: (v: unknown) => batch(() => { delimiter.set((v as "," | ";") ?? ","); if (v === ";" && decimal.peek() === ".") decimal.set(","); }) })) : null),
        () => (format() === "csv" || format() === "tsv" ? h("div", { class: "m-export-field" }, h("span", { class: "m-export-label" }, () => L().decimal ?? t`Decimal mark`),
          h(ChoicePicker, { "aria-label": live(() => L().decimal ?? t`Decimal mark`), options: [{ value: ".", label: "1.5" }, { value: ",", label: "1,5" }], value: live(decimal), onChange: (v: unknown) => decimal.set((v as "." | ",") ?? ".") })) : null)),
      h("div", { class: "m-export-main" },
        h("div", { class: "m-export-cols-head" }, h("span", { class: "m-export-label" }, () => L().columns ?? t`Columns`),
          h(Button, { size: "sm", variant: "ghost", onClick: () => off.set(new Set()) }, () => L().all ?? t`Select all`),
          h(Button, { size: "sm", variant: "ghost", onClick: () => off.set(new Set(untrack(order))) }, () => L().none ?? t`Select none`)),
        columnList(),
        () => (previewN() > 0 ? h("div", { class: "m-export-preview" }, h("span", { class: "m-export-label" }, () => L().preview ?? t`Preview`),
          h(CodeView, { class: "m-export-code", code: previewText, lang: format() === "json" ? "json" : "text", wrap: false, copy: false, lineNumbers: false, toolbar: false, label: () => L().preview ?? t`Preview` })) : null))),
  });
}
