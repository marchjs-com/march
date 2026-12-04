// Variables and data sets (Image › Variables › Define / Data Sets, File › Import › Variable Data Sets) and File ›
// Automate › Batch. The model is src/image/doc/variables.ts (CSV, apply, export) and actions.ts (play, batch).
import { signal, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { Button } from "../../../actions/button/index.ts";
import { Textarea } from "../../../forms/textarea/index.ts";
import { FileUpload } from "../../../forms/file-upload/index.ts";
import { Progress } from "../../../feedback/progress/index.ts";
import {
  variables, defineVariable, removeVariable, validVariableName, dataSetsFromCsv, importDataSets, applyDataSet, exportDataSets, dataSetsToCsv, walk,
  type ImageDocument, type VariableKind, type Layer,
} from "../../../../image/doc/index.ts";
import { decodeImage, type Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, row, pickRow, textRow, check, section, download, nothing, lens, type Opt } from "./kit.ts";
import { actionSets, findAction, runBatch, EXT, type ExportFormat } from "./adapters.ts";

const opts = <T extends string>(o: [T, string][]): Opt<T>[] => o.map(([value, label]) => ({ value, label }));
const asFiles = (v: unknown): File[] => (Array.isArray(v) ? v : v ? [v] : []).filter((x): x is File => typeof Blob !== "undefined" && x instanceof Blob);

export default function automation(ed: Editor, req: DialogRequest, ctx: DialogContext): Promise<unknown> | undefined {
  if (req.what === "batch") return batchDialog(ed, ctx);
  const doc = ed.doc;
  if (!doc) { nothing(ed, req.what); return undefined; }
  return req.what === "variables" ? variablesDialog(ed, doc) : dataSetsDialog(ed, doc, ctx);
}

// ——— Variables ———

type Kind = VariableKind | "";
function variablesDialog(ed: Editor, doc: ImageDocument): Promise<unknown> | undefined {
  const layers = [...walk(doc.layers)].map(([l]) => l).filter((l) => l.kind === "pixel" || l.kind === "text" || l.kind === "shape" || l.kind === "fill" || l.kind === "group");
  if (!layers.length) { ed.announce(t`No layers to bind`); return undefined; }
  // the edited binding of every layer (applied together on OK)
  const binds = signal<Record<string, { kind: Kind; name: string }>>(Object.fromEntries(layers.map((l) => [l.id, { kind: (l.variable?.kind ?? "") as Kind, name: l.variable?.name ?? "" }])));
  const cur = signal((doc.active && (layers as Layer[]).includes(doc.active) ? doc.active : layers[layers.length - 1]!).id);
  const field = <K extends "kind" | "name">(k: K) => lens(() => binds()[cur()]![k], (v: { kind: Kind; name: string }[K]) => binds.set({ ...untrack(binds), [untrack(cur)]: { ...untrack(binds)[untrack(cur)]!, [k]: v } }));
  const kinds = (l: Layer | null): Opt<Kind>[] => opts<Kind>([["", t`None`], ["visibility", t`Visibility`],
    ...(l?.kind === "text" ? [["text", t`Text Replacement`]] as [Kind, string][] : []), ...(l?.kind === "pixel" ? [["pixels", t`Pixel Replacement`]] as [Kind, string][] : [])]);
  const problem = (): string | null => {
    const used = new Map<string, number>();
    for (const b of Object.values(binds())) {
      if (!b.kind) continue;
      if (!validVariableName(b.name)) return t`“${b.name}” is not a valid variable name`;
      used.set(b.name, (used.get(b.name) ?? 0) + 1);
    }
    const dup = [...used].find(([, n]) => n > 1);
    return dup ? t`“${dup[0]}” is used more than once` : null;
  };
  return dialog(ed, {
    title: t`Variables`, size: "md", class: "m-pe-vars", okDisabled: () => !!problem(),
    onOk: () => {
      doc.change("Define Variables", () => {
        for (const [id, b] of Object.entries(untrack(binds))) {
          const l = doc.find(id);
          if (!l) continue;
          if (!b.kind) { if (l.variable) removeVariable(doc, id); continue; }
          if (l.variable?.name !== b.name || l.variable?.kind !== b.kind) removeVariable(doc, id);
        }
        for (const [id, b] of Object.entries(untrack(binds))) if (b.kind && doc.find(id) && !doc.find(id)!.variable) defineVariable(doc, id, b.name, b.kind);
      });
      ed.announce(t`${variables(doc).length} variables defined`);
      return true;
    },
    body: () => [
      pickRow(t`Layer`, cur, layers.slice().reverse().map((l) => ({ value: l.id, label: l.name }))),
      pickRow(t`Variable`, field("kind"), () => kinds(doc.find(cur()))),
      () => (binds()[cur()]?.kind ? textRow(t`Name`, field("name"), t`variable name`) : null),
      h("p", { class: "m-pe-dlg-note", role: "status" }, () => problem() ?? t`${Object.values(binds()).filter((b) => b.kind).length} layers bound`),
    ],
  });
}

// ——— Data Sets ———

function dataSetsDialog(ed: Editor, doc: ImageDocument, ctx: DialogContext): Promise<unknown> | undefined {
  if (!variables(doc).length) { ed.announce(t`Define variables first (Image › Variables › Define)`); return undefined; }
  const csv = signal(""), replace = signal(false), images = signal<File[]>([]);
  // the sets as they will be after OK (the document's, plus the imported ones)
  const parsed = () => (csv().trim() ? dataSetsFromCsv(doc, csv()) : []);
  const sets = () => (replace() && parsed().length ? parsed() : [...doc.dataSets, ...parsed()]);
  // a set by its place in the list (imported sets get their ids on OK)
  const chosen = signal("0");
  const fmt = signal<"png" | "jpeg" | "webp">("png");
  const loadPixels = async (value: string): Promise<{ width: number; height: number; data: Float32Array }> => {
    const f = untrack(images).find((x) => x.name === value || x.name === value.split(/[\\/]/).pop());
    const img = f ? await decodeImage(new Uint8Array(await f.arrayBuffer())) : null;
    if (!img) throw new Error(t`Image “${value}” not found`);
    return img;
  };
  const commitImport = (): void => { if (untrack(csv).trim()) importDataSets(doc, untrack(csv), { replace: untrack(replace) }); };
  const pickSet = () => sets()[Number(chosen())] ?? sets()[0];
  return dialog(ed, {
    title: t`Data Sets`, size: "md", class: "m-pe-datasets", ok: t`Apply`,
    onOk: async () => {
      const s = untrack(pickSet);
      doc.begin("Data Sets");
      try {
        commitImport();
        const target = s ? doc.dataSets[Math.min(Number(untrack(chosen)), doc.dataSets.length - 1)] : undefined;
        if (target) await applyDataSet(doc, target, { loadPixels });
        doc.commit();
      } catch (e) { doc.cancel(); ed.announce(e instanceof Error ? e.message : String(e)); return false; }
      ed.announce(s ? t`Data set “${s.name}” applied` : t`Data sets imported`);
      return true;
    },
    extra: () => [
      h(Button, { size: "sm", variant: "secondary", onClick: () => download(new Blob([dataSetsToCsv(doc)], { type: "text/csv" }), `${doc.name}-data-sets.csv`) }, t`Export CSV`),
      h(Button, {
        size: "sm", variant: "secondary", disabled: () => !doc.dataSets.length,
        onClick: async () => {
          const files = await exportDataSets(doc, { format: untrack(fmt), loadPixels });
          for (const f of files) { const b = new Blob([f.bytes as BlobPart], { type: f.mime }); if (ctx.export) ctx.export(b, f.name); else download(b, f.name); }
          ed.announce(t`Exported ${files.length} files`);
        },
      }, t`Export Files`),
    ],
    body: () => [
      section(t`Data Sets`,
        pickRow(t`Data set`, chosen, () => sets().map((s, i) => ({ value: String(i), label: s.name }))),
        () => { const s = pickSet(); return s ? h("dl", { class: "m-pe-ds-values" }, Object.entries(s.values).flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, String(v))])) : h("p", { class: "m-pe-dlg-note" }, t`No data sets yet: import a CSV file.`); }),
      section(t`Import`,
        h(FileUpload, { accept: ".csv,.txt,text/csv", multiple: false, preview: false, label: t`Choose a CSV file`, onChange: async (v: unknown) => { const f = asFiles(v)[0]; if (f) csv.set(await f.text()); } }),
        h(Textarea, { rows: 4, mono: true, "aria-label": t`CSV text`, placeholder: t`name,title,photo`, get value() { return csv(); }, setValue: (v: string) => csv.set(v) }),
        row(t`Replace`, () => check(replace, t`Replace existing data sets`)),
        h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => t`${parsed().length} data sets in the text`)),
      section(t`Pixel Replacement`,
        h(FileUpload, { accept: "image/*", multiple: true, preview: false, label: t`Images named in the data sets`, onChange: (v: unknown) => images.set(asFiles(v)) }),
        pickRow(t`Export format`, fmt, opts([["png", "PNG"], ["jpeg", "JPEG"], ["webp", "WebP"]]))),
    ],
  });
}

