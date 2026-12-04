// march/editors: file types with visual editors for an IDE (MarchIDE's layout "project", any AppUI).
//
//   const theme = defineFileType({
//     id: "theme", title: "Tema", match: { suffix: [".theme.json"] },
//     load: () => import("./views/theme.ts"),                 // the editor's code arrives on first open
//     mount: (file, mod) => mod.ThemeFile({ file }),          // null: the next matching type opens it
//     newFile: [{ title: "Tema", name: "theme.theme.json", text: () => stableJson(starter) }],
//   })
//   <AppUI plugins={[codeEditorPlugin(), editorsPlugin([theme])]} … />
//
// A file type is tried by priority; a mount that returns null passes the file on, and with none left the file opens as
// text. Every visual editor gets a `</>` button in its own bar that switches to the text view (the next type that
// opens the path: the code editor) and back. Editors never write files themselves: they set the file's text
// (`file.set`, the IDE's buffer: dirty mark, save, conflicts, source control stay the IDE's). A document model
// (`createEditorDoc`) gives every editor the same value signal, undo / redo, "changed" and live re-reading when the
// text changes elsewhere (the text view, another tab, a collaborator, git). Everything a plugin registers goes away
// when it is removed. Declarative form editors (`*.editor.json`, march.editor/1) are in march/editors/form; the
// built-in file types in march/editors/types.
import { merr } from "../core/err.ts";
import "./editors.css";
import { signal, computed, effect, untrack, onCleanup, type Signal } from "../core/reactive.ts";
import { h } from "../dom/h.ts";
import { t, messages } from "../core/i18n.ts";
import tr from "./tr.ts";
import { definePlugin, type AppPlugin, type AppFile, type FileType, type NewFileEntry, type PluginContext } from "../components/composite/app-ui/kit.ts";
import { undoHistory, type UndoStack } from "../managers/undo/index.ts";
import { IconButton } from "../components/actions/icon-button/index.ts";
import { Button } from "../components/actions/button/index.ts";
import { UndoRedo } from "../components/actions/undo-redo/index.ts";
import { Spinner } from "../components/feedback/spinner/index.ts";
import { Alert } from "../components/feedback/alert/index.ts";
import { code as codeIcon } from "../icons/glyphs/code.ts";

export type { AppFile, NewFileEntry } from "../components/composite/app-ui/kit.ts";

messages("tr", tr);

// ------------------------------------------------------------------------------------------------- matching
/** Which paths a type opens: a pattern, a test, or suffixes / exact file names / a pattern in one object. */
export type FileMatch = RegExp | ((path: string) => boolean) | {
  /** Name endings, case-insensitive (".theme.json", ".srt"). */
  suffix?: readonly string[];
  /** Exact file names ("march.project.json", ".env"). */
  names?: readonly string[];
  /** A pattern over the whole path (a string is compiled case-insensitive). */
  regex?: RegExp | string;
};

/** A file match as a test of a path. */
export function matcher(m: FileMatch): (path: string) => boolean {
  if (typeof m === "function") return m;
  if (m instanceof RegExp) return (p) => m.test(p);
  const suffix = (m.suffix ?? []).map((s) => s.toLowerCase()), names = new Set(m.names ?? []);
  const re = typeof m.regex === "string" ? new RegExp(m.regex, "i") : m.regex;
  return (p) => {
    const name = p.slice(p.lastIndexOf("/") + 1), low = name.toLowerCase();
    return names.has(name) || suffix.some((s) => low.endsWith(s) && low.length > s.length) || (!!re && re.test(p));
  };
}

// ------------------------------------------------------------------------------------------------- file types
/** What a visual editor's mount gets besides the file and its module. */
export interface EditorMountContext {
  /** The type's id. */
  id: string;
  /** Shows the text view (a broken file: "fix it in the text view"). */
  showText(): void;
  /** A service of the AppUI's kit (the IDE's "project", "vault"…). */
  service<T = unknown>(name: string): T | undefined;
  /** Draws another file of the project with the types of the kit (a preview of a referenced file). */
  mountFile(file: AppFile): unknown;
  /** Draws this file's text view (the code editor), e.g. beside the visual editor ("side by side"). */
  textView(): unknown;
}

