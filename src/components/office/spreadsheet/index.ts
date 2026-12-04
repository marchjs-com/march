// Spreadsheet (march/office): cells, formulas and formats on DataGrid. Folder: src/components/office/spreadsheet/.
//   <Spreadsheet bind:cells={$sheet} />                              // { A1: { v: "Gelir" }, B2: { f: "SUM(B3:B9)" } }
//   <Spreadsheet cells={budget} collab={room} rows={200} cols={12} /> // several people at once (march/collab)
// The engine is march/sheet (A1 references, the formula parser, a dependency graph with incremental recalculation,
// #CYCLE! for loops, locale-aware numbers and dates, TSV); the view is DataGrid (virtual rows AND columns, pinned
// row numbers, column resize, keyboard cursor) driven through its `api`. Over the grid sit the selection frame with
// its fill handle, the in-cell editor and other people's cursors. Every value that changes ticks on the motion engine,
// the frame glides to the new range, the references of the formula being typed light up in colours.
//
// Pseudocode (semantic-map vocabulary):
//   READ prop cells|rows|cols|functions|locale|readonly|collab|labels|motion
//   STATE engine (march/sheet), selection (anchor, cursor), editing, history (managers/undo › undoHistory | collab)
//   RENDER toolbar (UndoRedo, IconButton bold|italic|underline, Menu format, decimals) + formula bar (TextInput) +
//          DataGrid (api) + overlay (frame, fill handle, editor TextInput, peers, formula refs) + status bar
//   ON key arrows|Home|End|PageUp|PageDown (moveCursor; Shift extends) | Enter|F2 edit | Delete clear | mod+B/I/U |
//          undo keys | typing starts an edit; ON copy|cut|paste (TSV); ON pointer drag → range (pointerDrag)
//   ANIMATE frame (FLIP glide), changed values (tick), editor (enter)
//   SYNC collab (ops per cell, presence = selection)
//   ANNOUNCE selection and results; EMIT cells, onChange, onSelect
import "./spreadsheet.css";
import { signal, computed, effect, untrack, batch, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale as appLocale } from "../../../core/i18n.ts";
import { cx, val, uid, on, isRtl, setStyle, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model } from "../../../forms/util.ts";
import { isMod, undoKeys } from "../../../ui/key-label.ts";
import { peerColor } from "../../../ui/format.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { undoHistory, type UndoStack } from "../../../managers/undo/history.ts";
import {
  createEngine, addr, colName, parseRange, rangeText, rect as rectOf, inRect, cellsOf, parse, refsOf, shiftFormula, moveRefs,
  display, parseInput, editText, toDelimited, parseDelimited, isError,
  type Scalar, type SheetFunction, type CellStyle, type NumberFormat, type Rect, type CellPos,
} from "../../../sheet/index.ts";
import type { Collab, Op } from "../../../collab/index.ts";
import { DataGrid, type DataGridApi, type DataGridColumn } from "../../data/data-grid/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { UndoRedo } from "../../actions/undo-redo/index.ts";
import { ContextMenu } from "../../overlays/context-menu/index.ts";
import { bold as boldIcon } from "../../../icons/glyphs/bold.ts";
import { italic as italicIcon } from "../../../icons/glyphs/italic.ts";
import { strikethrough } from "../../../icons/glyphs/strikethrough.ts";
import { hash } from "../../../icons/glyphs/hash.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { CellStyle, NumberFormat, Scalar, SheetFunction } from "../../../sheet/index.ts";

/** One cell: a value (`v`) or a formula (`f`, without "="), and its look (`s`). */
export interface SheetCell { v?: Scalar | undefined; f?: string | undefined; s?: CellStyle | undefined }
/** The sheet: cells by A1 address. */
export type SheetCells = Record<string, SheetCell>;
/** The collaborative document a Spreadsheet edits: `createCollab({ base: { cells: {} } })`. */
export interface SheetDoc { cells: SheetCells }

/** What `motion` animates. */
export type SpreadsheetMotionKind = "frame" | "tick" | "editor";
/** `true` (default) · `false` / "none" · an easing name · `{ duration, easing }` · `(el, kind) => …`. */
export type SpreadsheetMotion = boolean | "none" | (string & {}) | { duration?: number | undefined; easing?: string | undefined } | ((el: HTMLElement, kind: SpreadsheetMotionKind) => unknown);

/** Texts Spreadsheet writes (defaults are translated). */
export interface SpreadsheetLabels {
  sheet?: string; formula?: string; nameBox?: string; tools?: string; bold?: string; italic?: string; strike?: string;
  format?: string; decimalsLess?: string; decimalsMore?: string; sum?: string; average?: string; count?: string;
  insertRowAbove?: string; insertRowBelow?: string; deleteRow?: string; insertColLeft?: string; insertColRight?: string; deleteCol?: string;
  clear?: string; copy?: string; cut?: string; paste?: string; alignStart?: string; alignCenter?: string; alignEnd?: string; editing?: string;
  /** Names of the number formats. */
  formats?: Partial<Record<NumberFormat, string>>;
  /** Spoken after moving: "B4, 1.250, formula =SUM(B1:B3)". */
  cell?: ((address: string, shown: string, formula: string | null) => string) | undefined;
  /** Spoken after selecting a range. */
  range?: ((range: string, count: number) => string) | undefined;
}

/** What `api` hands out. */
export interface SpreadsheetApi {
  /** The sheet's cells now. */
  cells(): SheetCells;
  /** The calculated value of a cell. */
  value(address: string): Scalar;
  /** What a cell shows. */
  text(address: string): string;
  /** Writes cells (one undo step): `set({ B2: 10, B3: "=B2*2" })` (typed like in the editor) or `{ B2: { v: 10 } }`. */
  set(entries: Record<string, string | number | boolean | SheetCell | null>, label?: string): void;
  /** Selects a range ("B2:D9") and scrolls to it. */
  select(range: string): void;
  /** The selected range ("B2:D9"). */
  selection(): string;
  /** The selection as tab-separated text (what Copy puts on the clipboard). */
  copyText(): string;
  focus(): void;
  undo(): void;
  redo(): void;
  history: UndoStack;
}

