// A .tsx file as the UI designer sees it: the JSX tree (re-read whenever the text changes, by the designer or by a
// hand edit in the code editor), the selected elements (kept by their path in the tree, so a hand edit elsewhere does
// not lose them), the clipboard and the designer's own undo history. Every design action is one text change written
// through `file.set`, so the editor, the dirty dot, save, git and the preview all see a plain edit of the file.
import { signal, computed, untrack, batch, type Accessor, type Signal } from "../core/reactive.ts";
import { parseJsx, pathOf, atPath, type JsxDoc, type JsxNode } from "./jsx.ts";
import * as E from "./edit.ts";

/** The file the designer works on: its text (reactive) and how to change it. */
export interface DesignFile { path: string; text: () => string; set?: ((text: string) => void) | undefined }

export interface DesignDoc {
  file: DesignFile;
  /** The file read as JSX (re-read on every change). */
  doc: Accessor<JsxDoc>;
  /** The selected elements' paths (pathOf); the first is the primary one. */
  selection: Signal<readonly (readonly number[])[]>;
  /** The selected elements in the current tree (paths that no longer exist are left out). */
  selected: Accessor<JsxNode[]>;
  /** The element under the pointer (canvas or layers), for the hover outline. */
  hover: Signal<readonly number[] | null>;
  select(node: JsxNode | null, o?: { add?: boolean }): void;
  /** Selects the element starting at `offset` (after an edit). */
  selectAt(offset: number | null): void;
  /** Writes a new text as one undo step (`label` names it in the history). */
  commit(source: string, label: string, at?: number | null): void;
  /** Runs an edit on the primary selection and keeps the result selected. */
  edit(fn: (source: string, node: JsxNode) => E.EditResult, label: string): void;
  setAttr(node: JsxNode, name: string, value: string | number | boolean | { code: string } | null): void;
  setText(node: JsxNode, text: string): void;
  /** Inserts code at a place; `imports` are added from their modules first (`{ "march/ui": ["Button"] }`). */
  insert(target: JsxNode, place: E.Place, code: string, imports?: Readonly<Record<string, readonly string[]>>): void;
  remove(nodes?: readonly JsxNode[]): void;
  duplicate(): void;
  move(node: JsxNode, target: JsxNode, place: E.Place): void;
  wrap(open: string, imports?: Readonly<Record<string, readonly string[]>>): void;
  unwrap(): void;
  copy(): string | null;
  cut(): void;
  paste(code?: string): void;
  undo(): void;
  redo(): void;
  canUndo: Accessor<boolean>;
  canRedo: Accessor<boolean>;
  /** The history's labels, newest last. */
  history: Accessor<readonly string[]>;
  readonly readonly: boolean;
}