/** A file type with a visual editor. */
export interface FileTypeSpec<M = unknown> {
  id: string;
  title: string;
  match: FileMatch;
  /** Higher wins (the code editor is 0; viewers 20). Default 10. */
  priority?: number;
  icon?: unknown;
  description?: string;
  /** The editor's code, loaded on first open (its own chunk: nothing is paid for a type never opened). */
  load?: () => Promise<M>;
  /** A synchronous check before anything loads: false passes the file to the next type (another format, same suffix). */
  accept?: (file: AppFile) => boolean;
  /** Draws the editor (with the loaded module). null: the file opens as text with `invalid` as the reason. */
  mount: (file: AppFile, mod: M, ctx: EditorMountContext) => unknown;
  /** "New file" dialog entries. */
  newFile?: readonly NewFileEntry[];
  /** false: no `</>` text view toggle. Default true. */
  raw?: boolean;
  /** Why a file could not be opened visually (shown over its text view). */
  invalid?: string;
  /** The view a file opens in: "visual" (default) or "text" (the visual one a click away). */
  start?: "visual" | "text";
}

/** Checks and returns a file type (`defineFileType({ id, title, match, load, mount })`). */
export function defineFileType<M = unknown>(spec: FileTypeSpec<M>): FileTypeSpec<M> {
  if (!/^[a-z0-9][\w.-]*$/i.test(spec.id)) throw merr("M3100", globalThis.__MARCH_DEV__ !== false && `file type id "${spec.id}" is not letters, digits, dots and dashes. Fix: name it like "csv" or "acme.board"`);
  if (typeof spec.mount !== "function") throw merr("M3101", globalThis.__MARCH_DEV__ !== false && `file type "${spec.id}" has no mount(file, mod, ctx). Fix: add mount() that draws the file's editor and returns its cleanup`);
  return Object.freeze({ ...spec });
}

// which view each open path shows (kept while the page lives: a tab closed and opened again shows what it showed)
const views = new Map<string, Signal<"visual" | "text">>();
const viewOf = (path: string, start: "visual" | "text"): Signal<"visual" | "text"> => {
  let v = views.get(path);
  if (!v) { v = signal(start); views.set(path, v); }
  return v;
};
/** The view an open path shows ("visual" or "text"); set it to switch (what the `</>` button does). */
export const fileView = (path: string): Signal<"visual" | "text"> => viewOf(path, "visual");

/** Texts of the editor frame (defaults: the translated ones). */
export interface EditorsLabels {
  text?: string; visual?: string; loading?: (title: string) => string; failed?: string; invalid?: string; showText?: string;
}