export interface SpreadsheetProps {
  /** The cells by A1 address (`{ A1: { v: 12 }, A2: { f: "A1*2", s: { fmt: "currency" } } }`), a signal, or `bind:cells`. @tr A1 adresine göre hücreler (`{ A1: { v: 12 }, A2: { f: "A1*2", s: { fmt: "currency" } } }`), bir sinyal ya da `bind:cells`. */
  cells?: SheetCells | Signal<SheetCells> | null | undefined;
  /** Writes the cells back (set by `bind:cells`). @tr Hücreleri geri yazar (`bind:cells` bunu verir). */
  setCells?: ((v: SheetCells) => void) | undefined;
  /** Called with all cells after every change. @tr Her değişiklikten sonra tüm hücrelerle çağrılır. */
  onChange?: Handler<[cells: SheetCells]> | undefined;
  /** Rows shown (default 100; more appear when the data reaches further). @tr Gösterilen satırlar (varsayılan 100; veri daha ileri giderse artar). */
  rows?: MaybeFn<number | undefined>;
  /** Columns shown (default 26: A–Z). @tr Gösterilen sütunlar (varsayılan 26: A–Z). */
  cols?: MaybeFn<number | undefined>;
  /** Functions of your own by upper-case name: `{ KDV: (args) => … }`. @tr Büyük harfli adlarıyla kendi fonksiyonlarınız: `{ KDV: (args) => … }`. */
  functions?: Record<string, SheetFunction> | undefined;
  /** Locale of numbers and dates (default: the app's language). @tr Sayı ve tarihlerin yerel ayarı (varsayılan: uygulamanın dili). */
  locale?: MaybeFn<string | undefined>;
  /** ISO code of the currency format (default "TRY"). @tr Para biçiminin ISO kodu (varsayılan "TRY"). */
  currency?: MaybeFn<string | undefined>;
  /** The formula bar with the name box (default true). @tr Ad kutulu formül çubuğu (varsayılan true). */
  formulaBar?: MaybeFn<boolean | undefined>;
  /** The toolbar: true (default), false, or which tools: "history", "style", "format". @tr Araç çubuğu: true (varsayılan), false ya da hangi araçlar: "history", "style", "format". */
  toolbar?: boolean | readonly ("history" | "style" | "format")[] | undefined;
  /** Sum / average / count of the selection under the grid (default true). @tr Seçimin toplam / ortalama / sayısı ızgaranın altında (varsayılan true). */
  statusBar?: MaybeFn<boolean | undefined>;
  /** The first N rows stay in view while scrolling (frozen rows). @tr İlk N satır kaydırırken görünür kalır (dondurulmuş satırlar). */
  frozenRows?: MaybeFn<number | undefined>;
  /** Width of the columns in px (default 112), or widths by column letter. @tr Sütun genişliği px (varsayılan 112) ya da sütun harfine göre genişlikler. */
  columnWidth?: number | Record<string, number> | undefined;
  /** Row height in px (default 32). @tr Satır yüksekliği px (varsayılan 32). */
  rowHeight?: number | undefined;
  /** Height of the grid in px (default 420). @tr Izgaranın yüksekliği px (varsayılan 420). */
  height?: number | undefined;
  /** Look only: no editing. @tr Yalnız bakış: düzenleme yok. */
  readonly?: boolean | undefined;
  /** Work together: a march/collab replica of `{ cells }`; edits go to everyone, others' cursors show. @tr Birlikte çalışma: `{ cells }` belgesinin bir march/collab kopyası; düzenlemeler herkese gider, diğerlerinin imleçleri görünür. */
  collab?: Collab<SheetDoc> | undefined;
  /** Undo history to record into (default: its own, or the collab's). @tr Kaydedilecek geri alma geçmişi (varsayılan: kendisininki ya da collab'ınki). */
  history?: UndoStack | undefined;
  /** Right-click menu with row / column insert and delete (default true). @tr Satır / sütun ekleme ve silmeli sağ tık menüsü (varsayılan true). */
  contextMenu?: boolean | undefined;
  /** Called when the selection changes, with its range text. @tr Seçim değişince aralık metniyle çağrılır. */
  onSelect?: Handler<[range: string]> | undefined;
  /** Own texts; defaults are the translated ones. @tr Kendi metinleriniz; varsayılanlar çevrilmiş olanlar. */
  labels?: SpreadsheetLabels | undefined;
  /** Animations: true (default), false / "none", an easing name, `{ duration, easing }` or `(el, kind) => …`. @tr Animasyonlar: true (varsayılan), false / "none", bir yumuşatma adı, `{ duration, easing }` ya da `(el, kind) => …`. */
  motion?: SpreadsheetMotion | undefined;
  /** Receives the sheet API once. @tr Tablo API'sini bir kez alır. */
  api?: ((api: SpreadsheetApi) => void) | undefined;
  /** Extra classes (`m-ss`); parts: `m-ss-bar`, `m-ss-fx`, `m-ss-v`, `m-ss-frame`, `m-ss-fill`, `m-ss-editor`, `m-ss-peer`, `m-ss-ref`, `m-ss-status`. @tr Ek sınıflar (`m-ss`); parçalar: `m-ss-bar`, `m-ss-fx`, `m-ss-v`, `m-ss-frame`, `m-ss-fill`, `m-ss-editor`, `m-ss-peer`, `m-ss-ref`, `m-ss-status`. */
  class?: ClassProp;
}

interface SheetRow { id: number }
const ROW_HEAD = 52;
const REF_TONES = ["brand-blue", "brand-orange", "brand-green", "brand-purple", "brand-pink", "cat-2"];
const BASE: Record<SpreadsheetMotionKind, [number, string]> = { frame: [180, "expo"], tick: [420, "expo"], editor: [160, "out"] };
const FORMATS: NumberFormat[] = ["general", "number", "percent", "currency", "date", "text"];
const cleanStyle = (s: CellStyle | undefined): CellStyle | undefined => {
  if (!s) return undefined;
  const o = Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined && v !== false)) as CellStyle;
  return Object.keys(o).length ? o : undefined;
};
const cleanCell = (c: SheetCell | null | undefined): SheetCell | null => {
  if (!c) return null;
  const s = cleanStyle(c.s);
  const out: SheetCell = {};
  if (c.f) out.f = c.f.replace(/^=/, ""); else if (c.v !== undefined && c.v !== null && c.v !== "") out.v = c.v;
  if (s) out.s = s;
  return out.f !== undefined || out.v !== undefined || out.s ? out : null;
};

