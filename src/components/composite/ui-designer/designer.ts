// The UI designer's shared state: the design model of the file (march/designer), the palette, the props of each
// component (for the inspector), the drag in progress (a palette item or an element being moved) and where it would
// land. The parts (DesignPalette, DesignCanvas, DesignLayers, DesignInspector) all take this one object, so they can
// sit anywhere: side by side in UiDesigner, or spread over an IDE's side bar and editor tab.
import { signal, computed, untrack, effect, type Accessor, type Signal } from "../../../core/reactive.ts";
import { createDataItems, type DataItems } from "./data-items.ts";
import { createDesignDoc, type DesignDoc, type DesignFile } from "../../../designer/doc.ts";
import { isContainerTag, searchPalette, importsOfItem as importsFor, codeOfItem, type PaletteItem, type PropInfo } from "../../../designer/props.ts";
import { isTextOnly, type JsxNode } from "../../../designer/jsx.ts";
import type { Place } from "../../../designer/edit.ts";
import type { MaybeFn } from "../../../ui/util.ts";
import { val } from "../../../ui/util.ts";

/** What is being dragged: a palette item (a new element) or an element of the file (a move). */
export type DesignDrag = { item: PaletteItem; node?: undefined } | { node: JsxNode; item?: undefined };
/** Where a drop would land. */
export interface DesignDrop { target: JsxNode; place: Place }

export interface DesignerOptions {
  /** The file: its path, its text (reactive) and how to change it (without `set` the design is read-only). */
  file: DesignFile;
  /** Every component and section that can be dropped (generated from the components' meta). */
  palette?: MaybeFn<readonly PaletteItem[] | undefined>;
  /** A component's props (from its docs table: propsFromTable); may load them. */
  props?: ((name: string) => readonly PropInfo[] | Promise<readonly PropInfo[]>) | undefined;
  /** Favorites are remembered under this key (localStorage); default "m.designer.favorites". */
  storageKey?: string | undefined;
  /** Other files whose literals a page is drawn from (src/data/*.ts…): a nav link or a pricing row found by its text
   *  there is edited in that file. */
  dataFiles?: (() => readonly DesignFile[]) | undefined;
}
export interface Designer extends DesignDoc {
  palette: Accessor<readonly PaletteItem[]>;
  /** A palette item by its export name. */
  itemOf(name: string): PaletteItem | undefined;
  /** The props of a component (empty while loading; reactive). */
  propsOf(name: string): readonly PropInfo[];
  favorites: Signal<readonly string[]>;
  toggleFavorite(name: string): void;
  drag: Signal<DesignDrag | null>;
  /** Where the dragged thing is (client coordinates), set by whoever drags; the canvas turns it into `drop`. */
  over: Signal<{ x: number; y: number } | null>;
  drop: Signal<DesignDrop | null>;
  /** The element accepts children (an HTML container, a component flagged `container`, or one already holding some). */
  isContainer(node: JsxNode): boolean;
  /** Puts what is dragged at the drop place (a new element, or a move). */
  commitDrop(d: DesignDrag, at: DesignDrop): void;
  /** Adds a palette item next to the selection: inside it when it is a container, else after it; the page's root
   *  when nothing is selected. */
  add(item: PaletteItem): void;
  /** Where the canvas asks to show code (the host opens the code editor at the element). */
  reveal: Signal<JsxNode | null>;
  search(query: string): PaletteItem[];
  /** Items drawn from data (a nav link, a footer link, a pricing row): selection and edits, in any file. */
  data: DataItems;
}

const read = (key: string): string[] => { try { return JSON.parse(localStorage.getItem(key) ?? "[]") as string[]; } catch { return []; } };