/** The frame around a visual editor: its bar (title, `</>`), the editor or the text view, loading and errors. */
function EditorFrame(o: { spec: FileTypeSpec<unknown>; file: AppFile; ctx: PluginContext; labels: EditorsLabels }): Element {
  const { spec, file, ctx, labels: L } = o;
  const view = viewOf(file.path, spec.start ?? "visual");
  const mod = signal<{ ok: true; m: unknown } | { ok: false; e: string } | null>(spec.load ? null : { ok: true, m: undefined });
  if (spec.load) spec.load().then((m) => mod.set({ ok: true, m }), (e: unknown) => mod.set({ ok: false, e: String((e as Error)?.message ?? e) }));
  const refused = signal(false);
  const textView = (): unknown => ctx.mountFile(file, { skip: [spec.id] }) ?? h("pre", { class: "m-app-plain" }, () => file.text());
  const mctx: EditorMountContext = {
    id: spec.id, showText: () => view.set("text"), service: (n) => ctx.service(n),
    mountFile: (f) => ctx.mountFile(f),
    textView: () => textView(),
  };
  const raw = spec.raw !== false;
  const toggle = raw ? h(IconButton, {
    icon: codeIcon, size: "sm", variant: "ghost", class: "m-ed-raw", pressed: () => view() === "text",
    label: () => (view() === "text" ? (L.visual ?? t`Visual editor`) : (L.text ?? t`Text view`)),
    onClick: () => view.set(untrack(view) === "text" ? "visual" : "text"),
  }) : null;
  return h("div", { class: "m-ed", "data-type": spec.id },
    h("div", { class: "m-ed-bar" },
      h("span", { class: "m-ed-title" }, spec.title),
      h("span", { class: "m-ed-slot", "data-ed-slot": "" }),
      h("span", { class: "m-ed-fill" }),
      toggle),
    h("div", { class: "m-ed-body" }, () => {
      if (view() === "text") {
        return h("div", { class: "m-ed-text" },
          () => (refused() ? h(Alert, { tone: "warning", class: "m-ed-note" }, spec.invalid ?? L.invalid ?? t`This file is not valid for the visual editor; fix it in the text view.`) : null),
          untrack(textView));
      }
      const m = mod();
      if (!m) return h("div", { class: "m-ed-loading", role: "status" }, h(Spinner, { size: "sm", decorative: true }), h("span", null, L.loading?.(spec.title) ?? t`Opening ${spec.title}…`));
      if (!m.ok) return h(Alert, { tone: "danger", title: L.failed ?? t`The editor could not load`, class: "m-ed-note" }, m.e,
        raw ? h(Button, { size: "sm", variant: "ghost", onClick: () => view.set("text") }, L.showText ?? t`Open as text`) : null);
      return untrack(() => {
        const node = spec.mount(file, m.m, mctx);
        if (node == null) { refused.set(true); queueMicrotask(() => view.set("text")); return null; }
        refused.set(false);
        return node;
      });
    }));
}

/** Registry options. */
export interface EditorsPluginOptions {
  /** The plugin id (default "march.editors"; two registries need two ids). */
  id?: string;
  labels?: EditorsLabels;
}

/** The file types as one AppUI plugin: `<AppUI plugins={[codeEditorPlugin(), editorsPlugin(builtinTypes)]} />`.
 *  It also offers the service "editors": `newFiles()` (every type's "new file" entries) and `add(type)` (one more type,
 *  removed with the plugin). */
export function editorsPlugin(types: readonly FileTypeSpec<never>[] | (() => readonly FileTypeSpec<never>[]), o: EditorsPluginOptions = {}): AppPlugin {
  return definePlugin({
    id: o.id ?? "march.editors", title: "Editors", version: "1.0.0",
    activate(ctx) {
      const extra = signal<readonly FileTypeSpec<never>[]>([]);
      const toType = (spec: FileTypeSpec<never>): FileType => {
        const test = matcher(spec.match);
        const ft: FileType = {
          id: spec.id, title: spec.title, priority: spec.priority ?? 10, match: test, raw: spec.raw !== false,
          mount: (file) => (spec.accept && !spec.accept(file) ? null : h(EditorFrame, { spec: spec as unknown as FileTypeSpec<unknown>, file, ctx, labels: o.labels ?? {} })),
        };
        if (spec.icon !== undefined) ft.icon = spec.icon;
        if (spec.newFile) ft.newFile = spec.newFile;
        return ft;
      };
      // a function list is followed: types added or removed later come and go (an *.editor.json written in the project)
      effect(() => {
        const list = [...(typeof types === "function" ? types() : types), ...extra()];
        const offs = untrack(() => list.map((s) => ctx.fileType(toType(s))));
        onCleanup(() => { for (const off of offs) off(); });
      });
      const all = computed(() => [...(typeof types === "function" ? types() : types), ...extra()]);
      ctx.provide("editors", {
        types: all,
        newFiles: (): (NewFileEntry & { type: string })[] => all().flatMap((s) => (s.newFile ?? []).map((n) => ({ ...n, type: s.id }))),
        add: (spec: FileTypeSpec<never>): (() => void) => { extra.set([...untrack(extra), spec]); return () => extra.set(untrack(extra).filter((x) => x !== spec)); },
      } satisfies EditorsService);
    },
  });
}
/** The service "editors" of `editorsPlugin`. */
export interface EditorsService {
  types: () => readonly FileTypeSpec<never>[];
  newFiles(): (NewFileEntry & { type: string })[];
  add(spec: FileTypeSpec<never>): () => void;
}

