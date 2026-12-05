// ImportWizard (march/workspace): bring rows from a CSV, TSV or Excel file (or pasted from a spreadsheet) into
// records of a schema, in four steps: Upload (file or paste; separator and header row found), Match columns (each
// file column to a field, matched by name before the person sees it; required fields checked), Review (every row read
// into its field's type and validated; the bad cells are fixed in place in a BulkEditTable, the editor of many records
// March already has), Import (`onImport(rows)` with progress, then what was imported and what was skipped). Parsing is
// the bulk editor's (parseTable, coerceCell); the Excel reader is a separate module loaded only for .xlsx files.
import "./import-wizard.css";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, dir } from "../../../core/i18n.ts";
import { val, cx, clamp, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { fold, distance } from "../../../core/text.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { formatCount } from "../../../ui/format.ts";
import type { Schema, Field, Values } from "../../../schema/index.ts";
import { parseTable, coerceCell, type Decimal, type DateOrder } from "../../entry/bulk-edit-table/coerce.ts";
import type { BulkEditApi, BulkEditTableProps } from "../../entry/bulk-edit-table/index.ts";
import { lazy } from "../../../dom/lazy.ts";
import { Steps } from "../../navigation/steps/index.ts";
import { FileUpload } from "../../forms/file-upload/index.ts";
import { Textarea } from "../../forms/textarea/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Select } from "../../forms/select/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Alert } from "../../feedback/alert/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { live } from "../../../forms/util.ts";
import tr from "./tr.ts";

// the review step's editor (BulkEditTable on DataGrid) is the heavy part: it loads when the review step opens (or
// ahead, while the columns are being mapped), so a page with the wizard on its upload step stays light
const BulkEditTable = lazy<BulkEditTableProps<Values>>(() => import("../../entry/bulk-edit-table/index.ts"), { pick: "BulkEditTable", placeholder: "table" });

messages("tr", tr);

/** The four steps. */
export type ImportStep = "upload" | "map" | "review" | "import";
const STEPS: readonly ImportStep[] = ["upload", "map", "review", "import"];

/** What `onImport` gets besides the rows. */
export interface ImportContext {
  /** Report progress, 0…1 (or done / total). */
  onProgress: (done: number, total?: number) => void;
  /** Rows left out because they still had errors. */
  skipped: number;
  /** The file's name ("" for pasted text). */
  source: string;
}

/** Own texts. */
export interface ImportWizardLabels {
  steps?: Partial<Record<ImportStep, string>> | undefined;
  drop?: string | undefined; paste?: string | undefined; pastePlaceholder?: string | undefined; header?: string | undefined;
  skip?: string | undefined; column?: string | undefined; field?: string | undefined;
  missing?: ((fields: string) => string) | undefined;
  errors?: ((rows: number) => string) | undefined;
  skipErrors?: string | undefined;
  importButton?: ((rows: number) => string) | undefined;
  done?: ((imported: number, skipped: number) => string) | undefined;
  again?: string | undefined;
  back?: string | undefined; next?: string | undefined;
  encoding?: string | undefined;
  failed?: string | undefined;
}