/** `const d = createDesigner({ file, palette, props })`, then `<UiDesigner designer={d} canvas={…} />`. */
export function createDesigner(o: DesignerOptions): Designer {
  const doc = createDesignDoc(o.file);
  const data = createDataItems(doc, o.dataFiles ?? (() => []));
  // one undo history over the files: the order the files were edited in (the designed file's own steps too)
  let seenSteps = 0, undoing = false;
  const redoOrder: string[] = [];
  effect(() => { const n = doc.history().length; untrack(() => { if (n > seenSteps && !undoing) { data.order.push(doc.file.path); redoOrder.length = 0; } seenSteps = n; }); });
  const stepBack = (path: string | undefined): void => {
    const x = path ? data.docs.get(path) : doc;
    undoing = true; try { x?.undo(); } finally { undoing = false; }
  };
  const palette = computed(() => val(o.palette) ?? []);
  const byName = computed(() => new Map(palette().map((p) => [p.name, p] as const)));
  const loaded = signal<ReadonlyMap<string, readonly PropInfo[]>>(new Map());
  const asked = new Set<string>();
  const key = o.storageKey ?? "m.designer.favorites";
  const favorites = signal<readonly string[]>(read(key));
  const d: Designer = {
    ...doc,
    data,
    undo() {
      const p = data.order.pop() ?? doc.file.path;
      redoOrder.push(p); stepBack(p); seenSteps = untrack(doc.history).length;
    },
    redo() {
      const p = redoOrder.pop() ?? doc.file.path, x = data.docs.get(p) ?? doc;
      undoing = true; try { x.redo(); } finally { undoing = false; }
      data.order.push(p); seenSteps = untrack(doc.history).length;
    },
    canUndo: computed(() => doc.canUndo() || [...data.docs.values()].some((x) => x !== doc && x.canUndo())),
    canRedo: computed(() => doc.canRedo() || [...data.docs.values()].some((x) => x !== doc && x.canRedo())),
    palette,
    itemOf: (name) => byName().get(name),
    propsOf(name) {
      const have = loaded().get(name);
      if (have || !o.props || asked.has(name)) return have ?? [];
      asked.add(name);
      const r = o.props(name);
      if (r instanceof Promise) void r.then((list) => loaded.set(new Map([...untrack(loaded), [name, list]]))).catch(() => {});
      else queueMicrotask(() => loaded.set(new Map([...untrack(loaded), [name, r]])));
      return [];
    },
    favorites,
    toggleFavorite(name) {
      const cur = untrack(favorites);
      favorites.set(cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name]);
      try { localStorage.setItem(key, JSON.stringify(untrack(favorites))); } catch { /* private mode */ }
    },
    drag: signal<DesignDrag | null>(null),
    over: signal<{ x: number; y: number } | null>(null),
    drop: signal<DesignDrop | null>(null),
    // a text (`<h1>Merhaba</h1>`) takes new elements beside it, not inside
    isContainer: (node) => node.kind === "fragment" || (node.kind === "element" && !(node.children.length && isTextOnly(node)) && (isContainerTag(node.name, untrack(palette)) || (!node.selfClosing && node.items.some((x) => !x.slot)))),
    commitDrop(dr, at) {
      if (dr.item) { doc.insert(at.target, at.place, codeOfItem(dr.item), importsFor(dr.item)); return; }
      if (dr.node) doc.move(dr.node, at.target, at.place);
    },
    add(item) {
      const sel = untrack(doc.selected)[0];
      const root = untrack(doc.doc);
      const target = sel ?? root.roots.find((r) => root.owners.get(r) === root.main) ?? root.roots[0];
      if (!target) return;
      doc.insert(target, sel && !d.isContainer(sel) ? "after" : "inside", codeOfItem(item), importsFor(item));
    },
    reveal: signal<JsxNode | null>(null),
    search: (q) => searchPalette(untrack(palette), q),
  };
  return d;
}


/** Siblings of an element as the designer shows them (its parent's items, or the roots). */
const siblings = (d: Designer, x: JsxNode): readonly JsxNode[] => x.parent?.items ?? untrack(d.doc).roots;

/**
 * The designer's keys, the same on the canvas and in the layers: Delete removes, Ctrl+D duplicates, Ctrl+C / X / V,
 * Ctrl+Z / Ctrl+Shift+Z (Ctrl+Y) undo and redo, Escape selects the parent, Enter the first child, ↑ ↓ the previous /
 * next sibling, Alt+↑ ↓ move the element among its siblings. Returns true when it handled the key.
 */
export function designKey(d: Designer, e: KeyboardEvent): boolean {
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  const x = untrack(d.selected)[0] ?? null;
  const go = (fn: () => void): boolean => { e.preventDefault(); fn(); return true; };
  if (mod && k === "z") return go(() => (e.shiftKey ? d.redo() : d.undo()));
  if (mod && k === "y") return go(() => d.redo());
  if (d.readonly) return false;
  if (mod && k === "v") return go(() => d.paste());
  if (!x) return false;
  if (k === "delete" || k === "backspace") return go(() => d.remove());
  if (mod && k === "d") return go(() => d.duplicate());
  if (mod && k === "c") return go(() => { d.copy(); });
  if (mod && k === "x") return go(() => d.cut());
  if (k === "escape") return go(() => d.select(x.parent));
  if (k === "enter" && x.items[0]) return go(() => d.select(x.items[0]!));
  if (k === "arrowup" || k === "arrowdown") {
    const sib = siblings(d, x), i = sib.indexOf(x), j = i + (k === "arrowup" ? -1 : 1), y = sib[j];
    if (!y) return false;
    if (e.altKey) return go(() => { if (!x.slot && !y.slot) d.move(x, y, k === "arrowup" ? "before" : "after"); });
    return go(() => d.select(y));
  }
  return false;
}
