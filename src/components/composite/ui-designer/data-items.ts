// What a component draws from data (a nav link from `links={LINKS}`, a footer link, a pricing feature row, a card of
// `items={[...]}`, entries of src/data/*.ts) has no element of its own in the file. The designer finds it by its text
// among the string literals of the designed file and of the data files, and edits that literal and the array element
// it belongs to: rename, add before / after, duplicate, move, remove. Every change is a text edit of the right file,
// one undo step in the designer's history (which spans the files).
import { signal, computed, untrack, batch, type Accessor, type Signal } from "../../../core/reactive.ts";
import { createDesignDoc, type DesignDoc, type DesignFile } from "../../../designer/doc.ts";
import { parseData, findStrings, itemOf, keyOf, setString, insertItem, removeItem, duplicateItem, moveItem, type DataNode } from "../../../designer/data.ts";

/** A selected data item: the file, where its string literal starts, the text it shows. */
export interface DataSel { path: string; at: number; text: string }
/** A data item as the inspector and the menus see it. */
export interface DataItem {
  path: string;
  /** The string literal the text comes from, and its key in its object ("label"…; "" for a plain string). */
  str: DataNode;
  key: string;
  /** The array element (an object, or the string itself) and its array; null for a lone string (a title prop):
   *  its text can change, it cannot be added to or moved. */
  array: DataNode | null;
  index: number;
  node: DataNode;
  /** The element's fields when it is an object: key → string / number literal. */
  fields: { key: string; node: DataNode }[];
}
export interface DataItems {
  sel: Signal<DataSel | null>;
  /** The selected item read from its file now (null when it is gone). */
  item: Accessor<DataItem | null>;
  /** The item a text comes from: the designed file first, then the data files (first match). */
  find(text: string): DataSel | null;
  select(s: DataSel | null): void;
  /** Changes the item's text (the literal it was found by), or one of its fields. */
  setText(text: string): void;
  setField(key: string, value: string | number): void;
  /** A new element before / after (a copy whose text reads "Yeni öğe"; selected), a duplicate, a move, a removal. */
  add(where: "before" | "after"): void;
  duplicate(): void;
  move(by: -1 | 1): void;
  remove(): void;
  /** The docs of the files the items live in (their histories). */
  docs: Map<string, DesignDoc>;
  /** Files edited in order (the shared undo history). */
  order: string[];
}

export function createDataItems(main: DesignDoc, files: () => readonly DesignFile[]): DataItems {
  const docs = new Map<string, DesignDoc>([[main.file.path, main]]);
  const order: string[] = [];
  const docOf = (f: DesignFile): DesignDoc => {
    let d = docs.get(f.path);
    if (!d) { d = createDesignDoc(f); docs.set(f.path, d); }
    return d;
  };
  const all = (): DesignDoc[] => [main, ...untrack(files).filter((f) => f.path !== main.file.path).map(docOf)];
  const sel = signal<DataSel | null>(null);
  // parsed literals per text (cached: a file is parsed again only when its text changed)
  const cache = new Map<string, { text: string; doc: ReturnType<typeof parseData> }>();
  const dataOf = (d: DesignDoc): ReturnType<typeof parseData> => {
    const text = d.file.text(), c = cache.get(d.file.path);
    if (c && c.text === text) return c.doc;
    const doc = parseData(text);
    cache.set(d.file.path, { text, doc });
    return doc;
  };
  const describe = (path: string, str: DataNode): DataItem | null => {
    const it = itemOf(str);
    if (!it) return { path, str, key: keyOf(str), array: null, index: -1, node: str, fields: [] };
    if (it.node.kind !== "object" && it.node.kind !== "string") return null;
    const fields = it.node.kind === "object" ? it.node.keys.map((key, i) => ({ key, node: it.node.items[i]! })).filter((f) => f.key && (f.node.kind === "string" || (f.node.kind === "other" && /^-?\d/.test(docs.get(path)!.file.text().slice(f.node.start, f.node.end))))) : [];
    return { path, str, key: keyOf(str), array: it.array, index: it.index, node: it.node, fields };
  };
  const item = computed((): DataItem | null => {
    const s = sel();
    if (!s) return null;
    const d = docs.get(s.path);
    if (!d) return null;
    const str = dataOf(d).strings.find((x) => x.start === s.at);
    return str ? describe(s.path, str) : null;
  });
  const commit = (path: string, source: string, label: string, at?: number | null): void => {
    const d = docs.get(path);
    if (!d) return;
    batch(() => {
      d.commit(source, label);
      if (path !== main.file.path) order.push(path);   // the designed file's steps are counted by its history
      if (at != null) {
        const s = parseData(source).strings.find((x) => x.start >= at);
        sel.set(s ? { path, at: s.start, text: s.value ?? "" } : null);
      } else if (at === null) sel.set(null);
    });
  };
  const api: DataItems = {
    sel, item, docs, order,
    find(text) {
      // an element of an array first (a link, a row: it can be added to and moved), else a lone string (a title prop)
      let lone: DataSel | null = null;
      for (const d of all()) for (const s of findStrings(dataOf(d), text)) {
        const it = describe(d.file.path, s);
        if (it?.array) return { path: d.file.path, at: s.start, text: s.value ?? "" };
        if (it && !lone) lone = { path: d.file.path, at: s.start, text: s.value ?? "" };
      }
      return lone;
    },
    select: (s) => sel.set(s),
    setText(text) {
      const it = untrack(item); if (!it) return;
      const src = docs.get(it.path)!.file.text();
      commit(it.path, setString(src, it.str, text), "Metin değişti", it.str.start);
    },
    setField(key, value) {
      const it = untrack(item); if (!it) return;
      const f = it.fields.find((x) => x.key === key); if (!f) return;
      const src = docs.get(it.path)!.file.text();
      const next = f.node.kind === "string" ? setString(src, f.node, String(value)) : src.slice(0, f.node.start) + String(Number(value) || 0) + src.slice(f.node.end);
      commit(it.path, next, `${key} değişti`, it.str.start);
    },
    add(where) {
      const it = untrack(item); if (!it?.array) return;
      const src = docs.get(it.path)!.file.text();
      // the copy's own text says it is new; the rest (href, icon…) is kept as a starting point
      const code = src.slice(it.node.start, it.node.end);
      const rel = it.str.start - it.node.start;
      const fresh = code.slice(0, rel) + setString(code.slice(rel, rel + (it.str.end - it.str.start)), { ...it.str, start: 0, end: it.str.end - it.str.start }, "Yeni öğe") + code.slice(rel + (it.str.end - it.str.start));
      const r = insertItem(src, it.array!, it.index + (where === "after" ? 1 : 0), fresh);
      commit(it.path, r.source, "Öğe eklendi", r.at + rel);
    },
    duplicate() {
      const it = untrack(item); if (!it?.array) return;
      const src = docs.get(it.path)!.file.text();
      const r = duplicateItem(src, it.array, it.index);
      commit(it.path, r.source, "Öğe çoğaltıldı", r.at + (it.str.start - it.node.start));
    },
    move(by) {
      const it = untrack(item); if (!it?.array) return;
      const src = docs.get(it.path)!.file.text();
      const r = moveItem(src, it.array, it.index, by);
      if (r) commit(it.path, r.source, "Öğe taşındı", r.at + (it.str.start - it.node.start));
    },
    remove() {
      const it = untrack(item); if (!it?.array) return;
      const src = docs.get(it.path)!.file.text();
      commit(it.path, removeItem(src, it.array, it.index), "Öğe silindi", null);
    },
  };
  return api;
}
