// BulkEditTable (march/components/entry/bulk-edit-table): a spreadsheet-like editor for many records of one schema at
// once. It is DataGrid (virtual rows and columns, keyboard cursor, cell editors, column menu) driven by the schema
// (columns, coercion, validation): paste from a spreadsheet (TSV, also CSV) spreads over rows and columns with each
// field's type read from the text, a cell range is chosen with the keyboard or the pointer, fill down and a fill
// handle continue series, rows are added / duplicated / deleted, every change is one undo step, changed cells are
// marked and errors are summed up with a jump to the next one. Folder: src/components/entry/bulk-edit-table/.
import "./bulk-edit-table.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, dir } from "../../../core/i18n.ts";
import { val, cx, on, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { createTable, formatValue, type TableState } from "../../../table/state.ts";
import type { TableColumn } from "../../../table/filters.ts";
import type { Schema, Field, Values, Column as SchemaColumn } from "../../../schema/index.ts";
import { undoHistory, type UndoStack } from "../../../managers/undo/history.ts";
import { clipboard } from "../../../managers/clipboard/index.ts";
import { play, type PlayFrames } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { undoKeys, matches, labelWithKey, isMod } from "../../../ui/key-label.ts";
import { glyph } from "../../../ui/util.ts";
import { DataGrid, type DataGridApi, type DataGridColumn, type DataGridProps } from "../../data/data-grid/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { LiveStatus } from "../../feedback/live-status/index.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { copy as copyIcon } from "../../../icons/glyphs/copy.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { undo as undoIcon } from "../../../icons/glyphs/undo.ts";
import { redo as redoIcon } from "../../../icons/glyphs/redo.ts";
import { arrowDown } from "../../../icons/glyphs/arrowDown.ts";
import { save as saveIcon } from "../../../icons/glyphs/save.ts";
import { alertCircle } from "../../../icons/glyphs/alertCircle.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { parseTable, toTSV, coerceCell, cellText, isRaw, series, localeDecimal, localeDateOrder, type Decimal, type DateOrder } from "./coerce.ts";
import tr from "./tr.ts";

messages("tr", tr);

export { parseTable, toTSV, coerceCell, parseNumber as parseCellNumber, parseDate as parseCellDate, parseBool as parseCellBool, series } from "./coerce.ts";

/** A column of the table: a schema field name plus DataGrid column settings (label, width, pin, aggregate…). */
export type BulkColumn = { key: string } & Partial<Omit<DataGridColumn<BulkRow>, "key" | "value" | "render">>;
/** One row as the grid holds it: a stable key and the record's values. */
export interface BulkRow<V = Values> { key: number; values: V }
/** What changed since the rows were loaded (or last saved). */
export interface BulkChanges<V = Values> {
  /** New rows (blank new rows are left out). */
  added: V[];
  /** Changed rows with the values they had and the changed field names. */
  updated: { row: V; before: V; keys: string[] }[];
  /** Rows that were loaded and are now deleted. */
  removed: V[];
}
/** The toolbar's tools; each can be turned off. */
export type BulkTool = "add" | "duplicate" | "remove" | "fill" | "undo" | "errors" | "count" | "save";
/** One animation: keyframes, duration (ms) and easing; `false` turns it off. */
export interface BulkMotionStep { frames?: PlayFrames | undefined; duration?: number | undefined; easing?: string | undefined }
export interface BulkMotion {
  /** Rows that come in (add, duplicate, paste, undo of a delete). */
  added: BulkMotionStep | false;
  /** Rows on their way out (delete). */
  removed: BulkMotionStep | false;
  /** A cell that just became invalid. */
  error: BulkMotionStep | false;
  /** The cell "Next error" jumps to. */
  jump: BulkMotionStep | false;
}

/** Texts BulkEditTable writes itself; pass any of them in `labels`. */
export interface BulkEditLabels {
  grid: string; tools: string;
  add: string; duplicate: string; remove: string; fill: string; undo: string; redo: string; save: string; nextError: string;
  /** Prefix of a cell's error for screen readers, and the tooltip title. */
  invalid: string;
  /** Message of a yes / no cell holding other text. */
  notBool: string;
  /** Texts copied for true / false. */
  yes: string; no: string;
  saved: string; saveFailed: string; fixFirst: string; nothingToSave: string;
  /** Screen-reader word for a changed cell. */
  changed: string;
  fillHandle: string;
  /** Shown while the table has no rows. */
  empty: string;
  errors: (n: number) => string;
  rows: (n: number) => string;
  changes: (n: number) => string;
  pasted: (rows: number, cols: number) => string;
  filled: (n: number) => string;
  cleared: (n: number) => string;
  copied: (n: number) => string;
  added: (n: number) => string;
  deleted: (n: number) => string;
  undone: (label: string) => string;
  redone: (label: string) => string;
  maxRows: (n: number) => string;
  /** Undo step names. */
  stepEdit: string; stepPaste: string; stepClear: string; stepFill: string; stepCut: string;
}
const plural = (m: string) => (n: number): string => t(m, { n });
const LABELS: { [K in keyof BulkEditLabels]: () => BulkEditLabels[K] } = {
  grid: () => t`Bulk edit table`, tools: () => t`Table tools`,
  add: () => t`Add row`, duplicate: () => t`Duplicate`, remove: () => t`Delete rows`, fill: () => t`Fill down`,
  undo: () => t`Undo`, redo: () => t`Redo`, save: () => t`Save`, nextError: () => t`Next error`,
  invalid: () => t`Error`, notBool: () => t`Use yes or no`, yes: () => t`Yes`, no: () => t`No`,
  saved: () => t`Saved`, saveFailed: () => t`Could not save`, fixFirst: () => t`Fix the errors before saving`, nothingToSave: () => t`Nothing to save`,
  changed: () => t`Changed`, fillHandle: () => t`Fill handle: drag to fill`,
  empty: () => t`Paste rows from a spreadsheet or add a row`,
  errors: () => plural("{n, plural, one {# row has an error} other {# rows have errors}}"),
  rows: () => plural("{n, plural, one {# row} other {# rows}}"),
  changes: () => plural("{n, plural, one {# change} other {# changes}}"),
  pasted: () => (rows, cols) => t("Pasted {rows} × {cols}", { rows, cols }),
  filled: () => plural("{n, plural, one {# cell filled} other {# cells filled}}"),
  cleared: () => plural("{n, plural, one {# cell cleared} other {# cells cleared}}"),
  copied: () => plural("{n, plural, one {# cell copied} other {# cells copied}}"),
  added: () => plural("{n, plural, one {# row added} other {# rows added}}"),
  deleted: () => plural("{n, plural, one {# row deleted} other {# rows deleted}}"),
  undone: () => (label) => t`Undone: ${label}`, redone: () => (label) => t`Redone: ${label}`,
  maxRows: () => (n) => t`At most ${n} rows`,
  stepEdit: () => t`Edit`, stepPaste: () => t`Paste`, stepClear: () => t`Clear`, stepFill: () => t`Fill`, stepCut: () => t`Cut`,
};

/** What `api` gives: the editor's commands for your own buttons, menus and tests. */
export interface BulkEditApi<V = Values> {
  /** Current records (blank new rows left out). */
  rows(): V[];
  changes(): BulkChanges<V>;
  /** Rows with at least one error. */
  errorCount(): number;
  save(): Promise<boolean>;
  /** Paste text (TSV / CSV) at the cursor, as Ctrl+V does, or at a cell (`r` = the row count appends). */
  paste(text: string, at?: { r: number; c: number }): void;
  /** The selected range as TSV (also written to the clipboard). */
  copy(): Promise<string>;
  /** Select a cell range (view row and column indexes). */
  select(r1: number, c1: number, r2?: number, c2?: number): void;
  addRow(values?: Partial<V>): void;
  duplicate(): void;
  remove(): Promise<void>;
  fillDown(): void;
  clear(): void;
  undo(): Promise<boolean>;
  redo(): Promise<boolean>;
  nextError(): boolean;
  /** The grid's own handle (cursor, go, columns…). */
  grid(): DataGridApi<BulkRow<V>>;
}

export interface BulkEditTableProps<V extends Values = Values> {
  /** The record schema: columns, value types (paste is read by them), validation. @tr Kayıt şeması: sütunlar, değer türleri (yapıştırma bunlara göre okunur), doğrulama. */
  schema: Schema<V>;
  /** The records to edit (array, signal or getter); a new value reloads the table and clears its history. @tr Düzenlenecek kayıtlar (dizi, sinyal ya da getter); yeni bir değer tabloyu yeniden yükler ve geçmişini temizler. */
  rows?: MaybeFn<readonly V[] | null | undefined>;
  /** Which fields, in which order, with DataGrid column settings: `["name", { key: "price", width: 120 }]` (default: every schema column). @tr Hangi alanlar, hangi sırayla, DataGrid sütun ayarlarıyla: `["name", { key: "price", width: 120 }]` (varsayılan: şemanın bütün sütunları). */
  columns?: readonly (string | BulkColumn)[] | undefined;
  /** Values of a new row (default: the schema's defaults). @tr Yeni satırın değerleri (varsayılan: şemanın varsayılanları). */
  newRow?: (() => Partial<V>) | undefined;
  /** Most rows the table may hold (add, duplicate and paste stop there). @tr Tablonun tutabileceği en çok satır (ekleme, çoğaltma ve yapıştırma orada durur). */
  maxRows?: number | undefined;
  /** Called with the records after every change (blank new rows left out). @tr Her değişiklikten sonra kayıtlarla çağrılır (boş yeni satırlar hariç). */
  onChange?: Handler<[rows: V[]]> | undefined;
  /** Save: gets the changed and added rows and every change; return a promise to show progress, throw to keep the changes. @tr Kaydet: değişen ve eklenen satırları ve tüm değişiklikleri alır; ilerleme için söz (promise) döndürün, değişiklikleri korumak için hata fırlatın. */
  onSave?: ((rows: V[], changes: BulkChanges<V>) => unknown) | undefined;
  /** Toolbar: true (default), false, or single tools off: `{ fill: false, save: false }`. @tr Araç çubuğu: true (varsayılan), false ya da tek tek araçlar kapalı: `{ fill: false, save: false }`. */
  tools?: boolean | Partial<Record<BulkTool, boolean>> | undefined;
  /** The fill handle at the range's corner (default true). @tr Aralığın köşesindeki doldurma tutamacı (varsayılan true). */
  fillHandle?: boolean | undefined;
  /** Paste: true (default; TSV, or CSV when it looks like one), "tsv", "csv" or false. @tr Yapıştırma: true (varsayılan; TSV ya da CSV'ye benziyorsa CSV), "tsv", "csv" ya da false. */
  paste?: boolean | "tsv" | "csv" | undefined;
  /** A paste longer than the table adds rows (default true). @tr Tablodan uzun bir yapıştırma satır ekler (varsayılan true). */
  grow?: boolean | undefined;
  /** Mark changed cells and new rows (default true). @tr Değişen hücreleri ve yeni satırları işaretler (varsayılan true). */
  dirtyMarks?: boolean | undefined;
  /** Decimal mark of pasted numbers when a number could be read both ways ("1.234"); default: the locale's. @tr İki türlü okunabilen sayılarda ("1.234") yapıştırılan sayıların ondalık işareti; varsayılan: dilinki. */
  decimal?: Decimal | undefined;
  /** Day / month order of pasted dates like 03/04/2026; default: the locale's. @tr 03/04/2026 gibi yapıştırılan tarihlerde gün / ay sırası; varsayılan: dilinki. */
  dateOrder?: DateOrder | undefined;
  /** The undo history (default: one of its own); pass the app's `undoStack()` to share it. @tr Geri alma geçmişi (varsayılan: kendine ait); paylaşmak için uygulamanın `undoStack()`'ini verin. */
  undo?: UndoStack | undefined;
  /** Height of the scroll area in px (default 420). @tr Kaydırma alanının yüksekliği, px (varsayılan 420). */
  height?: number | undefined;
  /** Row height in px (default 36). @tr Satır yüksekliği, px (varsayılan 36). */
  rowHeight?: MaybeFn<number | undefined>;
  /** The ⋮ menu of every column header (default true). @tr Her sütun başlığının ⋮ menüsü (varsayılan true). */
  columnMenu?: boolean | undefined;
  /** Animations: true (default), false, or each one replaced or off: `{ removed: false, error: { duration: 500 } }`. @tr Animasyonlar: true (varsayılan), false ya da her biri değiştirilmiş veya kapalı: `{ removed: false, error: { duration: 500 } }`. */
  motion?: boolean | Partial<BulkMotion> | undefined;
  /** Your own texts (see BulkEditLabels). @tr Kendi metinleriniz (bkz. BulkEditLabels). */
  labels?: Partial<BulkEditLabels> | undefined;
  /** Accessible name of the grid. @tr Izgaranın erişilebilir adı. */
  label?: MaybeFn<string | undefined>;
  /** Receives the editor's commands (paste, select, save, undo…). @tr Düzenleyicinin komutlarını (paste, select, save, undo…) alır. */
  api?: Handler<[api: BulkEditApi<V>]> | undefined;
  /** Extra CSS classes. @tr Ek CSS sınıfları. */
  class?: ClassProp;
}

type Entry = BulkRow<Values>;
type Op = { k: "set"; i: number; from: Entry; to: Entry } | { k: "ins"; i: number; e: Entry } | { k: "del"; i: number; e: Entry };
interface Rect { r1: number; r2: number; c1: number; c2: number }
interface Sel { cur: { r: number; c: number }; anchor: { r: number; c: number } | null }
interface Grid extends DataGridApi<Entry> {
  columns(): TableColumn<Entry>[];
  count(): number;
  rowAt(r: number): Entry | undefined;
  cellAt(e: Event): { r: number; c: number } | null;
  cellEl(r: number, c: number): HTMLElement | null;
}

const applyOps = (list: readonly Entry[], ops: readonly Op[]): Entry[] => {
  const a = list.slice();
  for (const o of ops) { if (o.k === "set") a[o.i] = o.to; else if (o.k === "ins") a.splice(o.i, 0, o.e); else a.splice(o.i, 1); }
  return a;
};
const invert = (ops: readonly Op[]): Op[] => ops.slice().reverse().map((o): Op => (o.k === "set" ? { k: "set", i: o.i, from: o.to, to: o.from } : o.k === "ins" ? { k: "del", i: o.i, e: o.e } : { k: "ins", i: o.i, e: o.e }));
const same = (a: unknown, b: unknown): boolean => Object.is(a, b) || (a == null && b == null) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Object.is(x, b[i])));
const NAV = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);
const WIDTH: Record<string, number> = { bool: 96, int: 110, number: 130, money: 140, percent: 110, date: 140, datetime: 190, time: 100, pick: 150, color: 120 };