/** Makes the design model of a file (`createDesignDoc({ path, text, set })`). */
export function createDesignDoc(file: DesignFile, o: { limit?: number } = {}): DesignDoc {
  const limit = o.limit ?? 200;
  const doc = computed(() => parseJsx(file.text()));
  const selection = signal<readonly (readonly number[])[]>([]);
  const hover = signal<readonly number[] | null>(null);
  const selected = computed(() => {
    const d = doc();
    return selection().map((p) => atPath(d, p)).filter((x): x is JsxNode => !!x);
  });
  // undo / redo: the texts around each design step; a hand edit in between ends the history (the code editor's own
  // undo takes over there), so an undo never throws away typing
  const past = signal<readonly { before: string; after: string; label: string; sel: readonly (readonly number[])[] }[]>([]);
  const future = signal<readonly { before: string; after: string; label: string; sel: readonly (readonly number[])[] }[]>([]);
  let clipboard: string | null = null;
  const fresh = (): boolean => {
    const last = untrack(past).at(-1);
    if (last && last.after !== untrack(file.text)) { past.set([]); future.set([]); return false; }
    return true;
  };
  const write = (t: string): void => { file.set?.(t); };
  const selectAt = (offset: number | null): void => {
    if (offset == null) { selection.set([]); return; }
    const d = untrack(doc), x = d.all.find((y) => y.start === offset);
    selection.set(x ? [pathOf(d, x)] : []);
  };
  const commit = (source: string, label: string, at?: number | null): void => {
    const before = untrack(file.text);
    if (source === before || !file.set) return;
    fresh();
    batch(() => {
      past.set([...untrack(past), { before, after: source, label, sel: untrack(selection) }].slice(-limit));
      future.set([]);
      write(source);
      if (at !== undefined) selectAt(at);
    });
  };
  const primary = (): JsxNode | null => untrack(selected)[0] ?? null;
  const withImports = (source: string, imports?: Readonly<Record<string, readonly string[]>>): { source: string; added: number } => {
    let added = 0;
    for (const [from, names] of Object.entries(imports ?? {})) { const r = E.ensureImport(source, names, from); source = r.source; added += r.added; }
    return { source, added };
  };
  // the same element in a source with imports added above it
  const shifted = (source: string, node: JsxNode, added: number): JsxNode | null => {
    if (!added) return node;
    const d = parseJsx(source);
    return d.all.find((x) => x.start === node.start + added && x.name === node.name) ?? null;
  };
  const api: DesignDoc = {
    file, doc, selection, selected, hover,
    readonly: !file.set,
    select(node, so = {}) {
      if (!node) { selection.set([]); return; }
      const p = pathOf(untrack(doc), node);
      if (so.add) {
        const cur = untrack(selection), key = p.join(".");
        selection.set(cur.some((x) => x.join(".") === key) ? cur.filter((x) => x.join(".") !== key) : [...cur, p]);
      } else selection.set([p]);
    },
    selectAt,
    commit,
    edit(fn, label) {
      const x = primary();
      if (!x) return;
      const r = fn(untrack(file.text), x);
      commit(r.source, label, r.at);
    },
    setAttr(node, name, value) {
      const r = E.setAttr(untrack(file.text), node, name, value);
      commit(r.source, value === null ? `${name} kaldırıldı` : `${name} değişti`, r.at);
    },
    setText(node, text) {
      const r = E.setText(untrack(file.text), node, text);
      commit(r.source, "Metin değişti", r.at);
    },
    insert(target, place, code, imports) {
      const w = withImports(untrack(file.text), imports);
      const t = shifted(w.source, target, w.added);
      if (!t) return;
      const r = E.insert(w.source, t, place, code);
      commit(r.source, `${/^<([\w$.]+)/.exec(code.trim())?.[1] ?? "Öğe"} eklendi`, r.at);
    },
    remove(nodes) {
      const list = [...(nodes ?? untrack(selected))].sort((a, b) => b.start - a.start);
      if (!list.length) return;
      let source = untrack(file.text);
      // from the end, so the earlier ranges stay right; an element inside another removed one is skipped
      const done: JsxNode[] = [];
      for (const x of list) {
        if (done.some((d) => E.within(x, d))) continue;
        const d = parseJsx(source), y = d.all.find((z) => z.start === x.start && z.name === x.name);
        if (!y) continue;
        source = E.remove(source, y).source; done.push(x);
      }
      commit(source, list.length > 1 ? `${list.length} öğe silindi` : `${list[0]!.name || "Öğe"} silindi`, null);
    },
    duplicate() { api.edit((s, x) => E.duplicate(s, x), "Çoğaltıldı"); },
    move(node, target, place) {
      const r = E.move(untrack(file.text), node, target, place);
      commit(r.source, `${node.name || "Öğe"} taşındı`, r.at);
    },
    wrap(open, imports) {
      const x = primary();
      if (!x) return;
      const w = withImports(untrack(file.text), imports);
      const t = shifted(w.source, x, w.added);
      if (!t) return;
      const r = E.wrap(w.source, t, open);
      commit(r.source, "Sarıldı", r.at);
    },
    unwrap() { api.edit((s, x) => E.unwrap(s, x), "Sarmalayıcı kaldırıldı"); },
    copy() {
      const x = primary();
      clipboard = x ? E.codeOf(untrack(file.text), x) : clipboard;
      return clipboard;
    },
    cut() { if (api.copy()) api.remove(); },
    paste(code) {
      const c = code ?? clipboard, x = primary();
      if (!c) return;
      if (x) { api.insert(x, (x.kind === "element" && !x.selfClosing && x.items.length) || x.kind === "fragment" ? "inside" : "after", c); return; }
      const root = untrack(doc).roots[0];
      if (root) api.insert(root, "inside", c);
    },
    undo() {
      if (!fresh()) return;
      const last = untrack(past).at(-1);
      if (!last) return;
      batch(() => {
        past.set(untrack(past).slice(0, -1));
        future.set([...untrack(future), last]);
        write(last.before);
        selection.set(last.sel);
      });
    },
    redo() {
      const next = untrack(future).at(-1);
      if (!next || next.before !== untrack(file.text)) { future.set([]); return; }
      batch(() => {
        future.set(untrack(future).slice(0, -1));
        past.set([...untrack(past), next]);
        write(next.after);
      });
    },
    canUndo: computed(() => past().length > 0 && past().at(-1)!.after === file.text()),
    canRedo: computed(() => future().length > 0 && future().at(-1)!.before === file.text()),
    history: computed(() => past().map((x) => x.label)),
  };
  return api;
}