/** A spreadsheet: `<Spreadsheet bind:cells={$sheet} />`. */
export function Spreadsheet(props: SpreadsheetProps): Element {
  const [getCells, setCellsOut] = model<SheetCells>(props, {}, "cells");
  const L = (): SpreadsheetLabels => props.labels ?? {};
  const collab = props.collab;
  const history = props.history ?? collab?.history ?? undoHistory({ mergeMs: 600 });
  const id = uid("m-ss");
  const loc = (): string => val(props.locale) ?? appLocale() ?? "en";
  const dopts = () => ({ locale: loc(), currency: val(props.currency) ?? "TRY", bools: [t`TRUE`, t`FALSE`] as const });
  const ro = (): boolean => !!props.readonly;
  const rowH = props.rowHeight ?? 32;
  const engine = createEngine({ functions: props.functions, locale: loc });
  let cells: SheetCells = {};
  let lastOut: unknown;
  const version = signal(0);
  const nRows = signal(0), nCols = signal(0);
  const rowObjs = signal<SheetRow[]>([]);
  const anchor = signal<CellPos>({ r: 0, c: 0 });
  const cursor = signal<CellPos>({ r: 0, c: 0 });
  const editing = signal<{ r: number; c: number; mode: "type" | "edit"; from: "cell" | "bar" } | null>(null);
  const draft = signal("");
  const live = signal("");
  const fillTo = signal<Rect | null>(null);
  let grid: DataGridApi<SheetRow> | null = null;
  let editorInput: HTMLInputElement | null = null;
  let barInput: HTMLInputElement | null = null;
  let ready = false;
  const say = (s: string): void => { live.set(""); queueMicrotask(() => live.set(s)); };
  const sel = computed((): Rect => rectOf(anchor(), cursor()));

  // ------------------------------------------------------------------ motion (one engine: play)
  const off = (): boolean => (typeof props.motion === "function" ? still(true) : still(props.motion as never));
  const fx = (el: Element, kind: SpreadsheetMotionKind, frames: Keyframe[], delay = 0): void => {
    if (!ready || off()) return;
    const m = props.motion;
    if (typeof m === "function") { void m(el as HTMLElement, kind); return; }
    const o = m && typeof m === "object" ? m : {};
    const [duration, easing] = BASE[kind];
    play(el, frames, { duration: o.duration ?? duration, easing: (typeof m === "string" && m !== "none" ? m : o.easing) ?? easing, delay });
  };

  // ------------------------------------------------------------------ size of the sheet
  const extent = (list: SheetCells): CellPos => {
    let r = 0, c = 0;
    for (const a of Object.keys(list)) { const x = parseRange(a); if (x) { r = Math.max(r, x.r2 + 1); c = Math.max(c, x.c2 + 1); } }
    return { r, c };
  };
  const resize = (): void => {
    const e = extent(cells);
    const R = Math.max(val(props.rows) ?? 100, e.r + 1), C = Math.max(val(props.cols) ?? 26, e.c + 1);
    if (R !== nRows.peek()) {
      const old = rowObjs.peek();
      rowObjs.set(Array.from({ length: R }, (_, i) => old[i] ?? { id: i }));
      nRows.set(R);
    }
    if (C !== nCols.peek()) nCols.set(C);
  };
  // rows whose cells changed get a new object: DataGrid draws exactly those again
  const touch = (addrs: Iterable<string>): void => {
    const rows = new Set<number>();
    for (const a of addrs) { const x = parseRange(a); if (x) rows.add(x.r1); }
    if (!rows.size) return;
    const list = rowObjs.peek().slice();
    for (const r of rows) if (r < list.length) list[r] = { id: r };
    rowObjs.set(list);
  };

  // ------------------------------------------------------------------ loading and writing
  const inputOf = (c: SheetCell | undefined): { v?: Scalar; f?: string } | null => (!c ? null : c.f ? { f: c.f } : c.v !== undefined ? { v: c.v } : null);
  const load = (list: SheetCells): void => {
    cells = {};
    for (const [a, c] of Object.entries(list ?? {})) { const x = cleanCell(c); if (x && parseRange(a)) cells[a.toUpperCase()] = x; }
    engine.load(Object.fromEntries(Object.entries(cells).map(([a, c]) => [a, inputOf(c)])));
    resize();
    rowObjs.set(rowObjs.peek().map((r) => ({ id: r.id })));
    version.set(version.peek() + 1);
  };
  const publish = (): void => {
    const out = { ...cells };
    lastOut = out;
    setCellsOut(out);
  };
  /** Write cells here (no history): returns the addresses whose shown value changed. */
  const writeLocal = (entries: [string, SheetCell | null][]): Set<string> => {
    const inputs: [string, { v?: Scalar; f?: string } | null][] = [];
    const touched: string[] = [];
    for (const [a, c] of entries) {
      const x = cleanCell(c);
      const prev = cells[a];
      if (x) cells[a] = x; else delete cells[a];
      touched.push(a);
      if (JSON.stringify(inputOf(prev)) !== JSON.stringify(inputOf(x ?? undefined))) inputs.push([a, inputOf(x ?? undefined)]);
    }
    const changed = inputs.length ? engine.setMany(inputs) : new Set<string>();
    resize();
    touch([...changed, ...touched]);
    version.set(version.peek() + 1);
    queueMicrotask(() => tick(changed));
    return changed;
  };
  const toPaths = (entries: [string, SheetCell | null][]) => entries.map(([a, c]) => { const x = cleanCell(c); return x ? { path: ["cells", a], value: x } : { path: ["cells", a], del: true }; });
  /** Write cells as one undo step (sent to everyone with collab). */
  const write = (entries: [string, SheetCell | null][], label: string, merge?: string): void => {
    if (ro() || !entries.length) return;
    if (collab) {
      writeLocal(entries);
      collab.apply(toPaths(entries), { label, ...(merge ? { merge } : {}) });
    } else {
      const before = entries.map(([a]): [string, SheetCell | null] => [a, cells[a] ? structuredClone(cells[a]!) : null]);
      writeLocal(entries);
      history.push({ label, ...(merge ? { merge } : {}), undo: () => { writeLocal(before); publish(); }, redo: () => { writeLocal(entries); publish(); } });
    }
    publish();
  };

  effect(() => {
    const v = getCells();
    if (v === lastOut) return;
    lastOut = v;
    untrack(() => { if (collab) return; load(v ?? {}); });
  });
  if (collab) {
    // the shared document is the truth: start from it (or seed it with the given cells), follow every change
    const docCells = (): SheetCells => (collab.doc() as SheetDoc | undefined)?.cells ?? {};
    const start = untrack(docCells);
    if (!Object.keys(start).length && Object.keys(untrack(getCells) ?? {}).length) {
      load(untrack(getCells) ?? {});
      collab.apply(Object.entries(cells).map(([a, c]) => ({ path: ["cells", a], value: c })), { undo: false });
    } else load(start);
    onCleanup(collab.subscribe((doc, ops: Op[], origin) => {
      const all = (doc as SheetDoc).cells ?? {};
      const addrs = new Set<string>();
      let whole = false;
      for (const op of ops) { if (op.path[0] !== "cells") continue; if (op.path.length < 2) whole = true; else addrs.add(op.path[1]!); }
      if (whole) { load(all); publish(); return; }
      const entries: [string, SheetCell | null][] = [];
      for (const a of addrs) if (JSON.stringify(cells[a] ?? null) !== JSON.stringify(cleanCell(all[a]))) entries.push([a, all[a] ?? null]);
      if (!entries.length) return;
      writeLocal(entries);
      publish();
      if (origin === "remote") flashRemote(entries.map(([a]) => a));
    }));
  }

  // ------------------------------------------------------------------ reading cells
  const styleOf = (a: string): CellStyle | undefined => cells[a]?.s;
  const shown = (a: string): string => display(engine.value(a), styleOf(a), dopts());
  const cellNode = (row: SheetRow, c: number): Element => {
    const a = addr(row.id, c), v = engine.value(a), s = styleOf(a);
    const kind = v === null ? "empty" : isError(v) ? "err" : typeof v === "number" ? "num" : typeof v === "boolean" ? "bool" : "text";
    const align = s?.align ?? (kind === "num" ? "end" : kind === "bool" || kind === "err" ? "center" : "start");
    const el = h("span", {
      class: cx("m-ss-v", `is-${kind}`, `m-align-${align}`, s?.b && "is-b", s?.i && "is-i", s?.u && "is-u", s?.wrap && "is-wrap", s?.fill && "is-filled", s?.color && "is-colored", cells[a]?.f && "is-formula"),
      "data-a": a, title: isError(v) ? errorHint(v.error) : null,
    }, display(v, s, dopts())) as HTMLElement;
    if (s?.fill || s?.color) setStyle(el, { "--m-ss-fill": s.fill ? `var(--m-${s.fill})` : null, "--m-ss-color": s.color ? `var(--m-${s.color}-text, var(--m-${s.color}))` : null });
    return el;
  };
  const errorHint = (code: string): string => ({
    "#DIV/0!": t`Division by zero`, "#REF!": t`A reference points outside the sheet`, "#NAME?": t`Unknown function or name`,
    "#VALUE!": t`A value of the wrong type`, "#CYCLE!": t`The formula refers to itself`, "#N/A": t`No value`, "#NUM!": t`Invalid number`,
  } as Record<string, string>)[code] ?? code;

  // ------------------------------------------------------------------ columns for DataGrid
  const widthOf = (c: number): number => { const w = props.columnWidth; return typeof w === "number" ? w : (w?.[colName(c)] ?? 112); };
  const columns = computed((): DataGridColumn<SheetRow>[] => {
    const n = nCols();
    const out: DataGridColumn<SheetRow>[] = [{
      key: "#", label: "", width: ROW_HEAD, minWidth: ROW_HEAD, pin: "left", sortable: false, resizable: false, filter: null, searchable: false, groupable: false,
      cellClass: "m-ss-rowhead", align: "center",
      render: (row) => h("span", { class: "m-ss-rownum", "data-row": String(row.id) }, String(row.id + 1)),
    }];
    for (let c = 0; c < n; c++) out.push({
      key: colName(c), label: colName(c), width: widthOf(c), minWidth: 40, sortable: false, filter: null, searchable: false, groupable: false, resizable: true,
      cellClass: "m-ss-cell",
      render: (row) => cellNode(row, c),
    });
    return out;
  });

  // ------------------------------------------------------------------ geometry (content coordinates of the grid's scroller)
  const scroller = (): HTMLElement | null => grid?.scroller ?? null;
  const colX = (c: number): number => {
    let x = ROW_HEAD;
    for (let k = 0; k < c; k++) x += grid?.table.widthOf(colName(k)) ?? widthOf(k);
    return x;
  };
  const colW = (c: number): number => grid?.table.widthOf(colName(c)) ?? widthOf(c);
  const headH = (): number => rowH + 4;
  const frozen = (): number => Math.max(0, val(props.frozenRows) ?? 0);
  const rowY = (r: number): number => headH() + r * rowH + (r < frozen() ? (scroller()?.scrollTop ?? 0) : 0);
  const box = (x: Rect): { x: number; y: number; w: number; h: number } => {
    const x0 = colX(x.c1), y0 = rowY(x.r1);
    let w = 0; for (let c = x.c1; c <= x.c2; c++) w += colW(c);
    return { x: x0, y: y0, w, h: rowY(x.r2) + rowH - y0 };
  };
  const place = (el: HTMLElement, b: { x: number; y: number; w: number; h: number }): void => {
    setStyle(el, { "inset-inline-start": `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
  };
  const cellAtPoint = (x: number, y: number): CellPos | null => {
    const el = globalThis.document?.elementFromPoint?.(x, y);
    const cell = el?.closest?.(".m-dg-cell[data-c]");
    const row = el?.closest?.("[data-r]");
    if (!cell || !row || !root.contains(cell)) return null;
    return { r: Number((row as HTMLElement).dataset["r"]), c: Math.max(0, Number((cell as HTMLElement).dataset["c"]) - 1) };
  };

  // ------------------------------------------------------------------ selection
  const clampPos = (p: CellPos): CellPos => ({ r: clamp(p.r, 0, nRows.peek() - 1), c: clamp(p.c, 0, nCols.peek() - 1) });
  const moveTo = (p: CellPos, extend = false): void => {
    const q = clampPos(p);
    batch(() => { cursor.set(q); if (!extend) anchor.set(q); });
    grid?.go(q.r, q.c + 1);
    announce();
  };
  const selectRect = (x: Rect): void => {
    batch(() => { anchor.set({ r: x.r1, c: x.c1 }); cursor.set({ r: x.r2, c: x.c2 }); });
    grid?.go(x.r2, x.c2 + 1);
    announce();
  };
  const selectCols = (c: number, extend: boolean): void => {
    const a = extend ? anchor.peek().c : c;
    batch(() => { anchor.set({ r: 0, c: a }); cursor.set({ r: nRows.peek() - 1, c }); });
    grid?.go(0, c + 1);
    announce();
    grid?.focus();
  };
  const announce = (): void => {
    const x = untrack(sel);
    props.onSelect?.(rangeText(x));
    collab?.setPresence({ selection: [rangeText(x)] });
    if (x.r1 === x.r2 && x.c1 === x.c2) {
      const a = addr(x.r1, x.c1), f = cells[a]?.f ? `=${cells[a]!.f}` : null;
      say(L().cell?.(a, shown(a), f) ?? (f ? t`${a}, ${shown(a) || t`empty`}, formula ${f}` : t`${a}, ${shown(a) || t`empty`}`));
    } else {
      const n = (x.r2 - x.r1 + 1) * (x.c2 - x.c1 + 1);
      say(L().range?.(rangeText(x), n) ?? t`${rangeText(x)} selected, ${n} cells`);
    }
  };

  // ------------------------------------------------------------------ editing
  const textOf = (a: string): string => editText(cells[a] ? inputOf(cells[a]) ?? undefined : undefined, styleOf(a), loc());
  const startEdit = (mode: "type" | "edit", text?: string, from: "cell" | "bar" = "cell"): void => {
    if (ro()) return;
    const p = cursor.peek();
    batch(() => { anchor.set(p); draft.set(text ?? textOf(addr(p.r, p.c))); editing.set({ r: p.r, c: p.c, mode, from }); });
    if (from === "cell") queueMicrotask(() => { if (!editorInput) return; editorInput.focus(); const n = editorInput.value.length; editorInput.setSelectionRange?.(n, n); });
  };
  const commitEdit = (move: CellPos | null): void => {
    const e = editing.peek();
    if (!e) return;
    const a = addr(e.r, e.c), text = draft.peek();
    editing.set(null);
    if (text !== textOf(a)) {
      const p = parseInput(text, loc());
      const prev = cells[a];
      const s = p.fmt && !prev?.s?.fmt ? { ...(prev?.s ?? {}), fmt: p.fmt } : prev?.s;
      write([[a, p.f ? { f: p.f, s } : { v: p.v ?? null, s }]], t`Edit ${a}`);
    }
    grid?.focus();
    if (move) moveTo({ r: e.r + move.r, c: e.c + move.c });
  };
  const cancelEdit = (): void => { if (!editing.peek()) return; editing.set(null); grid?.focus(); };
  const editKey = (e: KeyboardEvent): void => {
    const ed = editing.peek();
    if (!ed) return;
    if (e.key === "Enter") { e.preventDefault(); commitEdit({ r: e.shiftKey ? -1 : 1, c: 0 }); }
    else if (e.key === "Tab") { e.preventDefault(); commitEdit({ r: 0, c: e.shiftKey ? -1 : 1 }); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancelEdit(); }
    else if (ed.mode === "type" && ed.from === "cell" && /^Arrow/.test(e.key) && !pointable()) {
      e.preventDefault();
      commitEdit(e.key === "ArrowUp" ? { r: -1, c: 0 } : e.key === "ArrowDown" ? { r: 1, c: 0 } : e.key === "ArrowLeft" ? { r: 0, c: rtl() ? 1 : -1 } : { r: 0, c: rtl() ? -1 : 1 });
    }
  };
  // a formula waiting for an operand: a click on a cell writes its address
  const pointable = (): boolean => /^=.*[=(,;+\-*/^&<>:]$|^=$/.test(draft.peek());
  const insertRef = (ref: string): void => {
    const input = editing.peek()?.from === "bar" ? barInput : editorInput;
    const v = draft.peek();
    draft.set(v + ref);
    queueMicrotask(() => { input?.focus(); const n = (v + ref).length; input?.setSelectionRange?.(n, n); });
  };
  // the references of the formula being typed, in colours
  const refRects = computed((): { rect: Rect; tone: string }[] => {
    const text = editing() ? draft() : null;
    if (!text || !text.startsWith("=")) return [];
    let refs: ReturnType<typeof refsOf>;
    try { refs = refsOf(parse(text.slice(1))); } catch { return []; }
    const out: { rect: Rect; tone: string }[] = [];
    for (const c of refs.cells) out.push({ rect: { r1: c.r, c1: c.c, r2: c.r, c2: c.c }, tone: REF_TONES[out.length % REF_TONES.length]! });
    for (const [a, b] of refs.ranges) out.push({ rect: rectOf(a, b), tone: REF_TONES[out.length % REF_TONES.length]! });
    return out.slice(0, 12);
  });

  // ------------------------------------------------------------------ commands on the selection
  const eachSel = (fn: (a: string) => [string, SheetCell | null] | null): [string, SheetCell | null][] => {
    const out: [string, SheetCell | null][] = [];
    for (const p of cellsOf(sel.peek())) { const e = fn(addr(p.r, p.c)); if (e) out.push(e); }
    return out;
  };
  const clear = (): void => write(eachSel((a) => (cells[a] && (cells[a]!.v !== undefined || cells[a]!.f) ? [a, cells[a]!.s ? { s: cells[a]!.s } : null] : null)), t`Clear`);
  const restyle = (patch: (s: CellStyle) => CellStyle, label: string): void =>
    write(eachSel((a) => [a, { ...(cells[a] ?? {}), s: patch({ ...(cells[a]?.s ?? {}) }) }]), label);
  const all = (pred: (s: CellStyle) => boolean): boolean => { const x = sel(); version(); for (const p of cellsOf(x)) if (!pred(cells[addr(p.r, p.c)]?.s ?? {})) return false; return true; };
  const toggleStyle = (k: "b" | "i" | "u"): void => { const on = !all((s) => !!s[k]); restyle((s) => ({ ...s, [k]: on || undefined }), k === "b" ? L().bold ?? t`Bold` : k === "i" ? L().italic ?? t`Italic` : L().strike ?? t`Strikethrough`); };
  const setFormat = (fmt: NumberFormat): void => restyle((s) => ({ ...s, fmt: fmt === "general" ? undefined : fmt }), L().format ?? t`Number format`);
  const setAlign = (align: CellStyle["align"]): void => restyle((s) => ({ ...s, align }), t`Alignment`);
  const stepDecimals = (d: number): void => restyle((s) => {
    const now = s.dec ?? (s.fmt === "number" || s.fmt === "currency" ? 2 : 0);
    return { ...s, dec: clamp(now + d, 0, 10), fmt: s.fmt && s.fmt !== "general" ? s.fmt : "number" };
  }, d > 0 ? L().decimalsMore ?? t`More decimals` : L().decimalsLess ?? t`Fewer decimals`);
  const curFormat = computed((): NumberFormat => { version(); const p = cursor(); return cells[addr(p.r, p.c)]?.s?.fmt ?? "general"; });
  const formatName = (f: NumberFormat): string => L().formats?.[f] ?? ({ general: t`Automatic`, number: t`Number`, percent: t`Percent`, currency: t`Currency`, date: t`Date`, text: t`Text` })[f];

  // ------------------------------------------------------------------ clipboard (TSV; formulas move with the paste)
  let copied: { text: string; origin: CellPos; cells: (SheetCell | null)[][] } | null = null;
  const copyText = (): string => {
    const x = sel.peek(), rows: string[][] = [];
    for (let r = x.r1; r <= x.r2; r++) { const row: string[] = []; for (let c = x.c1; c <= x.c2; c++) row.push(shown(addr(r, c))); rows.push(row); }
    return toDelimited(rows);
  };
  const doCopy = (e: ClipboardEvent, cut: boolean): void => {
    if (editing.peek() || !(e.target as Element | null)?.closest?.(".m-dg-scroll")) return;
    e.preventDefault();
    const x = sel.peek(), text = copyText(), grid2: (SheetCell | null)[][] = [];
    for (let r = x.r1; r <= x.r2; r++) { const row: (SheetCell | null)[] = []; for (let c = x.c1; c <= x.c2; c++) row.push(cells[addr(r, c)] ? structuredClone(cells[addr(r, c)]!) : null); grid2.push(row); }
    copied = { text, origin: { r: x.r1, c: x.c1 }, cells: grid2 };
    e.clipboardData?.setData("text/plain", text);
    if (cut && !ro()) clear();
  };
  const doPaste = (e: ClipboardEvent): void => {
    if (editing.peek() || ro() || !(e.target as Element | null)?.closest?.(".m-dg-scroll")) return;
    const text = e.clipboardData?.getData("text/plain") ?? "";
    if (!text) return;
    e.preventDefault();
    pasteText(text);
  };
  const pasteText = (text: string): void => {
    const at = { r: sel.peek().r1, c: sel.peek().c1 }, entries: [string, SheetCell | null][] = [];
    if (copied && copied.text === text) {
      const dr = at.r - copied.origin.r, dc = at.c - copied.origin.c;
      copied.cells.forEach((row, i) => row.forEach((c, j) => {
        entries.push([addr(at.r + i, at.c + j), c ? { ...c, ...(c.f ? { f: shiftFormula(c.f, dr, dc) } : {}) } : null]);
      }));
    } else {
      parseDelimited(text.replace(/\r?\n$/, ""), text.includes("\t") ? "\t" : text.includes(";") && !text.includes(",") ? ";" : "\t").forEach((row, i) => row.forEach((s, j) => {
        const p = parseInput(s, loc());
        entries.push([addr(at.r + i, at.c + j), p.f ? { f: p.f } : { v: p.v ?? null, ...(p.fmt ? { s: { fmt: p.fmt } } : {}) }]);
      }));
    }
    write(entries, t`Paste`);
    const last = entries[entries.length - 1];
    if (last) { const x = parseRange(last[0]); if (x) selectRect({ r1: at.r, c1: at.c, r2: x.r1, c2: x.c1 }); }
  };

  // ------------------------------------------------------------------ fill handle: drag the corner to repeat or continue a series
  const fill = (from: Rect, to: Rect): void => {
    const entries: [string, SheetCell | null][] = [];
    const down = to.r2 > from.r2 || to.r1 < from.r1;
    if (down) {
      for (let c = from.c1; c <= from.c2; c++) {
        const src: (SheetCell | undefined)[] = [];
        for (let r = from.r1; r <= from.r2; r++) src.push(cells[addr(r, c)]);
        const nums = src.map((x) => (x && !x.f && typeof x.v === "number" ? x.v : null));
        const series = src.length >= 2 && nums.every((n) => n !== null);
        const step = series ? (nums[nums.length - 1]! - nums[0]!) / (nums.length - 1) : 0;
        for (let r = to.r1; r <= to.r2; r++) {
          if (r >= from.r1 && r <= from.r2) continue;
          const k = ((r - from.r1) % src.length + src.length) % src.length, s = src[k];
          if (series) entries.push([addr(r, c), { v: nums[0]! + step * (r - from.r1), ...(s?.s ? { s: s.s } : {}) }]);
          else entries.push([addr(r, c), s ? { ...s, ...(s.f ? { f: shiftFormula(s.f, r - (from.r1 + k), 0) } : {}) } : null]);
        }
      }
    } else {
      for (let r = from.r1; r <= from.r2; r++) {
        const src: (SheetCell | undefined)[] = [];
        for (let c = from.c1; c <= from.c2; c++) src.push(cells[addr(r, c)]);
        const nums = src.map((x) => (x && !x.f && typeof x.v === "number" ? x.v : null));
        const series = src.length >= 2 && nums.every((n) => n !== null);
        const step = series ? (nums[nums.length - 1]! - nums[0]!) / (nums.length - 1) : 0;
        for (let c = to.c1; c <= to.c2; c++) {
          if (c >= from.c1 && c <= from.c2) continue;
          const k = ((c - from.c1) % src.length + src.length) % src.length, s = src[k];
          if (series) entries.push([addr(r, c), { v: nums[0]! + step * (c - from.c1), ...(s?.s ? { s: s.s } : {}) }]);
          else entries.push([addr(r, c), s ? { ...s, ...(s.f ? { f: shiftFormula(s.f, 0, c - (from.c1 + k)) } : {}) } : null]);
        }
      }
    }
    write(entries, t`Fill`);
    selectRect(to);
  };
  const onFillDown = (e: PointerEvent): void => {
    if (ro() || e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const from = sel.peek();
    pointerDrag(e, {
      scroll: scroller(), threshold: 2,
      onMove: (p) => {
        const at = cellAtPoint(p.clientX, p.clientY);
        if (!at) return;
        const dr = at.r > from.r2 ? at.r - from.r2 : at.r < from.r1 ? at.r - from.r1 : 0;
        const dc = at.c > from.c2 ? at.c - from.c2 : at.c < from.c1 ? at.c - from.c1 : 0;
        if (!dr && !dc) { fillTo.set(null); return; }
        fillTo.set(Math.abs(dr) >= Math.abs(dc)
          ? { r1: Math.min(from.r1, at.r), c1: from.c1, r2: Math.max(from.r2, at.r), c2: from.c2 }
          : { r1: from.r1, c1: Math.min(from.c1, at.c), r2: from.r2, c2: Math.max(from.c2, at.c) });
      },
      onEnd: (_p, cancelled) => { const to = fillTo.peek(); fillTo.set(null); if (!cancelled && to) fill(from, to); },
    });
  };

  // ------------------------------------------------------------------ rows and columns in, out
  const shiftSheet = (axis: "row" | "col", at: number, count: number, label: string): void => {
    if (ro()) return;
    const next: SheetCells = {};
    for (const [a, c] of Object.entries(cells)) {
      const x = parseRange(a)!;
      let r = x.r1, col = x.c1;
      const k = axis === "row" ? r : col;
      if (count < 0 && k >= at && k < at - count) continue;
      if (k >= at) { if (axis === "row") r += count; else col += count; }
      next[addr(r, col)] = c.f ? { ...c, f: moveRefs(c.f, axis, at, count) } : c;
    }
    const entries: [string, SheetCell | null][] = [];
    for (const a of Object.keys(cells)) if (!next[a]) entries.push([a, null]);
    for (const [a, c] of Object.entries(next)) if (JSON.stringify(cells[a]) !== JSON.stringify(c)) entries.push([a, c]);
    write(entries, label);
  };
  const menuItems = (): MenuItem[] => {
    const x = sel.peek();
    return [
      { label: L().insertRowAbove ?? t`Insert row above`, onSelect: () => shiftSheet("row", x.r1, 1, t`Insert row`), disabled: ro() },
      { label: L().insertRowBelow ?? t`Insert row below`, onSelect: () => shiftSheet("row", x.r2 + 1, 1, t`Insert row`), disabled: ro() },
      { label: L().deleteRow ?? t`Delete row`, onSelect: () => shiftSheet("row", x.r1, -(x.r2 - x.r1 + 1), t`Delete row`), disabled: ro(), danger: true },
      "-",
      { label: L().insertColLeft ?? t`Insert column left`, onSelect: () => shiftSheet("col", x.c1, 1, t`Insert column`), disabled: ro() },
      { label: L().insertColRight ?? t`Insert column right`, onSelect: () => shiftSheet("col", x.c2 + 1, 1, t`Insert column`), disabled: ro() },
      { label: L().deleteCol ?? t`Delete column`, onSelect: () => shiftSheet("col", x.c1, -(x.c2 - x.c1 + 1), t`Delete column`), disabled: ro(), danger: true },
      "-",
      { label: L().alignStart ?? t`Align to start`, onSelect: () => setAlign("start"), disabled: ro() },
      { label: L().alignCenter ?? t`Align to center`, onSelect: () => setAlign("center"), disabled: ro() },
      { label: L().alignEnd ?? t`Align to end`, onSelect: () => setAlign("end"), disabled: ro() },
      "-",
      { label: L().clear ?? t`Clear`, shortcut: "Delete", onSelect: clear, disabled: ro() },
    ];
  };

  // ------------------------------------------------------------------ keyboard on the grid
  const rtl = (): boolean => isRtl(root);
  const onGridKey = (e: KeyboardEvent): void => {
    const s = scroller();
    if (!s || e.target !== s) return;
    if (editing.peek()) return;
    if (undoKeys(e, history)) { e.stopPropagation(); return; }
    const k = e.key, mod = isMod(e);
    const cur = cursor.peek(), n = nRows.peek(), m = nCols.peek();
    const page = Math.max(1, Math.floor((s.clientHeight - headH()) / rowH) - 1);
    if (k === "ArrowLeft" || k === "ArrowRight" || ((k === "Home" || k === "End") && !mod)) {
      e.preventDefault(); e.stopPropagation();
      const c = mod && (k === "ArrowLeft" || k === "ArrowRight") ? ((k === "ArrowRight") !== rtl() ? m - 1 : 0) : moveCursor({ key: k, index: cur.c, count: m, columns: m, rtl: rtl() });
      if (c != null) moveTo({ r: cur.r, c }, e.shiftKey);
      return;
    }
    const r = mod && (k === "ArrowUp" || k === "ArrowDown") ? (k === "ArrowDown" ? n - 1 : 0) : moveCursor({ key: k, index: cur.r, count: n, page, ctrl: mod });
    if (r != null) { e.preventDefault(); e.stopPropagation(); moveTo({ r, c: k === "Home" || k === "End" ? (k === "End" ? m - 1 : 0) : cur.c }, e.shiftKey); return; }
    e.stopPropagation();
    if (k === "Tab") { e.preventDefault(); moveTo({ r: cur.r, c: cur.c + (e.shiftKey ? -1 : 1) }); }
    else if (k === "Enter" || k === "F2") { e.preventDefault(); startEdit("edit"); }
    else if ((k === "Delete" || k === "Backspace") && !ro()) { e.preventDefault(); clear(); }
    else if (k === "Escape") { if (sel.peek().r1 !== sel.peek().r2 || sel.peek().c1 !== sel.peek().c2) { e.preventDefault(); anchor.set(cursor.peek()); } }
    else if (mod && k.toLowerCase() === "a") { e.preventDefault(); selectRect({ r1: 0, c1: 0, r2: n - 1, c2: m - 1 }); }
    else if (mod && k.toLowerCase() === "b") { e.preventDefault(); toggleStyle("b"); }
    else if (mod && k.toLowerCase() === "i") { e.preventDefault(); toggleStyle("i"); }
    else if (mod && k.toLowerCase() === "u") { e.preventDefault(); toggleStyle("u"); }
    else if (k.length === 1 && !mod && !e.altKey && !ro()) { e.preventDefault(); startEdit("type", k); }
  };
  const onGridPointer = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    const target = e.target as Element;
    // headers: a letter selects its column (Shift extends), the corner selects all; no column dragging in a sheet
    const th = target.closest<HTMLElement>(".m-dg-th[data-key]");
    if (th && !target.closest(".m-dg-resize")) {
      e.preventDefault(); e.stopPropagation();
      if (editing.peek()) commitEdit(null);
      const key = th.dataset["key"] ?? "";
      if (key === "#") selectRect({ r1: 0, c1: 0, r2: nRows.peek() - 1, c2: nCols.peek() - 1 });
      else { const c = parseRange(`${key}1`)?.c1; if (c != null) selectCols(c, e.shiftKey); }
      grid?.focus();
      return;
    }
    if (target.closest(".m-ss-fill, .m-ss-editor, .m-dg-head, input, button")) return;
    const at = cellAtPoint(e.clientX, e.clientY);
    if (!at) return;
    const rowHead = !!target.closest(".m-ss-rowhead");
    const ed = editing.peek();
    if (ed && pointable()) { e.preventDefault(); e.stopPropagation(); insertRef(addr(at.r, at.c)); return; }
    if (ed) commitEdit(null);
    e.preventDefault();
    grid?.focus();
    if (rowHead) {
      const a = e.shiftKey ? anchor.peek().r : at.r;
      batch(() => { anchor.set({ r: a, c: 0 }); cursor.set({ r: at.r, c: nCols.peek() - 1 }); });
      grid?.go(at.r, 1);
      announce();
      return;
    }
    moveTo(at, e.shiftKey);
    pointerDrag(e, {
      scroll: scroller(), threshold: 3,
      onMove: (p) => { const q = cellAtPoint(p.clientX, p.clientY); if (q && (q.r !== cursor.peek().r || q.c !== cursor.peek().c)) { cursor.set(q); grid?.go(q.r, q.c + 1); } },
      onEnd: () => announce(),
    });
  };

  // ------------------------------------------------------------------ overlay: frame, fill handle, editor, references, peers
  const frameEl = h("div", { class: "m-ss-frame", "aria-hidden": "true" }, h("span", { class: "m-ss-fill", onPointerDown: onFillDown, hidden: () => ro() })) as HTMLElement;
  const cursorEl = h("div", { class: "m-ss-cursor", "aria-hidden": "true" }) as HTMLElement;
  const fillEl = h("div", { class: "m-ss-filling", "aria-hidden": "true", hidden: () => !fillTo() }) as HTMLElement;
  const editorEl = h("div", { class: "m-ss-editor", hidden: () => !editing() || editing()!.from !== "cell" },
    h(TextInput, {
      value: draft, size: "sm", class: "m-ss-editor-input", autocomplete: "off", spellcheck: "false",
      get "aria-label"() { const e = editing(); return e ? `${L().editing ?? t`Editing`} ${addr(e.r, e.c)}` : t`Cell`; },
      ref: (el: HTMLInputElement) => { editorInput = el; }, onKeyDown: editKey,
      onBlur: () => { queueMicrotask(() => { const a = globalThis.document?.activeElement; if (editing.peek()?.from === "cell" && a !== editorInput && !root.contains(a ?? null)) commitEdit(null); }); },
    })) as HTMLElement;
  const refsEl = h("div", { class: "m-ss-refs", "aria-hidden": "true" }) as HTMLElement;
  const peersEl = h("div", { class: "m-ss-peers", "aria-hidden": "true" }) as HTMLElement;
  const overlay = h("div", { class: "m-ss-overlay" }, refsEl, peersEl, frameEl, cursorEl, fillEl, editorEl) as HTMLElement;
  let lastFrame: { x: number; y: number } | null = null;
  const drawOverlay = (): void => {
    version(); nCols();
    const x = sel(), c = cursor(), e = editing(), f = fillTo();
    const b = box(x);
    place(frameEl, b);
    frameEl.classList.toggle("is-multi", x.r1 !== x.r2 || x.c1 !== x.c2);
    place(cursorEl, box({ r1: c.r, c1: c.c, r2: c.r, c2: c.c }));
    if (f) place(fillEl, box(f));
    if (e) { const eb = box({ r1: e.r, c1: e.c, r2: e.r, c2: e.c }); place(editorEl, { ...eb, w: Math.max(eb.w, 180) }); }
    // the frame glides from where it was (model coordinates: an animation in flight does not skew the next one)
    if (ready && lastFrame && (Math.abs(b.x - lastFrame.x) > 0.5 || Math.abs(b.y - lastFrame.y) > 0.5)) {
      const dx = (lastFrame.x - b.x) * (rtl() ? -1 : 1);
      fx(frameEl, "frame", [{ transform: `translate(${dx}px, ${lastFrame.y - b.y}px)` }, { transform: "none" }]);
    }
    lastFrame = { x: b.x, y: b.y };
  };
  const drawRefs = (): void => {
    nCols();
    refsEl.replaceChildren(...refRects().map(({ rect: rc, tone }) => {
      const el = h("div", { class: "m-ss-ref", style: { "--m-ss-tone": `var(--m-${tone})` } }) as HTMLElement;
      place(el, box(rc));
      return el;
    }));
  };
  const drawPeers = (): void => {
    if (!collab) return;
    nCols();
    peersEl.replaceChildren(...collab.peers().flatMap((p) => {
      const x = p.selection?.[0] ? parseRange(p.selection[0]) : null;
      if (!x) return [];
      const tone = p.color || peerColor(p.actor);
      const css = tone.startsWith("#") || tone.startsWith("rgb") || tone.startsWith("oklch") ? tone : `var(--m-${tone})`;
      const el = h("div", { class: "m-ss-peer", style: { "--m-ss-tone": css } }, h("span", { class: "m-ss-peer-name" }, p.name || p.actor)) as HTMLElement;
      place(el, box(x));
      return [el];
    }));
  };
  const flashRemote = (addrs: string[]): void => {
    queueMicrotask(() => { for (const a of addrs.slice(0, 50)) { const el = root.querySelector(`.m-ss-v[data-a="${a}"]`); if (el) fx(el, "tick", [{ transform: "scale(1.08)", filter: "brightness(1.25)" }, { transform: "none", filter: "none" }]); } });
  };
  const tick = (changed: Set<string>): void => {
    if (!ready || off()) return;
    let i = 0;
    for (const a of changed) {
      if (i > 60) break;
      const el = root.querySelector(`.m-ss-v[data-a="${a}"]`);
      if (el) fx(el, "tick", [{ opacity: 0.35, transform: "translateY(35%)" }, { opacity: 1, transform: "none" }], Math.min(i++, 12) * 18);
    }
  };

  // ------------------------------------------------------------------ formula bar, toolbar, status bar
  const barText = computed(() => { version(); const e = editing(); if (e) return draft(); const p = cursor(); return textOf(addr(p.r, p.c)); });
  const formulaBar = h("div", { class: "m-ss-fx", hidden: () => val(props.formulaBar) === false },
    h(TextInput, {
      size: "sm", class: "m-ss-name", get value() { return rangeText(sel()); }, autocomplete: "off", spellcheck: "false",
      get "aria-label"() { return L().nameBox ?? t`Name box`; },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const x = parseRange((e.target as HTMLInputElement).value.trim());
        if (x) { selectRect(x); grid?.focus(); }
      },
    }),
    h("span", { class: "m-ss-fx-sign", "aria-hidden": "true" }, "ƒx"),
    h(TextInput, {
      size: "sm", class: "m-ss-formula", get value() { return barText(); }, autocomplete: "off", spellcheck: "false", get readonly() { return ro(); },
      get "aria-label"() { return L().formula ?? t`Formula`; },
      ref: (el: HTMLInputElement) => { barInput = el; },
      onFocus: () => { if (!editing.peek() && !ro()) startEdit("edit", undefined, "bar"); },
      onInput: (e: Event) => { if (!editing.peek()) startEdit("edit", undefined, "bar"); draft.set((e.target as HTMLInputElement).value); },
      onKeyDown: editKey,
      onBlur: () => { queueMicrotask(() => { if (editing.peek()?.from === "bar" && globalThis.document?.activeElement !== barInput) commitEdit(null); }); },
    }));
  const hasTool = (x: string): boolean => props.toolbar !== false && (!Array.isArray(props.toolbar) || props.toolbar.includes(x as never));
  const pressed = (k: "b" | "i" | "u"): (() => boolean) => () => all((s) => !!s[k]);
  const toolbar = props.toolbar === false ? null : h("div", { class: "m-ss-bar", role: "toolbar", "aria-label": () => L().tools ?? t`Sheet tools`, hidden: () => ro() },
    hasTool("history") ? h(UndoRedo, { history, size: "sm" }) : null,
    hasTool("style") ? h("div", { class: "m-ss-group" },
      h(IconButton, { size: "sm", variant: "ghost", icon: boldIcon, label: () => L().bold ?? t`Bold`, pressed: pressed("b"), onClick: () => toggleStyle("b") }),
      h(IconButton, { size: "sm", variant: "ghost", icon: italicIcon, label: () => L().italic ?? t`Italic`, pressed: pressed("i"), onClick: () => toggleStyle("i") }),
      h(IconButton, { size: "sm", variant: "ghost", icon: strikethrough, label: () => L().strike ?? t`Strikethrough`, pressed: pressed("u"), onClick: () => toggleStyle("u") })) : null,
    hasTool("format") ? h("div", { class: "m-ss-group" },
      h(Menu, { size: "sm", variant: "ghost", icon: hash, label: () => formatName(curFormat()), class: "m-ss-format", items: () => FORMATS.map((f) => ({ label: formatName(f), checked: () => curFormat() === f, radio: true, onSelect: () => setFormat(f) })) }),
      h(IconButton, { size: "sm", variant: "ghost", icon: h("span", { class: "m-ss-dec" }, ".0←"), label: () => L().decimalsLess ?? t`Fewer decimals`, onClick: () => stepDecimals(-1) }),
      h(IconButton, { size: "sm", variant: "ghost", icon: h("span", { class: "m-ss-dec" }, ".00→"), label: () => L().decimalsMore ?? t`More decimals`, onClick: () => stepDecimals(1) })) : null,
    () => (collab ? h("div", { class: "m-ss-people" }, ...collab.peers().slice(0, 5).map((p) => {
      const tone = p.color || peerColor(p.actor);
      return h("span", { class: "m-ss-person", title: p.name || p.actor, style: { "--m-ss-tone": tone.startsWith("#") ? tone : `var(--m-${tone})` } }, (p.name || p.actor).slice(0, 1).toUpperCase());
    })) : null));
  const stats = computed(() => {
    version();
    const x = sel();
    if (x.r1 === x.r2 && x.c1 === x.c2) return null;
    let sum = 0, count = 0, nums = 0;
    for (const p of cellsOf(x)) { const v = engine.value(addr(p.r, p.c)); if (v === null) continue; count++; if (typeof v === "number") { sum += v; nums++; } }
    return { sum, count, avg: nums ? sum / nums : null };
  });
  const num = (n: number): string => display(n, { fmt: "number", dec: Number.isInteger(n) ? 0 : 2 }, dopts());
  const status = h("div", { class: "m-ss-status", hidden: () => val(props.statusBar) === false || !stats() },
    () => { const s = stats(); return s ? [
      h("span", {}, `${L().sum ?? t`Sum`}: `, h("b", {}, num(s.sum))),
      s.avg != null ? h("span", {}, `${L().average ?? t`Average`}: `, h("b", {}, num(s.avg))) : null,
      h("span", {}, `${L().count ?? t`Count`}: `, h("b", {}, String(s.count))),
    ] : null; });

  // ------------------------------------------------------------------ the grid
  resize();
  const gridEl = h(DataGrid<SheetRow>, {
    get rows() { return rowObjs(); }, get columns() { return columns(); }, rowKey: "id", height: props.height ?? 420, rowHeight: rowH,
    toolbar: false, columnMenu: false, footer: false, animate: false, empty: false, label: () => L().sheet ?? t`Spreadsheet`,
    get pinnedRows() { return frozen(); },
    api: (a: DataGridApi<SheetRow>) => { grid = a; },
  }) as HTMLElement;
  const area = props.contextMenu === false ? gridEl : h(ContextMenu, { items: () => menuItems(), label: () => L().sheet ?? t`Spreadsheet`, class: "m-ss-area" }, gridEl);
  const root = h("div", {
    class: () => cx("m-ss", ro() && "is-readonly", editing() && "is-editing", collab && "is-shared", val(props.class)),
    onCopy: (e: ClipboardEvent) => doCopy(e, false), onCut: (e: ClipboardEvent) => doCopy(e, true), onPaste: doPaste,
    onDblClick: (e: MouseEvent) => { if ((e.target as Element).closest(".m-ss-cell")) { e.stopPropagation(); startEdit("edit"); } },
  },
    toolbar, formulaBar, area, status,
    h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, () => live())) as HTMLElement;

  // the sheet's keys and pointer come first (capture): DataGrid's own record-table handling stays out of the way
  onCleanup(on(root, "keydown", onGridKey as (e: Event) => void, true));
  onCleanup(on(root, "pointerdown", onGridPointer as (e: Event) => void, true));
  // the overlay lives inside the grid's scroller, under its sticky headers
  let offScroll = (): void => {};
  onCleanup(() => offScroll());
  queueMicrotask(() => {
    const s = scroller();
    if (!s) return;
    s.appendChild(overlay);
    offScroll = on(s, "scroll", () => { if (frozen()) drawOverlay(); });
  });
  effect(() => drawOverlay());
  effect(() => drawRefs());
  if (collab) effect(() => drawPeers());
  // column widths change (resize grip): the overlay follows
  effect(() => { const s = grid?.table.colState?.(); void s; untrack(drawOverlay); });
  ready = true;

  props.api?.({
    cells: () => ({ ...cells }),
    value: (a) => engine.value(a.toUpperCase()),
    text: (a) => shown(a.toUpperCase()),
    set: (entries, label) => write(Object.entries(entries).map(([a, v]): [string, SheetCell | null] => {
      const A = a.toUpperCase();
      if (v === null) return [A, null];
      if (typeof v === "object") return [A, v];
      if (typeof v === "string") { const p = parseInput(v, loc()); return [A, p.f ? { f: p.f, s: cells[A]?.s } : { v: p.v ?? null, s: p.fmt && !cells[A]?.s?.fmt ? { ...(cells[A]?.s ?? {}), fmt: p.fmt } : cells[A]?.s }]; }
      return [A, { v, s: cells[A]?.s }];
    }), label ?? t`Edit`),
    select: (range) => { const x = parseRange(range); if (x) selectRect(x); },
    selection: () => rangeText(sel.peek()),
    copyText,
    focus: () => grid?.focus(),
    undo: () => void history.undo(),
    redo: () => void history.redo(),
    history,
  });
  return root;
}