const MOTION: BulkMotion = {
  added: { frames: [{ opacity: 0, translate: "0 -8px" }, { opacity: 1, translate: "0 0" }], duration: 280, easing: "expo" },
  removed: { frames: [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "28px 0" }], duration: 180, easing: "in" },
  error: { frames: [{ translate: "0 0" }, { translate: "-4px 0" }, { translate: "4px 0" }, { translate: "-2px 0" }, { translate: "0 0" }], duration: 340, easing: "ease-out" },
  jump: { frames: [{ scale: "1" }, { scale: "1.08" }, { scale: "1" }], duration: 420, easing: "back" },
};

/**
 * `<BulkEditTable schema={Product} rows={$products} onSave={(rows, changes) => api.saveMany(rows)} />` — paste from a
 * spreadsheet, select ranges, fill, undo; errors from the schema.
 */
export function BulkEditTable<V extends Values = Values>(props: BulkEditTableProps<V>): Element {
  const sch = props.schema as unknown as Schema<Values>;
  const lb = <K extends keyof BulkEditLabels>(k: K): BulkEditLabels[K] => props.labels?.[k] ?? LABELS[k]();
  const history = props.undo ?? undoHistory();
  const ownHistory = !props.undo;
  const read = (): { decimal: Decimal; dateOrder: DateOrder } => ({ decimal: props.decimal ?? localeDecimal(), dateOrder: props.dateOrder ?? localeDateOrder() });
  const tool = (k: BulkTool): boolean => props.tools !== false && (typeof props.tools !== "object" || props.tools[k] !== false) && (k !== "save" || !!props.onSave);
  const rtl = (): boolean => dir() === "rtl";
  const step = (k: keyof BulkMotion): BulkMotionStep | null => {
    const m = props.motion;
    if (still(typeof m === "object" ? true : m)) return null;
    const own = typeof m === "object" ? m[k] : undefined;
    if (own === false) return null;
    return { ...(MOTION[k] as BulkMotionStep), ...(own ?? {}) };
  };
  const animate = (el: Element | null | undefined, k: keyof BulkMotion, mirror = false): Promise<void> | null => {
    const s = el ? step(k) : null;
    if (!s || !el) return null;
    let frames = s.frames as PlayFrames;
    if (mirror && rtl() && Array.isArray(frames)) frames = (frames as Keyframe[]).map((f) => (typeof f["translate"] === "string" ? { ...f, translate: f["translate"].replace(/^(-?)(\d)/, (_m, sg: string, d: string) => (sg ? d : `-${d}`)) } : f));
    return play(el, frames, { duration: s.duration ?? 240, easing: s.easing ?? "out" }).finished;
  };

  // ------------------------------------------------------------------ columns from the schema
  const schemaCols = sch.columns();
  const byKey = new Map(schemaCols.map((c) => [c.key, c]));
  const picked: { sc: SchemaColumn; over: Partial<BulkColumn> }[] = props.columns
    ? props.columns.flatMap((x) => { const o = typeof x === "string" ? { key: x } : x; const sc = byKey.get(o.key); return sc ? [{ sc, over: o }] : []; })
    : schemaCols.map((sc) => ({ sc, over: {} }));
  const fieldOf = (key: string): Field | undefined => sch.field(key);
  const editable = new Set(picked.filter(({ sc, over }) => !fieldOf(sc.key)?.readonly && over.editable !== false).map(({ sc }) => sc.key));
  const fmtCol = new Map(picked.map(({ sc }) => [sc.key, { key: sc.key, value: (e: Entry) => e.values[sc.key], format: sc.format as never, options: sc.options }]));

  // ------------------------------------------------------------------ rows, saved values, history
  let seq = 0, gen = 0;
  const entries = signal<Entry[]>([]);
  const base = signal(new Map<number, Values>());
  const seeds = new Map<number, Values>();
  let lastEmitted: readonly unknown[] | null = null;
  const where = computed(() => { const m = new Map<number, number>(); entries().forEach((e, i) => m.set(e.key, i)); return m; });
  const freshValues = (more: Partial<Values> = {}): Values => ({ ...sch.defaults(), ...(props.newRow?.() ?? {}), ...more });
  const blank = (e: Entry): boolean => !base().has(e.key) && seeds.get(e.key) === e.values;
  const load = (rows: readonly Values[]): void => {
    gen++;
    seeds.clear();
    lastEmitted = rows; // what the table shows now: the same array coming back is not a reload
    const list = rows.map((values): Entry => ({ key: ++seq, values }));
    base.set(new Map(list.map((e) => [e.key, e.values])));
    entries.set(list);
    if (ownHistory) history.clear();
  };
  effect(() => {
    const rows = (val(props.rows) ?? []) as readonly Values[];
    if (rows === lastEmitted) return;
    untrack(() => load(rows));
  });
  const records = (): Values[] => entries().filter((e) => !blank(e)).map((e) => e.values);
  const emit = (): void => { if (!props.onChange) return; const rows = untrack(records); lastEmitted = rows; props.onChange(rows as V[]); };

  // ------------------------------------------------------------------ validation and changes (cached per row object)
  const errCache = new WeakMap<Values, Record<string, string>>();
  const NONE: Record<string, string> = Object.freeze({}) as Record<string, string>;
  const errorsOf = (e: Entry): Record<string, string> => {
    if (blank(e)) return NONE;
    let out = errCache.get(e.values);
    if (!out) {
      out = { ...sch.validate(e.values).errors };
      for (const { sc } of picked) { const f = fieldOf(sc.key); if (f?.type === "bool" && typeof e.values[sc.key] === "string") out[sc.key] = lb("notBool"); }
      errCache.set(e.values, out);
    }
    return out;
  };
  const shown = new Set(picked.map(({ sc }) => sc.key));
  const rowLevel = (e: Entry): string | null => { const errs = errorsOf(e); for (const k in errs) if (!shown.has(k)) return errs[k] as string; return null; };
  const dirtyCache = new WeakMap<Values, { b: Values | undefined; keys: string[] }>();
  const dirtyKeys = (e: Entry): string[] => {
    const b = base().get(e.key);
    const c = dirtyCache.get(e.values);
    if (c && c.b === b) return c.keys;
    const ref = b ?? seeds.get(e.key);
    const keys = ref === e.values ? [] : picked.map(({ sc }) => sc.key).filter((k) => !ref || !same(e.values[k], ref[k]));
    dirtyCache.set(e.values, { b, keys });
    return keys;
  };
  const errorRows = computed(() => entries().filter((e) => Object.keys(errorsOf(e)).length > 0));
  const changes = computed((): BulkChanges<Values> => {
    const present = new Set<number>(), added: Values[] = [], updated: BulkChanges<Values>["updated"] = [];
    const b = base();
    for (const e of entries()) {
      present.add(e.key);
      const before = b.get(e.key);
      if (!before) { if (!blank(e)) added.push(e.values); continue; }
      const keys = dirtyKeys(e);
      if (keys.length) updated.push({ row: e.values, before, keys });
    }
    const removed: Values[] = [];
    for (const [k, v] of b) if (!present.has(k)) removed.push(v);
    return { added, updated, removed };
  });
  const changeCount = (): number => { const c = changes(); return c.added.length + c.updated.length + c.removed.length; };

  // ------------------------------------------------------------------ the grid, the range
  // the grid's handle (DataGrid's api: cursor, go, focus, table, scroller) with what an editor on it needs: columns in
  // view order, rows by view index, the cell of an event and a rendered cell (BulkEditTable never groups its rows)
  let grid!: Grid;
  const wrap = (a: DataGridApi<Entry>): Grid => {
    const nav = computed(() => { const vis = a.table.visibleColumns(), pin = (c: TableColumn<Entry>): unknown => a.table.pinOf(String(c.key)); return [...vis.filter((c) => pin(c) === "left"), ...vis.filter((c) => !pin(c)), ...vis.filter((c) => pin(c) === "right")]; });
    return {
      ...a, columns: nav, count: () => a.table.rows().length, rowAt: (r) => a.table.rows()[r],
      cellAt: (e) => { const t = e.target as Element, cell = t.closest<HTMLElement>(".m-dg-cell[data-c]"), row = t.closest<HTMLElement>("[data-r]"); return cell && row ? { r: Number(row.dataset["r"]), c: Number(cell.dataset["c"]) } : null; },
      cellEl: (r, c) => a.scroller.querySelector<HTMLElement>(`.m-dg-body [data-r="${r}"] .m-dg-cell[data-c="${c}"]`),
    };
  };
  const anchor = signal<{ r: number; c: number } | null>(null);
  const fill = signal<Rect | null>(null);
  const note = signal("");
  const saving = signal(false);
  const say = (s: string): void => { note.set(""); note.set(s); };
  const cursor = (): { r: number; c: number } => grid?.cursor() ?? { r: 0, c: 0 };
  const range = computed((): Rect => { const b = cursor(), a = anchor() ?? b; return { r1: Math.min(a.r, b.r), r2: Math.max(a.r, b.r), c1: Math.min(a.c, b.c), c2: Math.max(a.c, b.c) }; });
  const sel = (): Sel => ({ cur: untrack(cursor), anchor: untrack(anchor) });
  const restore = (s: Sel): void => { grid.go(s.cur.r, s.cur.c); anchor.set(s.anchor); };
  const colKeys = (): string[] => grid.columns().map((c) => String(c.key));
  // view index of each row (the cells' marks read it)
  const viewAt = computed(() => new Map(grid.table.rows().map((e, i) => [e, i])));
  const rowsIn = (R: Rect): Entry[] => { const out: Entry[] = []; for (let r = R.r1; r <= R.r2; r++) { const e = grid.rowAt(r); if (e) out.push(e); } return out; };

  // ------------------------------------------------------------------ changes: ops, one undo step each
  const run = (ops: readonly Op[], g: number): void => {
    if (g !== gen) return; // the rows were reloaded since: this step belongs to old data
    const before = untrack(entries);
    entries.set(applyOps(before, ops));
    emit();
    flourish(ops);
  };
  const commit = (label: string, ops: Op[], then?: () => void): boolean => {
    if (!ops.length) return false;
    const g = gen, before = sel(), inv = invert(ops);
    run(ops, g);
    then?.();
    const after = sel();
    history.push({
      label,
      undo: () => { run(inv, g); if (g === gen) { restore(before); say(lb("undone")(label)); } },
      redo: () => { run(ops, g); if (g === gen) { restore(after); say(lb("redone")(label)); } },
    });
    return true;
  };
  interface Write { e: Entry; key: string; value: unknown }
  const setOps = (writes: readonly Write[]): Op[] => {
    const list = untrack(entries), idx = untrack(where), next = new Map<number, Entry>();
    for (const w of writes) {
      const i = idx.get(w.e.key);
      if (i == null || !editable.has(w.key)) continue;
      const cur = next.get(i) ?? (list[i] as Entry);
      if (same(cur.values[w.key], w.value)) continue;
      next.set(i, { key: cur.key, values: { ...cur.values, [w.key]: w.value } });
    }
    return [...next].sort((a, b) => a[0] - b[0]).map(([i, to]): Op => ({ k: "set", i, from: list[i] as Entry, to }));
  };
  const room = (): number => (props.maxRows == null ? Infinity : Math.max(0, props.maxRows - untrack(entries).length));
  const newEntry = (values: Values, isBlank: boolean): Entry => { const e = { key: ++seq, values }; if (isBlank) seeds.set(e.key, values); return e; };

  // after a change: rows that came in slide in, cells that just turned invalid shake (only the rendered ones)
  function flourish(ops: readonly Op[]): void {
    const inKeys = new Set<number>(), bad = new Set<string>();
    for (const o of ops) {
      if (o.k === "ins") inKeys.add(o.e.key);
      else if (o.k === "set") { const was = errorsOf(o.from), now = errorsOf(o.to); for (const k in now) if (!was[k] && !same(o.from.values[k], o.to.values[k])) bad.add(`${o.to.key}\u0000${k}`); }
    }
    if ((!inKeys.size && !bad.size) || !grid) return;
    const keys = colKeys();
    for (const row of grid.scroller.querySelectorAll<HTMLElement>(".m-dg-body [data-r]")) {
      const r = Number(row.dataset["r"]), e = grid.rowAt(r);
      if (!e) continue;
      if (inKeys.has(e.key)) void animate(row, "added");
      if (bad.size) keys.forEach((k, c) => { if (bad.has(`${e.key}\u0000${k}`)) void animate(grid.cellEl(r, c), "error", true); });
    }
  }

  // ------------------------------------------------------------------ commands
  const writeCells = (label: string, writes: Write[], grow: Values[] = [], then?: () => void): boolean => {
    const ops = setOps(writes);
    const n = untrack(entries).length;
    grow.slice(0, room()).forEach((values, j) => ops.push({ k: "ins", i: n + j, e: newEntry(values, false) }));
    return commit(label, ops, then);
  };
  const editCell = (e: Entry, key: string, value: unknown): void => {
    const f = fieldOf(key);
    const cur = untrack(entries)[untrack(where).get(e.key) ?? -1];
    if (!f || !cur) return;
    writeCells(lb("stepEdit"), [{ e: cur, key, value: typeof value === "string" ? coerceCell(f, value, read()) : value }]);
  };
  const paste = (text: string, at?: { r: number; c: number }): void => {
    if (props.paste === false) return;
    const clip = parseTable(text, props.paste === "tsv" || props.paste === "csv" ? props.paste : "auto");
    if (!clip.length) return;
    const R = at ? { r1: at.r, r2: at.r, c1: at.c, c2: at.c } : untrack(range), keys = colKeys(), n = grid.count(), ro = read();
    const single = clip.length === 1 && (clip[0] as string[]).length === 1;
    const h0 = single ? R.r2 - R.r1 + 1 : clip.length, w0 = single ? R.c2 - R.c1 + 1 : Math.max(...clip.map((r) => r.length));
    const writes: Write[] = [], grow: Values[] = [];
    let width = 0;
    for (let i = 0; i < h0; i++) {
      const line = (single ? clip[0] : clip[i]) as string[], r = R.r1 + i, e = r < n ? grid.rowAt(r) : undefined;
      const fresh = r >= n && props.grow !== false ? freshValues() : null;
      if (!e && !fresh) continue;
      for (let j = 0; j < w0; j++) {
        const key = keys[R.c1 + j], f = key ? fieldOf(key) : undefined, raw = single ? line[0] : line[j];
        if (!key || !f || raw === undefined || !editable.has(key)) continue;
        width = Math.max(width, j + 1);
        const v = coerceCell(f, raw, ro);
        if (e) writes.push({ e, key, value: v }); else (fresh as Values)[key] = v;
      }
      if (fresh) grow.push(fresh);
    }
    if (grow.length > room()) say(lb("maxRows")(props.maxRows as number));
    const done = writeCells(lb("stepPaste"), writes, grow, () => { anchor.set({ r: R.r1, c: R.c1 }); grid.go(R.r1 + h0 - 1, R.c1 + Math.max(0, width - 1)); });
    if (done) say(lb("pasted")(h0, width));
  };
  const copyText = (): string => {
    const R = untrack(range), keys = colKeys(), o = { decimal: read().decimal, yes: lb("yes"), no: lb("no") };
    return toTSV(rowsIn(R).map((e) => keys.slice(R.c1, R.c2 + 1).map((k) => cellText(fieldOf(k), e.values[k], o))));
  };
  const copy = async (): Promise<string> => {
    const R = untrack(range), text = copyText();
    await clipboard().copy(text);
    say(lb("copied")((R.r2 - R.r1 + 1) * (R.c2 - R.c1 + 1)));
    return text;
  };
  const clear = (label = lb("stepClear")): void => {
    const R = untrack(range), keys = colKeys().slice(untrack(range).c1, untrack(range).c2 + 1), writes: Write[] = [];
    for (const e of rowsIn(R)) for (const k of keys) { const f = fieldOf(k); if (f) writes.push({ e, key: k, value: coerceCell(f, "") }); }
    const ops = setOps(writes);
    if (commit(label, ops)) say(lb("cleared")(writes.length));
  };
  // a value moved to another field goes through its text (a number pasted into a date column is read as a date)
  const carry = (from: string, to: string, v: unknown): unknown => {
    if (from === to) return v;
    const ff = fieldOf(from), ft = fieldOf(to);
    return ft ? coerceCell(ft, cellText(ff, v, { decimal: read().decimal, yes: lb("yes"), no: lb("no") }), read()) : v;
  };
  const fillTo = (R: Rect, T: Rect): void => {
    const keys = colKeys(), writes: Write[] = [];
    if (T.r1 > R.r2 || T.r2 < R.r1) { // vertical: each column continues its own series
      const up = T.r2 < R.r1, src = rowsIn(R), dst = rowsIn(T);
      for (let c = R.c1; c <= R.c2; c++) {
        const k = keys[c] as string;
        const seed = src.map((e) => e.values[k]);
        const next = up ? series(seed.slice().reverse(), dst.length).reverse() : series(seed, dst.length);
        dst.forEach((e, i) => writes.push({ e, key: k, value: next[i] }));
      }
    } else { // horizontal: each row continues across the columns
      const left = T.c2 < R.c1;
      for (const e of rowsIn(R)) {
        const seedKeys = keys.slice(R.c1, R.c2 + 1), seed = seedKeys.map((k) => e.values[k]);
        const targets = keys.slice(T.c1, T.c2 + 1), uniform = new Set(seedKeys.concat(targets).map((k) => fieldOf(k)?.type)).size === 1;
        const next = uniform ? (left ? series(seed.slice().reverse(), targets.length).reverse() : series(seed, targets.length)) : targets.map((_, i) => seed[(left ? seed.length - 1 - (i % seed.length) : i % seed.length)]);
        targets.forEach((k, i) => writes.push({ e, key: k, value: uniform ? next[i] : carry(seedKeys[left ? seedKeys.length - 1 - (i % seedKeys.length) : i % seedKeys.length] as string, k, next[i]) }));
      }
    }
    const ops = setOps(writes);
    const U: Rect = { r1: Math.min(R.r1, T.r1), r2: Math.max(R.r2, T.r2), c1: Math.min(R.c1, T.c1), c2: Math.max(R.c2, T.c2) };
    if (commit(lb("stepFill"), ops, () => { anchor.set({ r: U.r1, c: U.c1 }); grid.go(U.r2, U.c2); })) say(lb("filled")(writes.length));
  };
  const fillDown = (): void => {
    const R = untrack(range);
    if (R.r2 > R.r1) { // the range's first row goes down the range
      const keys = colKeys(), top = grid.rowAt(R.r1), writes: Write[] = [];
      if (!top) return;
      for (const e of rowsIn({ ...R, r1: R.r1 + 1 })) for (let c = R.c1; c <= R.c2; c++) { const k = keys[c] as string; writes.push({ e, key: k, value: top.values[k] }); }
      if (commit(lb("stepFill"), setOps(writes))) say(lb("filled")(writes.length));
    } else if (R.r1 > 0) { // one row: the row above comes down
      const keys = colKeys(), above = grid.rowAt(R.r1 - 1), e = grid.rowAt(R.r1), writes: Write[] = [];
      if (!above || !e) return;
      for (let c = R.c1; c <= R.c2; c++) { const k = keys[c] as string; writes.push({ e, key: k, value: above.values[k] }); }
      if (commit(lb("stepFill"), setOps(writes))) say(lb("filled")(writes.length));
    }
  };
  const viewIndex = (e: Entry): number => grid.table.rows().indexOf(e);
  const addRow = (values?: Partial<Values>, after?: Entry): void => {
    if (!room()) { say(lb("maxRows")(props.maxRows as number)); return; }
    const list = untrack(entries), at = after ? (untrack(where).get(after.key) ?? list.length - 1) + 1 : list.length;
    const e = newEntry(freshValues(values), !values);
    if (commit(lb("add"), [{ k: "ins", i: at, e }], () => { anchor.set(null); const r = viewIndex(e); if (r >= 0) grid.go(r, untrack(cursor).c); })) say(lb("added")(1));
  };
  const duplicate = (): void => {
    const src = rowsIn(untrack(range)).slice(0, room());
    if (!src.length) { if (!room()) say(lb("maxRows")(props.maxRows as number)); return; }
    const idx = untrack(where);
    const ops: Op[] = src.map((e) => ({ i: idx.get(e.key) as number, e })).sort((a, b) => b.i - a.i).map(({ i, e }): Op => ({ k: "ins", i: i + 1, e: newEntry({ ...e.values }, false) }));
    if (commit(lb("duplicate"), ops)) say(lb("added")(ops.length));
  };
  const remove = async (): Promise<void> => {
    const R = untrack(range), gone = rowsIn(R);
    if (!gone.length) return;
    const g = gen, keys = new Set(gone.map((e) => e.key));
    const outs: Promise<void>[] = [];
    for (const row of grid.scroller.querySelectorAll<HTMLElement>(".m-dg-body [data-r]")) { const e = grid.rowAt(Number(row.dataset["r"])); if (e && keys.has(e.key)) { const p = animate(row, "removed", true); if (p) outs.push(p); } }
    if (outs.length) await Promise.all(outs);
    if (g !== gen) return;
    const idx = untrack(where);
    const ops: Op[] = gone.map((e) => ({ i: idx.get(e.key), e })).filter((x): x is { i: number; e: Entry } => x.i != null).sort((a, b) => b.i - a.i).map(({ i, e }): Op => ({ k: "del", i, e }));
    if (commit(lb("remove"), ops, () => { anchor.set(null); grid.go(Math.min(R.r1, Math.max(0, grid.count() - 1)), untrack(cursor).c); })) say(lb("deleted")(ops.length));
  };
  const nextError = (): boolean => {
    const view = grid.table.rows(), n = view.length, keys = colKeys(), at = untrack(cursor);
    for (let s = 0; s < n; s++) {
      const r = (at.r + s) % n, e = view[r] as Entry, errs = errorsOf(e);
      if (!Object.keys(errs).length) continue;
      const cs = keys.map((k, c) => (errs[k] ? c : -1)).filter((c) => c >= 0 && (s > 0 || c > at.c));
      if (s === 0 && !cs.length) continue;
      const c = cs[0] ?? 0;
      anchor.set(null);
      grid.go(r, c);
      grid.focus();
      say(errs[keys[c] as string] ?? rowLevel(e) ?? "");
      later(() => void animate(grid.cellEl(r, c), "jump"), 40);
      return true;
    }
    // wrapped all the way: errors only before the cursor in its own row
    const e = view[at.r] as Entry | undefined;
    if (e && Object.keys(errorsOf(e)).length) { const c = keys.findIndex((k) => errorsOf(e)[k]); grid.go(at.r, Math.max(0, c)); return true; }
    return false;
  };
  const save = async (): Promise<boolean> => {
    if (untrack(saving)) return false;
    if (untrack(errorRows).length) { say(lb("fixFirst")); nextError(); return false; }
    const ch = untrack(changes);
    if (!ch.added.length && !ch.updated.length && !ch.removed.length) { say(lb("nothingToSave")); return true; }
    saving.set(true);
    try {
      await props.onSave?.([...ch.updated.map((u) => u.row), ...ch.added] as V[], ch as unknown as BulkChanges<V>);
      const list = untrack(entries).filter((e) => !blank(e));
      base.set(new Map(list.map((e) => [e.key, e.values])));
      history.markSaved();
      say(lb("saved"));
      return true;
    } catch {
      say(lb("saveFailed"));
      return false;
    } finally { saving.set(false); }
  };
  const selectAll = (): void => { anchor.set({ r: 0, c: 0 }); grid.go(grid.count() - 1, grid.columns().length - 1); };

  // ------------------------------------------------------------------ keys (before the grid's own)
  const onKey = (e: KeyboardEvent, at: { r: number; c: number }): void => {
    const mod = isMod(e), k = e.key;
    if (undoKeys(e, history)) return;
    if (NAV.has(k)) { if (e.shiftKey) { if (!untrack(anchor)) anchor.set(at); } else anchor.set(null); return; }
    if (k === "Tab" && !mod && !e.altKey) {
      const m = grid.columns().length, n = grid.count();
      let r = at.r, c = at.c + (e.shiftKey ? -1 : 1);
      if (c >= m) { c = 0; r++; } else if (c < 0) { c = m - 1; r--; }
      if (r < 0 || r >= n) return; // the first / last cell: Tab leaves the grid
      e.preventDefault(); anchor.set(null); grid.go(r, c);
      return;
    }
    const act = (fn: () => unknown): void => { e.preventDefault(); void fn(); };
    if (matches(e, "mod+c")) act(copy);
    else if (matches(e, "mod+x")) act(async () => { await copy(); clear(lb("stepCut")); });
    else if (matches(e, "mod+d")) act(fillDown);
    else if (matches(e, "mod+shift+d")) act(duplicate);
    else if (matches(e, "mod+a")) act(selectAll);
    else if (matches(e, "mod+enter")) act(() => addRow(undefined, grid.rowAt(at.r)));
    else if (mod && (k === "Delete" || k === "Backspace")) act(remove);
    else if (!mod && !e.altKey && (k === "Delete" || k === "Backspace")) act(() => clear());
    else if (k === "Escape" && untrack(anchor)) act(() => anchor.set(null));
  };

  // ------------------------------------------------------------------ pointer: range drag, fill handle
  let swallow = false;
  const eat = (): void => { swallow = true; later(() => { swallow = false; }, 60); };
  const cellAtPoint = (x: number, y: number): { r: number; c: number } | null => {
    const el = globalThis.document?.elementFromPoint?.(x, y);
    return el ? grid.cellAt({ target: el } as unknown as Event) : null;
  };
  const onDown = (e: PointerEvent): void => {
    if (e.button !== 0 || !grid) return;
    const target = e.target as Element;
    if (target.closest(".m-bet-handle")) { e.preventDefault(); e.stopPropagation(); fillDrag(e); return; }
    if (target.closest("input,select,textarea,button,.m-dg-head,.m-dg-foot")) return;
    const at = grid.cellAt(e);
    if (!at) return;
    if (e.shiftKey) { e.preventDefault(); if (!untrack(anchor)) anchor.set(untrack(cursor)); grid.go(at.r, at.c); grid.focus(); return; }
    anchor.set(null);
    pointerDrag(e, {
      scroll: grid.scroller,
      onStart: () => { anchor.set(at); grid.go(at.r, at.c); grid.focus(); },
      onMove: (p) => { const to = cellAtPoint(p.clientX, p.clientY); if (to) grid.go(to.r, to.c); },
      onEnd: () => eat(),
    });
  };
  const fillDrag = (e: PointerEvent): void => {
    const R = untrack(range);
    pointerDrag(e, {
      scroll: grid.scroller, threshold: 2,
      onMove: (p) => {
        const at = cellAtPoint(p.clientX, p.clientY);
        if (!at) return;
        fill.set(at.r > R.r2 ? { ...R, r1: R.r2 + 1, r2: at.r } : at.r < R.r1 ? { ...R, r1: at.r, r2: R.r1 - 1 }
          : at.c > R.c2 ? { ...R, c1: R.c2 + 1, c2: at.c } : at.c < R.c1 ? { ...R, c1: at.c, c2: R.c1 - 1 } : null);
      },
      onEnd: (_p, cancelled) => { const T = untrack(fill); fill.set(null); eat(); if (!cancelled && T) fillTo(R, T); grid.focus(); },
    });
  };

  // ------------------------------------------------------------------ cells
  const handle = (): Element => h("span", { class: "m-bet-handle", "aria-hidden": "true", title: lb("fillHandle") });
  const corner = (r: number, c: number): boolean => {
    if (props.fillHandle === false) return false;
    const R = range();
    return r === R.r2 && c === R.c2;
  };
  const cellClass = (e: Entry, key: string, r: number, c: number): string => {
    const R = range(), F = fill(), multi = R.r1 !== R.r2 || R.c1 !== R.c2;
    const inR = r >= R.r1 && r <= R.r2 && c >= R.c1 && c <= R.c2;
    const errs = errorsOf(e);
    return cx(
      inR && multi && "is-in-range", inR && multi && r === R.r1 && "is-rt", inR && multi && r === R.r2 && "is-rb", inR && multi && c === R.c1 && "is-rs", inR && multi && c === R.c2 && "is-re",
      corner(r, c) && "is-corner",
      F && r >= F.r1 && r <= F.r2 && c >= F.c1 && c <= F.c2 && "is-fill",
      !!errs[key] && "is-invalid",
      c === 0 && !!rowLevel(e) && "is-row-invalid",
      props.dirtyMarks !== false && dirtyKeys(e).includes(key) && "is-changed",
      props.dirtyMarks !== false && c === 0 && !base().has(e.key) && !blank(e) && "is-new",
      !editable.has(key) && "is-readonly",
    );
  };
  const cellView = (e: Entry, key: string): Node => {
    const f = fieldOf(key), v = e.values[key], err = errorsOf(e)[key];
    let body: unknown;
    if (f && isRaw(f, v)) body = String(v);
    else if (f?.type === "bool") body = v ? h("span", { class: "m-bet-yes" }, glyph(check), h("span", { class: "m-sr-only" }, lb("yes"))) : h("span", { class: "m-bet-no" }, h("span", { "aria-hidden": "true" }, "–"), h("span", { class: "m-sr-only" }, lb("no")));
    else body = String(formatValue(e, fmtCol.get(key) as never) ?? "");
    const text = typeof body === "string" ? body : "";
    // the cell's marks follow the range, the fill preview and the values on their own (a class binding per cell)
    const at = (): { r: number; c: number } => ({ r: viewAt().get(e) ?? -1, c: colKeys().indexOf(key) });
    return h("span", { class: () => { const p = at(); return cx("m-bet-val", cellClass(e, key, p.r, p.c)); }, title: err ? `${lb("invalid")}: ${err}` : text.length > 14 ? text : null },
      h("span", { class: "m-bet-text" }, body),
      err ? h("span", { class: "m-sr-only" }, ` — ${lb("invalid")}: ${err}`) : null,
      props.dirtyMarks !== false && dirtyKeys(e).includes(key) ? h("span", { class: "m-sr-only" }, ` — ${lb("changed")}`) : null,
      // the fill handle sits in the range's corner cell
      () => { const p = at(); return props.fillHandle !== false && editable.has(key) && corner(p.r, p.c) ? handle() : null; }) as Node;
  };

  const gridCols: DataGridColumn<Entry>[] = picked.map(({ sc, over }) => {
    const f = fieldOf(sc.key);
    return {
      key: sc.key, label: sc.label, type: sc.type, options: sc.options, align: sc.align, sortable: sc.sortable,
      width: WIDTH[sc.type] ?? (f?.type === "textarea" ? 240 : 180), groupable: false, filter: null,
      ...(over as Partial<DataGridColumn<Entry>>),
      value: (e: Entry) => e.values[sc.key],
      render: (e: Entry) => cellView(e, sc.key),
      editable: editable.has(sc.key),
    } as DataGridColumn<Entry>;
  });
  const table: TableState<Entry> = createTable<Entry>({
    rows: () => entries(), columns: gridCols as never, rowKey: (e: Entry) => e.key, paging: false, virtual: true,
    onEdit: (e: Entry, key: string, value: unknown) => editCell(e, key, value),
  });
  // a range never survives an edit starting
  effect(() => { if (table.editing()) untrack(() => anchor.set(null)); });

  // ------------------------------------------------------------------ toolbar
  const errCount = (): number => errorRows().length;
  let summary: HTMLElement | null = null;
  let hadErrors = false;
  effect(() => { const n = errCount(); if (n && !hadErrors && summary) void animate(summary, "jump"); hadErrors = n > 0; });
  const toolBtn = (k: BulkTool, label: () => string, icon: unknown, combo: string | null, run: () => unknown, disabled?: () => boolean): unknown =>
    tool(k) ? h(Button, { size: "sm", variant: "ghost", icon, title: () => labelWithKey(label(), combo), disabled, onClick: () => { void run(); grid.focus(); } }, label) : null;
  const bar = props.tools === false ? null : h("div", { class: "m-bet-bar", role: "toolbar", "aria-label": () => lb("tools") },
    toolBtn("add", () => lb("add"), plus, "mod+enter", () => addRow(), () => props.maxRows != null && entries().length >= props.maxRows),
    toolBtn("duplicate", () => lb("duplicate"), copyIcon, "mod+shift+d", duplicate),
    toolBtn("remove", () => lb("remove"), trash, "mod+delete", remove, () => !entries().length),
    toolBtn("fill", () => lb("fill"), arrowDown, "mod+d", fillDown),
    tool("undo") ? h("span", { class: "m-bet-pair" },
      h(IconButton, { size: "sm", variant: "ghost", icon: undoIcon, label: () => labelWithKey(lb("undo"), "mod+z"), disabled: () => !history.canUndo(), onClick: () => { void history.undo(); grid.focus(); } }),
      h(IconButton, { size: "sm", variant: "ghost", icon: redoIcon, label: () => labelWithKey(lb("redo"), "mod+shift+z"), disabled: () => !history.canRedo(), onClick: () => { void history.redo(); grid.focus(); } })) : null,
    h("span", { class: "m-bet-spacer" }),
    tool("errors") ? h("span", { class: "m-bet-errors", hidden: () => !errCount(), ref: (el: HTMLElement) => { summary = el; } },
      h("span", { class: "m-bet-errors-icon", "aria-hidden": "true" }, glyph(alertCircle)),
      h("span", { class: "m-bet-errors-text" }, () => lb("errors")(errCount())),
      h(Button, { size: "sm", variant: "ghost", class: "m-bet-next", iconEnd: arrowDown, onClick: () => nextError() }, () => lb("nextError"))) : null,
    tool("count") ? h("span", { class: "m-bet-count" }, () => lb("rows")(records().length), () => (changeCount() ? h("b", {}, ` · ${lb("changes")(changeCount())}`) : null)) : null,
    tool("save") ? h(Button, { size: "sm", variant: "primary", icon: saveIcon, loading: () => saving(), disabled: () => !changeCount(), onClick: () => void save() }, () => lb("save")) : null);

  const gridProps: DataGridProps<Entry> = {
    table, columns: gridCols, height: props.height ?? 420, rowHeight: props.rowHeight, toolbar: false, columnMenu: props.columnMenu,
    animate: props.motion !== false, label: () => val(props.label) ?? lb("grid"),
    empty: h("div", { class: "m-bet-empty" }, h("span", { class: "m-bet-empty-icon", "aria-hidden": "true" }, glyph(plus)), () => lb("empty")),
    api: (a) => { grid = wrap(a); },
  };
  const root = h("div", { class: () => cx("m-bet", val(props.class)), onPointerDown: onDown },
    bar, h(DataGrid as (p: DataGridProps<Entry>) => Element, gridProps),
    h(LiveStatus, { class: "m-bet-status", text: () => note() })) as HTMLElement;
  // the editor's keys come before the grid's own (capture): a key it handles does not reach DataGrid
  on<KeyboardEvent>(root, "keydown", (e) => { if (e.target !== grid.scroller) return; onKey(e, untrack(cursor)); if (e.defaultPrevented) e.stopPropagation(); }, true);
  // a click right after a drag is not a click on the cell under the pointer
  on<MouseEvent>(root, "click", (e) => { if (swallow) { e.stopPropagation(); e.preventDefault(); swallow = false; } }, true);
  if (props.paste !== false) clipboard().onPaste(grid.scroller, (p) => { if (p.event.target !== grid.scroller || untrack(table.editing)) return false; paste(p.text); return true; });

  props.api?.({
    rows: () => untrack(records) as V[], changes: () => untrack(changes) as unknown as BulkChanges<V>, errorCount: () => untrack(errorRows).length,
    save, paste, copy, addRow: (v) => addRow(v as Partial<Values> | undefined), duplicate, remove, fillDown, clear: () => clear(),
    select: (r1, c1, r2 = r1, c2 = c1) => { anchor.set({ r: r1, c: c1 }); grid.go(r2, c2); },
    undo: () => history.undo(), redo: () => history.redo(), nextError, grid: () => grid as unknown as DataGridApi<BulkRow<V>>,
  });
  return root;
}