export interface ImportWizardProps<V extends Values = Values> {
  /** The records' schema: the fields to match, their types (each cell is read as its type) and validation. @tr Kayıtların şeması: eşlenecek alanlar, türleri (her hücre kendi türüne göre okunur) ve doğrulama. */
  schema: Schema<V>;
  /** Called with the valid rows; return a promise to show progress (`ctx.onProgress`), throw to show the error. @tr Geçerli satırlarla çağrılır; ilerleme göstermek için söz (promise) döndürün (`ctx.onProgress`), hatayı göstermek için fırlatın. */
  onImport: (rows: V[], ctx: ImportContext) => unknown;
  /** Rows to start with, as if pasted: delimited text or rows of cells (your own file picker, a drop elsewhere, a sample). @tr Yapıştırılmış gibi başlanacak satırlar: ayraçlı metin ya da hücre satırları (kendi dosya seçicin, başka yere bırakma, bir örnek). */
  data?: MaybeFn<string | readonly (readonly string[])[] | null | undefined>;
  /** File types offered (default ".csv,.tsv,.txt,.xlsx"; without `excel` no .xlsx). @tr Önerilen dosya türleri (varsayılan ".csv,.tsv,.txt,.xlsx"; `excel` kapalıysa .xlsx yok). */
  accept?: string | undefined;
  /** Read Excel .xlsx files (default true; the reader loads only when one is chosen). @tr Excel .xlsx dosyalarını okur (varsayılan true; okuyucu yalnız biri seçilince yüklenir). */
  excel?: boolean | undefined;
  /** The paste box under the file chooser (default true). @tr Dosya seçicinin altındaki yapıştırma kutusu (varsayılan true). */
  paste?: boolean | undefined;
  /** The first row holds column names: true, false, or "auto" (default: guessed from the file). @tr İlk satır sütun adlarıdır: true, false ya da "auto" (varsayılan: dosyadan tahmin edilir). */
  header?: boolean | "auto" | undefined;
  /** Most data rows read (default 5000). @tr Okunacak en çok veri satırı (varsayılan 5000). */
  maxRows?: number | undefined;
  /** Own column matcher: a score 0…1 of a file header for a field (default: folded name / label, then near spellings). @tr Kendi sütun eşleyicin: bir dosya başlığının bir alan için 0…1 puanı (varsayılan: sadeleştirilmiş ad / etiket, sonra yakın yazımlar). */
  match?: ((header: string, field: Field) => number) | undefined;
  /** Rows that still have errors are skipped at import (default true); false: import waits until they are fixed. @tr Hâlâ hatalı satırlar içe aktarmada atlanır (varsayılan true); false: düzeltilene dek içe aktarma bekler. */
  skipInvalid?: boolean | undefined;
  /** Decimal mark of numbers like "1.234" (default: the locale's). @tr "1.234" gibi sayıların ondalık işareti (varsayılan: dilinki). */
  decimal?: Decimal | undefined;
  /** Day / month order of dates like 03/04/2026 (default: the locale's). @tr 03/04/2026 gibi tarihlerde gün / ay sırası (varsayılan: dilinki). */
  dateOrder?: DateOrder | undefined;
  /** The current step; with `setStep` (`bind:step`) it is controlled. @tr Geçerli adım; `setStep` ile (`bind:step`) denetimli olur. */
  step?: MaybeFn<ImportStep | undefined>;
  /** Writes the step back (`bind:step`). @tr Adımı geri yazar (`bind:step`). */
  setStep?: ((s: ImportStep) => void) | undefined;
  /** Called after a finished import with the imported and skipped counts. @tr Biten bir içe aktarmadan sonra aktarılan ve atlanan sayılarla çağrılır. */
  onDone?: Handler<[imported: number, skipped: number]> | undefined;
  /** Height of the review table in px (default 320). @tr İnceleme tablosunun yüksekliği, px (varsayılan 320). */
  height?: number | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ImportWizardLabels | undefined;
  /** How a step comes in: "slide" (default), "fade", "none" / false, or `(el, direction) => playback`. @tr Adımın gelişi: "slide" (varsayılan), "fade", "none" / false ya da `(el, direction) => playback`. */
  motion?: MaybeFn<"slide" | "fade" | "none" | false | ((el: HTMLElement, direction: 1 | -1) => Played | void) | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

// ── pure helpers ──────────────────────────────────────────────────────────────────────────────────────────────────

/** The separator of delimited text: tab, ";" or "," (the one every line has the same count of), else ",". */
export function detectSeparator(text: string): "\t" | ";" | "," {
  if (text.includes("\t")) return "\t";
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim()).slice(0, 20);
  for (const c of [";", ","] as const) { const n = lines.map((l) => l.split(c).length - 1); if (n[0] && n.every((x) => x === n[0])) return c; }
  return ",";
}

/** Default header score: 1 for the field's name or label (folded), less for near spellings or one inside the other. */
export function matchScore(header: string, f: Field): number {
  const hd = fold(header).replace(/[\s_\-.]+/g, "");
  if (!hd) return 0;
  let best = 0;
  for (const k of [f.name, f.label]) {
    const n = fold(k).replace(/[\s_\-.]+/g, "");
    if (!n) continue;
    if (n === hd) return 1;
    const d = distance(hd, n, 3);
    if (d <= Math.max(1, Math.floor(n.length / 4))) best = Math.max(best, 0.8 - d * 0.1);
    else if (n.length > 2 && (hd.includes(n) || n.includes(hd))) best = Math.max(best, 0.5);
  }
  return best;
}