// ------------------------------------------------------------------------------------------------- the document model
/** A file's value as an editor sees it. */
export interface EditorDoc<T> {
  /** The last valid value (null until the text parses once). */
  value: () => T | null;
  /** Why the current text does not parse (null when it does). */
  error: () => string | null;
  /** Writes a new value (one undo step; the same `merge` key within the merge window joins the last step). */
  set(value: T, o?: { label?: string; merge?: string }): void;
  /** Changes the value with a function of the current one. */
  update(fn: (v: T) => T, o?: { label?: string; merge?: string }): void;
  /** The editor's own undo history (`<UndoRedo history={doc.history} />`). */
  history: UndoStack;
  undo(): void;
  redo(): void;
  /** Whether the value differs from the one the file had when it opened. */
  changed: () => boolean;
  /** The file can be written (`file.set` exists). */
  writable: boolean;
}

/** Parsing and writing of a document. */
export interface DocFormat<T> {
  /** Text → value; throws (or returns undefined) when the text is not valid. */
  parse(text: string): T | undefined;
  /** Value → text (stable: the same value always gives the same text). */
  serialize(value: T): string;
}

/** A JSON document format (stable, diff-friendly output). */
export function jsonFormat<T = unknown>(check?: (v: unknown) => string | null | undefined): DocFormat<T> {
  return {
    parse: (text) => {
      const v = JSON.parse(text.trim() ? text : "{}") as unknown;
      const e = check?.(v);
      if (e) throw new Error(e);
      return v as T;
    },
    serialize: (v) => stableJson(v),
  };
}

/** A document over a file: `const doc = createEditorDoc(file, jsonFormat())`. Text edits elsewhere (the text view, a
 *  collaborator, a git checkout) are read again; the editor's own writes are not parsed back. */
export function createEditorDoc<T>(file: AppFile, format: DocFormat<T>): EditorDoc<T> {
  const value = signal<T | null>(null), error = signal<string | null>(null);
  let written: string | null = null, first: string | null = null;
  const history = undoHistory({ mergeMs: 900 });
  effect(() => {
    const text = file.text();
    if (text === written) return;
    untrack(() => {
      try {
        const v = format.parse(text);
        if (v === undefined) throw new Error(t`Not valid`);
        value.set(v); error.set(null);
        first ??= format.serialize(v);
      } catch (e) { error.set(String((e as Error)?.message ?? e)); }
    });
  });
  const write = (v: T): void => {
    value.set(v); error.set(null);
    const text = format.serialize(v);
    written = text;
    file.set?.(text);
  };
  const set = (v: T, o: { label?: string; merge?: string } = {}): void => {
    const prev = untrack(value);
    if (prev !== null && format.serialize(prev) === format.serialize(v)) return;
    write(v);
    if (prev !== null) history.push({ label: o.label ?? t`Edit`, undo: () => write(prev), redo: () => write(v), ...(o.merge ? { merge: o.merge } : {}) });
  };
  return {
    value, error, set, history, writable: !!file.set,
    update: (fn, o) => { const v = untrack(value); if (v !== null) set(fn(v), o); },
    undo: () => void history.undo(), redo: () => void history.redo(),
    changed: () => { const v = value(); return v !== null && first !== null && format.serialize(v) !== first; },
  };
}