// ——— Batch ———

function batchDialog(ed: Editor, ctx: DialogContext): Promise<unknown> {
  const sets = actionSets(ed);
  const setId = signal(sets[0]!.id);
  const actionId = signal(sets[0]!.actions[0]?.id ?? "");
  const source = signal<"open" | "files">(untrack(ed.docs).length ? "open" : "files"), files = signal<File[]>([]);
  const dest = signal<"none" | "download">("download"), format = signal<ExportFormat>("png");
  const naming = signal("{name}"), cont = signal(true);
  const done = signal(0), total = signal(0), running = signal(false);
  const actionList = (): Opt<string>[] => (sets.find((s) => s.id === setId()) ?? sets[0]!).actions.map((a) => ({ value: a.id, label: t(a.name) }));
  const count = (): number => (source() === "open" ? ed.docs().length : files().length);
  return dialog(ed, {
    title: t`Batch`, size: "md", class: "m-pe-batch", ok: t`Run`, okDisabled: () => !count() || !actionId() || running(),
    onOk: async () => {
      const action = findAction(ed, untrack(actionId));
      if (!action) return false;
      running.set(true); done.set(0);
      const src = untrack(source) === "open" ? { kind: "open" as const, docs: untrack(ed.docs).map((e) => e.doc) } : { kind: "files" as const, files: untrack(files) };
      total.set(src.kind === "open" ? src.docs.length : src.files.length);
      const pattern = untrack(naming);
      const r = await runBatch(ed, {
        action, source: src, destination: untrack(dest), format: untrack(format), continueOnError: untrack(cont),
        naming: (name, i) => pattern.replace(/\{name\}/g, name).replace(/\{n\}/g, String(i)).replace(/[\\/:*?"<>|]+/g, "-") || name,
        write: (b, name) => (ctx.export ? ctx.export(b, name) : download(b, name)),
        onProgress: (n) => done.set(n),
      });
      running.set(false);
      ed.announce(r.errors ? t`Batch: ${r.done} done, ${r.errors} failed` : t`Batch: ${r.done} done`);
      return r;
    },
    body: () => [
      section(t`Play`,
        pickRow(t`Set`, lens(setId, (v) => { setId.set(v); actionId.set((sets.find((s) => s.id === v) ?? sets[0]!).actions[0]?.id ?? ""); }), sets.map((s) => ({ value: s.id, label: t(s.name) }))),
        pickRow(t`Action`, actionId, actionList)),
      section(t`Source`,
        pickRow(t`Source`, source, opts([["open", t`Open Documents`], ["files", t`Files`]])),
        () => (source() === "files" ? h(FileUpload, { accept: "image/*,.march-image,.psd", multiple: true, preview: false, label: t`Choose the files to process`, onChange: (v: unknown) => files.set(asFiles(v)) }) : null),
        h("p", { class: "m-pe-dlg-note", "aria-live": "polite" }, () => t`${count()} documents`)),
      () => (source() === "files" ? section(t`Destination`,
        pickRow(t`Destination`, dest, opts([["none", t`Open in the editor`], ["download", t`Save as files`]])),
        () => (dest() === "download" ? [
          pickRow(t`Format`, format, opts<ExportFormat>([["png", "PNG"], ["jpeg", "JPEG"], ["webp", "WebP"], ["tiff", "TIFF"], ["march-image", ".march-image"], ["psd", ".psd"]])),
          textRow(t`File naming`, naming, "{name}-{n}"),
          h("p", { class: "m-pe-dlg-note" }, () => t`Example: ${naming().replace(/\{name\}/g, "photo").replace(/\{n\}/g, "1")}.${EXT[format()]}`),
        ] : null)) : null),
      row(t`Errors`, () => check(cont, t`Continue after an error`)),
      () => (running() || done() ? h(Progress, { value: () => done(), max: Math.max(1, total()), label: t`Batch progress`, showValue: true }) : null),
    ],
  });
}