/** File columns → field names (null: skip), each field used once, best scores first. */
export function autoMap(headers: readonly string[], fields: readonly Field[], score: (h: string, f: Field) => number = matchScore): (string | null)[] {
  const pairs: { c: number; f: string; s: number }[] = [];
  headers.forEach((hd, c) => { for (const f of fields) { const s = score(hd, f); if (s > 0.3) pairs.push({ c, f: f.name, s }); } });
  pairs.sort((a, b) => b.s - a.s || a.c - b.c);
  const out: (string | null)[] = headers.map(() => null), used = new Set<string>();
  for (const p of pairs) if (out[p.c] == null && !used.has(p.f)) { out[p.c] = p.f; used.add(p.f); }
  return out;
}

/** Whether the first row looks like column names: it matches fields, or it has no numbers while the next row does. */
export function guessHeader(rows: readonly (readonly string[])[], fields: readonly Field[]): boolean {
  const [a, b] = rows;
  if (!a) return false;
  if (a.some((x) => fields.some((f) => matchScore(x, f) >= 0.8))) return true;
  const num = (x: string): boolean => /^-?[\d.,\s]+%?$/.test(x.trim()) && /\d/.test(x);
  return !!b && !a.some(num) && b.some(num) && a.every((x) => x.trim() !== "");
}

/** Rows of cell texts + a column map → records with typed values (cells read by each field's type). */
export function rowsToRecords<V extends Values = Values>(rows: readonly (readonly string[])[], map: readonly (string | null)[], schema: Schema<V>, o: { decimal?: Decimal | undefined; dateOrder?: DateOrder | undefined } = {}): V[] {
  return rows.map((r) => {
    const v = { ...schema.defaults() } as Values;
    map.forEach((name, c) => { const f = name ? schema.field(name) : undefined; if (f) v[f.name] = coerceCell(f, r[c] ?? "", o); });
    return v as V;
  });
}