/** Props of DocGuard. */
export interface DocGuardProps<T> {
  /** The document the editor shows. @tr Düzenleyicinin gösterdiği belge. */
  doc: EditorDoc<T>;
  /** The mount context (its "fix in the text view" button). @tr Bağlama bağlamı ("metin görünümünde düzelt" düğmesi için). */
  ctx?: EditorMountContext;
  /** Draws the editor with the document's last valid value. @tr Düzenleyiciyi belgenin son geçerli değeriyle çizer. */
  children: (value: () => T) => unknown;
  /** Extra tools beside Undo / Redo in the bar. @tr Çubukta Geri al / Yinele'nin yanındaki ek araçlar. */
  tools?: unknown;
  /** Own texts of the broken-text note. @tr Bozuk metin notunun kendi metinleri. */
  labels?: { broken?: string; fix?: string };
}
/** An editor's body guarded by its document: a file that does not parse shows why, with the way to the text view. */
export function DocGuard<T>(props: DocGuardProps<T>): Element {
  const d = props.doc;
  const ok = computed(() => d.value() !== null);
  return h("div", { class: "m-ed-doc", "on:keydown": (e: KeyboardEvent) => onUndoKeys(e, d) },
    h("div", { class: "m-ed-doc-bar" },
      h(UndoRedo, { history: d.history, size: "sm", shortcuts: false }),
      props.tools ?? null),
    () => (d.error() ? h(Alert, { tone: "warning", class: "m-ed-note", title: props.labels?.broken ?? t`The text has an error; the editor shows the last valid version.` }, d.error(),
      props.ctx ? h(Button, { size: "sm", variant: "ghost", onClick: () => props.ctx!.showText() }, props.labels?.fix ?? t`Fix in the text view`) : null) : null),
    () => (ok() ? untrack(() => props.children(() => d.value() as T)) : null));
}

/** Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y on an editor: the document's steps (a code editor inside keeps its own). */
export function onUndoKeys(e: KeyboardEvent, doc: { undo(): void; redo(): void }): void {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const el = e.target as Element | null;
  if (el?.closest?.(".m-ced")) return;
  const k = e.key.toLowerCase();
  if (k === "z" && !e.shiftKey) { e.preventDefault(); doc.undo(); }
  else if ((k === "z" && e.shiftKey) || k === "y") { e.preventDefault(); doc.redo(); }
}

// ------------------------------------------------------------------------------------------------- stable JSON
/** JSON text a diff reads well: two spaces, keys in their order (or `order` first), short lists of plain values on one
 *  line, a final newline. The same value always gives the same text. */
export function stableJson(value: unknown, o: { indent?: number; width?: number; order?: readonly string[] } = {}): string {
  const ind = " ".repeat(o.indent ?? 2), width = o.width ?? 100, order = o.order ?? [];
  const keysOf = (obj: Record<string, unknown>): string[] => {
    const ks = Object.keys(obj).filter((k) => obj[k] !== undefined);
    if (!order.length) return ks;
    return [...order.filter((k) => ks.includes(k)), ...ks.filter((k) => !order.includes(k))];
  };
  const out = (v: unknown, pad: string): string => {
    if (v === null || typeof v !== "object") return JSON.stringify(v ?? null) ?? "null";
    const inner = pad + ind;
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      if (v.every((x) => x === null || typeof x !== "object")) {
        const one = `[${v.map((x) => JSON.stringify(x ?? null)).join(", ")}]`;
        if (one.length + pad.length <= width) return one;
      }
      return `[\n${v.map((x) => inner + out(x, inner)).join(",\n")}\n${pad}]`;
    }
    const obj = v as Record<string, unknown>, ks = keysOf(obj);
    if (!ks.length) return "{}";
    return `{\n${ks.map((k) => `${inner}${JSON.stringify(k)}: ${out(obj[k], inner)}`).join(",\n")}\n${pad}}`;
  };
  return out(value, "") + "\n";
}