// ── the component ─────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A four-step import: upload, match columns, review and fix, import. `<ImportWizard schema={Contact}
 * onImport={(rows, { onProgress }) => api.createMany(rows, onProgress)} />`
 */
export function ImportWizard<V extends Values = Values>(props: ImportWizardProps<V>): Element {
  const sch = props.schema as unknown as Schema<Values>;
  const L = (): ImportWizardLabels => props.labels ?? {};
  const own = signal<ImportStep>("upload");
  const step = (): ImportStep => (props.setStep ? val(props.step) ?? "upload" : own());
  if (!props.setStep && props.step !== undefined) effect(() => { const v = val(props.step); if (v) untrack(() => own.set(v)); });
  const go = (s: ImportStep): void => { if (props.setStep) props.setStep(s); else own.set(s); };
  const at = (): number => STEPS.indexOf(step());

  // what was read
  const table = signal<string[][]>([]);
  const source = signal("");
  const sep = signal<"\t" | ";" | "," | "xlsx">(",");
  const garbled = signal(false);
  const readError = signal<string | null>(null);
  const headerOn = signal(false);
  const map = signal<(string | null)[]>([]);
  const records = signal<Values[]>([]);
  let api: BulkEditApi<Values> | null = null;
  const errorRows = signal(0);
  const skipBad = signal(props.skipInvalid !== false);
  const progress = signal<number | null>(null);
  const result = signal<{ imported: number; skipped: number } | null>(null);
  const failure = signal<string | null>(null);

  const read = { decimal: props.decimal, dateOrder: props.dateOrder };
  const headers = computed((): string[] => {
    const first = table()[0] ?? [];
    return first.map((x, i) => (headerOn() ? x.trim() || t`Column ${i + 1}` : t`Column ${i + 1}`));
  });
  const body = computed((): string[][] => { const all = table(); return (headerOn() ? all.slice(1) : all).slice(0, props.maxRows ?? 5000); });

  const load = (rows: string[][], name: string, kind: "\t" | ";" | "," | "xlsx", text = ""): void => {
    const clean = rows.filter((r) => r.some((c) => c.trim() !== ""));
    const head = props.header === "auto" || props.header == null ? guessHeader(clean, sch.fields) : props.header;
    batch(() => {
      table.set(clean); source.set(name); sep.set(kind); garbled.set(text.includes("�")); readError.set(null);
      headerOn.set(head);
      map.set(head ? autoMap(clean[0] ?? [], sch.fields, props.match) : (clean[0] ?? []).map(() => null));
      result.set(null); failure.set(null);
    });
  };
  const fromText = (text: string, name: string): void => {
    const s = detectSeparator(text);
    load(parseTable(text, s === "\t" ? "tsv" : "csv"), name, s, text);
  };
  const fromFile = async (file: File | null): Promise<void> => {
    if (!file) return;
    try {
      if (props.excel !== false && /\.xlsx$/i.test(file.name)) {
        const { readXlsx } = await import("./xlsx.ts");
        load(await readXlsx(await file.arrayBuffer()), file.name, "xlsx");
      } else fromText(await file.text(), file.name);
    } catch { readError.set(L().failed ?? t`This file could not be read. Save it as CSV (UTF-8) or .xlsx and try again.`); }
  };
  // rows given by the app: read as if pasted, each time they change
  effect(() => {
    const d = val(props.data);
    if (d == null) return;
    untrack(() => (typeof d === "string" ? fromText(d, "") : load(d.map((r) => [...r]), "", ",")));
  });
  // header toggle: map again by name when the first row becomes the names
  const setHeader = (on: boolean): void => batch(() => { headerOn.set(on); map.set(on ? autoMap(untrack(table)[0] ?? [], sch.fields, props.match) : (untrack(table)[0] ?? []).map(() => null)); });
  const assign = (col: number, name: string | null): void => {
    // a field goes to one column: the column that had it is skipped now
    map.set(untrack(map).map((x, i) => (i === col ? name : name && x === name ? null : x)));
  };
  const missing = computed(() => sch.fields.filter((f) => f.required && !map().includes(f.name)));
  const canNext = (): boolean => {
    const s = step();
    if (s === "upload") return body().length > 0;
    if (s === "map") return missing().length === 0 && map().some(Boolean);
    if (s === "review") return props.skipInvalid === false ? errorRows() === 0 : validRows().length > 0;
    return false;
  };
  const validRows = (): Values[] => records().filter((r) => sch.validate(r).ok);
  const toReview = (): void => {
    const recs = rowsToRecords(untrack(body), untrack(map), sch, read);
    batch(() => { records.set(recs); errorRows.set(recs.filter((r) => !sch.validate(r).ok).length); });
  };
  const next = (): void => {
    const s = untrack(step);
    if (!untrack(canNext)) return;
    if (s === "map") toReview();
    go(STEPS[STEPS.indexOf(s) + 1] ?? s);
  };
  const back = (): void => { const i = untrack(at); if (i > 0 && progress.peek() == null) go(STEPS[i - 1] as ImportStep); };

  const run = async (): Promise<void> => {
    const all = untrack(records), ok = all.filter((r) => sch.validate(r).ok), skipped = all.length - ok.length;
    batch(() => { progress.set(0); failure.set(null); });
    try {
      await props.onImport(ok as V[], { skipped, source: untrack(source), onProgress: (d, total) => progress.set(clamp(total ? d / total : d, 0, 1)) });
      batch(() => { progress.set(null); result.set({ imported: ok.length, skipped }); });
      props.onDone?.(ok.length, skipped);
    } catch (e) {
      batch(() => { progress.set(null); failure.set(e instanceof Error ? e.message : String(e)); });
    }
  };
  const reset = (): void => batch(() => { table.set([]); map.set([]); records.set([]); result.set(null); failure.set(null); source.set(""); go("upload"); });

  // ── step bodies ───────────────────────────────────────────────────────────────────────────────
  const sepName = (): string => ({ "\t": t`tab`, ";": t`semicolon`, ",": t`comma`, xlsx: "Excel" })[sep()];
  const uploadStep = (): unknown => h("div", { class: "m-import-upload" },
    h(FileUpload, { class: "m-import-file", accept: props.accept ?? (props.excel === false ? ".csv,.tsv,.txt" : ".csv,.tsv,.txt,.xlsx"), preview: false,
      label: () => L().drop ?? t`Drop a CSV or Excel file here, or choose one`, onChange: (f: unknown) => { void fromFile(f as File | null); } }),
    props.paste === false ? null : h("div", { class: "m-import-paste" },
      h("span", { class: "m-import-label" }, () => L().paste ?? t`Or paste rows from a spreadsheet`),
      h(Textarea, { rows: 4, mono: true, "aria-label": live(() => L().paste ?? t`Or paste rows from a spreadsheet`), placeholder: live(() => L().pastePlaceholder ?? t`Name, e-mail, phone…`),
        onChange: (v: string) => { if (v.trim()) fromText(v, ""); } })),
    () => (readError() ? h(Alert, { tone: "danger", class: "m-import-alert" }, readError()) : null),
    () => (table().length ? h("div", { class: "m-import-found" },
      h("span", { class: "m-import-stat" }, () => t`${formatCount(body().length, "full")} rows · ${formatCount(headers().length, "full")} columns · ${sepName()}`),
      h(Toggle, { value: live(headerOn), onChange: (v: boolean | null) => setHeader(!!v), label: () => L().header ?? t`First row is column names` }),
      () => (garbled() ? h(Alert, { tone: "warn", class: "m-import-alert" }, () => L().encoding ?? t`Some characters could not be read: the file may not be UTF-8. Save it as "CSV UTF-8" and choose it again.`) : null)) : null));

  const mapStep = (): unknown => {
    void BulkEditTable.preload().catch(() => {});
    const opts = (): { value: string; label: string }[] => sch.fields.map((f) => ({ value: f.name, label: f.required ? `${f.label} *` : f.label }));
    return h("div", { class: "m-import-map" },
      h("div", { class: "m-import-map-head", "aria-hidden": "true" }, h("span", null, () => L().column ?? t`File column`), h("span", null, () => L().field ?? t`Field`)),
      h("ul", { class: "m-import-map-list" }, () => headers().map((hd, c) => {
        const sample = body().slice(0, 3).map((r) => r[c] ?? "").filter(Boolean).join(" · ");
        return h("li", { class: () => cx("m-import-map-row", !map()[c] && "is-skipped") },
          h("div", { class: "m-import-map-src" }, h("strong", null, hd), h("span", { class: "m-import-sample" }, sample || "—")),
          h("span", { class: "m-import-arrow", "aria-hidden": "true" }, () => (dir() === "rtl" ? "←" : "→")),
          h(Select, { class: "m-import-select", "aria-label": live(() => t`Field for ${hd}`), options: live(opts), placeholder: L().skip ?? t`Skip this column`,
            value: live(() => map()[c] ?? null), onChange: (v: unknown) => assign(c, (v as string | null) ?? null) }));
      })),
      () => (missing().length ? h(Alert, { tone: "warn", class: "m-import-alert" }, () => (L().missing ?? ((s: string) => t`Required fields without a column: ${s}`))(missing().map((f) => f.label).join(", "))) : null));
  };

  const reviewStep = (): unknown => h("div", { class: "m-import-review" },
    () => (errorRows() ? h(Alert, { tone: "warn", class: "m-import-alert" }, () => (L().errors ?? ((n: number) => t`${formatCount(n, "full")} rows have errors. Fix them in the table, or they are skipped.`))(errorRows()),
      api ? h(Button, { size: "sm", variant: "ghost", onClick: () => api?.nextError() }, t`Next error`) : null) : null),
    h(BulkEditTable, {
      schema: sch, rows: untrack(records), columns: untrack(map).filter((x): x is string => !!x), height: props.height ?? 320,
      tools: { save: false, add: false, duplicate: false, fill: true, undo: true, errors: true, count: true, remove: true },
      decimal: props.decimal, dateOrder: props.dateOrder, label: live(() => L().steps?.review ?? t`Review`),
      api: (a: BulkEditApi<Values>) => { api = a; },
      onChange: (rows: Values[]) => batch(() => { records.set(rows); errorRows.set(rows.filter((r) => !sch.validate(r).ok).length); }),
    }),
    props.skipInvalid === false ? null : h(Toggle, { value: live(skipBad), onChange: (v: boolean | null) => skipBad.set(!!v), label: () => L().skipErrors ?? t`Skip rows that still have errors` }));

  const importStep = (): unknown => h("div", { class: "m-import-run" }, () => {
    const r = result(), p = progress();
    if (r) return h("div", { class: "m-import-done", role: "status" },
      h(Alert, { tone: "success" }, () => (L().done ?? ((a: number, s: number) => (s ? t`${formatCount(a, "full")} rows imported, ${formatCount(s, "full")} skipped.` : t`${formatCount(a, "full")} rows imported.`)))(r.imported, r.skipped)),
      h(Button, { class: "m-import-again", onClick: reset }, () => L().again ?? t`Import another file`));
    const n = validRows().length, skipped = records().length - n;
    return h("div", { class: "m-import-ready" },
      h("p", { class: "m-import-summary" }, () => (skipped ? t`${formatCount(n, "full")} rows are ready; ${formatCount(skipped, "full")} with errors will be skipped.` : t`${formatCount(n, "full")} rows are ready.`)),
      p != null ? h(Progress, { value: () => (progress() ?? 0) * 100, max: 100, ariaLabel: () => t`Importing`, showValue: true }) : null,
      () => (failure() ? h(Alert, { tone: "danger" }, failure()) : null),
      h(Button, { variant: "primary", class: "m-import-go", loading: () => progress() != null, disabled: () => n === 0 || (!skipBad() && skipped > 0), onClick: () => void run() },
        () => (L().importButton ?? ((k: number) => t`Import ${formatCount(k, "full")} rows`))(n)));
  });

  // the step body, animated when it changes
  let stage!: HTMLElement;
  let last = -1;
  effect(() => {
    const i = at();
    untrack(() => {
      const prev = last; last = i;
      if (prev < 0 || prev === i || !stage) return;
      queueMicrotask(() => stage.querySelector<HTMLElement>(".m-import-title")?.focus());
      const m = val(props.motion) ?? "slide", d: 1 | -1 = i > prev ? 1 : -1;
      if (still(m)) return;
      if (typeof m === "function") { queueMicrotask(() => m(stage, d)); return; }
      const x = (dir() === "rtl" ? -d : d) * 24;
      queueMicrotask(() => play(stage, m === "fade" ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${x}px)` }, { opacity: 1, transform: "none" }], { duration: 260, easing: "out", fill: "none" }));
    });
  });
  const title = (s: ImportStep): string => L().steps?.[s] ?? ({ upload: t`Upload`, map: t`Match columns`, review: t`Review`, import: t`Import` })[s];

  return h("section", { class: () => cx("m-import", val(props.class)), "aria-label": () => t`Import` },
    h(Steps, { class: "m-import-steps", steps: STEPS.map((s) => ({ title: () => title(s) })), current: at, onSelect: (i: number) => { if (i < untrack(at) && progress.peek() == null && !result.peek()) go(STEPS[i] as ImportStep); } }),
    h("div", { class: "m-import-stage", ref: (el: HTMLElement) => { stage = el; } }, () => {
      const s = step();
      // each step opens with its title; after Next / Back the focus moves to it, so the reader hears where it is
      return untrack(() => [h("h3", { class: "m-import-title", tabindex: "-1" }, () => title(s)),
        s === "upload" ? uploadStep() : s === "map" ? mapStep() : s === "review" ? reviewStep() : importStep()]);
    }),
    () => (result() ? null : h("div", { class: "m-import-nav" },
      h(Button, { class: "m-import-back", disabled: () => at() === 0 || progress() != null, onClick: back }, () => L().back ?? t`Back`),
      step() === "import" ? null : h(Button, { class: "m-import-next", variant: "primary", disabled: () => !canNext(), onClick: next }, () => L().next ?? t`Next`)))) as HTMLElement;
}
