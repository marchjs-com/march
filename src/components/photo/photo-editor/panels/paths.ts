// The Paths panel: the document's saved paths and the Work Path (thumbnails drawn from the path), the selected path
// (the pen and path selection tools edit it: ed.shared.activePathId), rename, duplicate, delete, the clipping path
// mark, and the bottom bar: fill path with the foreground color, stroke path with the brush, load path as selection,
// make work path from selection, add vector mask, new path, delete. Every change is one undo step and is announced.
import { signal, untrack, effect } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { roving } from "../../../../ui/focus.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import type { MenuItem } from "../../../actions/menu/index.ts";
import { defineIcon } from "../../../../icons/svg.ts";
import {
  clonePath, emptyPath, newId, fillPath, strokePath, pathToSelection, pathFromSelection, makeVectorMask, savePath,
  type ImageDocument, type PathItem,
} from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, paintPath, fitSize, soon, canvasEl } from "./common.ts";

const PICONS = {
  fill: defineIcon("pe-p-fill", ["o:12,12,7", "M12 5a7 7 0 0 1 0 14z"]),
  stroke: defineIcon("pe-p-stroke", ["o:12,12,7"]),
  toSelection: defineIcon("pe-p-to-sel", ["M4 4h3", "M10 4h4", "M17 4h3v3", "M20 10v4", "M20 17v3h-3", "M14 20h-4", "M7 20H4v-3", "M4 14v-4", "o:12,12,3"]),
  fromSelection: defineIcon("pe-p-from-sel", ["M4 4h3", "M17 4h3v3", "M20 17v3h-3", "M7 20H4v-3", "M8 15l3-7 5 4-3 4z"]),
  clip: defineIcon("pe-p-clip", ["b:4,4,16,16,2", "M8 16c2-6 6-6 8-8"]),
};

/** The path the tools edit (shared with the pen and path selection tools). */
export const activePathId = (ed: Editor): string | null => (ed.shared.activePathId as string | undefined) ?? null;

/** The document's clipping path id (kept in doc.meta, so it is part of the history and the file). */
export const clippingPathId = (doc: ImageDocument): string | null => ((doc.meta.clippingPath as { id?: string } | undefined)?.id) ?? null;

/** A free path name: "Path 1", "Path 2"… */
export function nextPathName(doc: ImageDocument, base = "Path"): string {
  const used = new Set(doc.paths.map((p) => p.name));
  let i = 1;
  while (used.has(`${base} ${i}`)) i++;
  return `${base} ${i}`;
}

/** Add an empty path (one undo step); returns it. */
export function newPath(ed: Editor, name?: string): PathItem | null {
  return ed.change("New Path", (d) => { const p: PathItem = { id: newId("p"), name: name ?? nextPathName(d), path: emptyPath() }; d.paths = [...d.paths, p]; return p; }) ?? null;
}
/** Copy a path (a work path's copy is a saved path). */
export function duplicatePath(ed: Editor, id: string): PathItem | null {
  return ed.change("Duplicate Path", (d) => {
    const src = d.paths.find((p) => p.id === id);
    if (!src) return null;
    const p: PathItem = { id: newId("p"), name: src.work ? nextPathName(d) : `${src.name} copy`, path: clonePath(src.path) };
    const i = d.paths.indexOf(src);
    d.paths = [...d.paths.slice(0, i + 1), p, ...d.paths.slice(i + 1)];
    return p;
  }) ?? null;
}
export function deletePath(ed: Editor, id: string): void {
  ed.change("Delete Path", (d) => {
    d.paths = d.paths.filter((p) => p.id !== id);
    if (clippingPathId(d) === id) { const m = { ...d.meta }; delete m.clippingPath; d.meta = m; }
  });
}
export function renamePath(ed: Editor, id: string, name: string): void {
  const doc = ed.doc;
  const p = doc?.paths.find((x) => x.id === id);
  if (!doc || !p || !name.trim() || name === p.name) return;
  if (p.work) { savePath(doc, name.trim()); return; }
  ed.change("Rename Path", (d) => { d.paths = d.paths.map((x) => (x.id === id ? { ...x, name: name.trim() } : x)); });
}
/** Mark a path as the clipping path for export (again: unmark). */
export function toggleClippingPath(ed: Editor, id: string, flatness = 0): void {
  ed.change("Clipping Path", (d) => {
    const m = { ...d.meta };
    if (clippingPathId(d) === id) delete m.clippingPath; else m.clippingPath = { id, flatness };
    d.meta = m;
  });
}

export default function PathsPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-paths", t`Paths`, (e) => pathsOf(ed, e));
}

function pathsOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const S = (): number => e.srev();
  const sel = signal<string | null>(activePathId(ed));
  const renaming = signal<string | null>(null);
  const items = (): PathItem[] => { S(); return doc.paths; };
  const find = (id: string): PathItem | undefined => doc.paths.find((p) => p.id === id);
  let list!: HTMLElement;
  const choose = (id: string | null): void => {
    sel.set(id);
    if (id) ed.shared.activePathId = id; else delete ed.shared.activePathId;
    doc.invalidate(null, false, true);
  };
  const focusRow = (id: string | null): void => { if (id) queueMicrotask(() => (list?.querySelector(`[data-path="${id}"]`) as HTMLElement | null)?.focus?.()); };
  const current = (): PathItem | undefined => { S(); const id = sel(); return id ? find(id) : undefined; };

  // ——— actions ———
  const fill = (): void => {
    const p = untrack(current);
    if (!p) return;
    ed.announce(fillPath(doc, p.path, { color: untrack(ed.fg) }) ? t`Path filled` : t`Choose an unlocked pixel layer to fill`);
  };
  const stroke = (): void => {
    const p = untrack(current), ctx = ed.toolContext();
    if (!p || !ctx) return;
    ed.announce(strokePath(ctx, p.path, { simulatePressure: true }) ? t`Path stroked` : t`Choose an unlocked pixel layer to stroke`);
  };
  const toSelection = (op: "new" | "add" | "subtract" = "new"): void => {
    const p = untrack(current);
    if (!p) return;
    pathToSelection(doc, p.path, { op, antialias: true });
    ed.announce(t`${p.name} loaded as selection`);
  };
  const fromSelection = (): void => {
    const w = pathFromSelection(doc, 2);
    if (w) { choose(w.id); ed.announce(t`Work path made from the selection`); }
  };
  const vectorMask = (): void => {
    const p = untrack(current), l = doc.active;
    if (!p || !l) return;
    makeVectorMask(doc, l.id, p.path);
    ed.announce(t`Vector mask added to ${l.name}`);
  };
  const add = (): void => { const p = newPath(ed); if (p) { choose(p.id); ed.announce(t`${p.name} added`); focusRow(p.id); } };
  const dup = (id: string): void => { const p = duplicatePath(ed, id); if (p) { choose(p.id); ed.announce(t`${p.name} added`); focusRow(p.id); } };
  const del = (id: string): void => {
    const n = find(id)?.name ?? "";
    const i = doc.paths.findIndex((p) => p.id === id);
    deletePath(ed, id);
    const next = doc.paths[Math.min(i, doc.paths.length - 1)]?.id ?? null;
    choose(next);
    ed.announce(t`${n} deleted`);
    focusRow(next);
  };
  const commitRename = (id: string, v: string): void => {
    renaming.set(null);
    const was = find(id);
    if (was && v.trim() && v.trim() !== was.name) { renamePath(ed, id, v); ed.announce(was.work ? t`Work path saved as ${v.trim()}` : t`Renamed to ${v.trim()}`); }
    focusRow(id);
  };
  const clip = (id: string): void => {
    const on = clippingPathId(doc) !== id;
    toggleClippingPath(ed, id);
    ed.announce(on ? t`${find(id)?.name ?? ""} is the clipping path` : t`No clipping path`);
  };

  // ——— rows ———
  const [tw, th] = fitSize(doc.width, doc.height, 40);
  const thumb = (id: string): Element => {
    const c = canvasEl(tw, th, "m-pe-lthumb-img");
    let last: unknown = null;
    effect(() => { S(); e.rev(); const p = find(id)?.path; if (p && p !== last) { last = p; soon(c, () => { const q = find(id)?.path; if (q) paintPath(c, q, doc.width, doc.height, tw, th, "line"); }); } });
    return c;
  };
  const row = (p: () => PathItem): Element => {
    const id = untrack(p).id;
    const P = (): PathItem | undefined => { S(); return find(id); };
    return h("div", {
      class: () => cx("m-pe-lrow m-pe-prow", sel() === id && "is-selected is-active", P()?.work && "is-work", clippingPathId(doc) === id && "is-clipping"),
      role: "option", "data-path": id, tabindex: () => (sel() === id || (!sel() && items()[0]?.id === id) ? "0" : "-1"),
      "aria-selected": () => String(sel() === id),
      "aria-label": () => { const x = P(); return x ? `${x.name}${x.work ? `, ${t`work path`}` : ""}${clippingPathId(doc) === id ? `, ${t`clipping path`}` : ""}` : ""; },
      onClick: (ev: MouseEvent) => {
        if ((ev.target as Element).closest?.("input")) return;
        if (ev.ctrlKey || ev.metaKey) { choose(id); toSelection(ev.shiftKey ? "add" : ev.altKey ? "subtract" : "new"); return; }
        choose(id);
      },
    },
      h("span", { class: "m-pe-lthumb m-pe-pthumb" }, thumb(id)),
      () => (renaming() === id
        ? untrack(() => h(TextInput, {
          size: "sm", class: "m-pe-lrename", "aria-label": t`Path name`, value: P()?.work ? nextPathName(doc) : P()?.name ?? "",
          ref: (x: HTMLInputElement) => queueMicrotask(() => { x.focus?.(); x.select?.(); }),
          onKeyDown: (ev: KeyboardEvent) => { ev.stopPropagation(); if (ev.key === "Enter") commitRename(id, (ev.target as HTMLInputElement).value); else if (ev.key === "Escape") { renaming.set(null); focusRow(id); } },
          onBlur: (ev: FocusEvent) => { if (untrack(renaming) === id) commitRename(id, (ev.target as HTMLInputElement).value); },
        }))
        : h("span", { class: "m-pe-lname", onDblClick: (ev: MouseEvent) => { ev.stopPropagation(); renaming.set(id); } }, () => (P()?.work ? t`Work Path` : P()?.name ?? ""))),
      () => (clippingPathId(doc) === id ? h("span", { class: "m-pe-pbadge", title: t`Clipping path`, "aria-hidden": "true" }, t`Clip`) : null),
    );
  };

  const keydown = (ev: KeyboardEvent): void => {
    if ((ev.target as Element).closest?.("input")) return;
    const rows = [...list.querySelectorAll<HTMLElement>("[role=option]")];
    const to = roving(ev, rows);
    if (to) { choose(to.dataset.path ?? null); ev.stopPropagation(); return; }
    const id = untrack(sel);
    if (!id) return;
    if (ev.key === "Delete" || ev.key === "Backspace") del(id);
    else if (ev.key === "F2" || ev.key === "Enter") renaming.set(id);
    else if (ev.key === "Escape") { choose(null); }
    else return;
    ev.preventDefault(); ev.stopPropagation();
  };

  list = h("div", {
    class: "m-pe-ltree m-pe-plist", role: "listbox", "aria-label": t`Paths`, onKeyDown: keydown,
    onClick: (ev: MouseEvent) => { if (ev.target === list) choose(null); },
  },
    h(For, { each: items, key: "id", children: row }),
    () => (items().length ? null : h("p", { class: "m-pe-phint" }, t`Draw with the pen tool, or make a work path from the selection.`)),
  ) as HTMLElement;

  const context = (el: Element): readonly MenuItem[] => {
    const id = (el.closest?.("[data-path]") as HTMLElement | null)?.dataset.path;
    if (!id || !find(id)) return [];
    choose(id);
    const p = find(id)!;
    return [
      ...(p.work ? [{ label: t`Save Path…`, onSelect: () => renaming.set(id) }] : [{ label: t`Rename Path`, onSelect: () => renaming.set(id) }]),
      { label: t`Duplicate Path`, onSelect: () => dup(id) },
      { label: t`Delete Path`, danger: true, onSelect: () => del(id) }, "-",
      { label: t`Make Selection`, onSelect: () => toSelection() },
      { label: t`Fill Path`, onSelect: fill },
      { label: t`Stroke Path`, onSelect: stroke },
      { label: t`Make Vector Mask`, disabled: () => !doc.active, onSelect: vectorMask }, "-",
      { label: t`Clipping Path`, checked: () => clippingPathId(doc) === id, onSelect: () => clip(id) },
    ];
  };

  const none = (): boolean => !current();
  return [
    h(ContextMenu, { label: t`Path`, items: context, class: "m-pe-lscroll", children: list }),
    h("div", { class: "m-pe-pbar", role: "toolbar", "aria-label": t`Path actions` },
      h(IconButton, { icon: PICONS.fill, size: "sm", variant: "ghost", label: t`Fill path with foreground color`, onClick: fill, disabled: none }),
      h(IconButton, { icon: PICONS.stroke, size: "sm", variant: "ghost", label: t`Stroke path with brush`, onClick: stroke, disabled: none }),
      h(IconButton, { icon: PICONS.toSelection, size: "sm", variant: "ghost", label: t`Load path as a selection`, onClick: () => toSelection(), disabled: none }),
      h(IconButton, { icon: PICONS.fromSelection, size: "sm", variant: "ghost", label: t`Make work path from selection`, onClick: fromSelection, disabled: () => { e.rev(); return !doc.selection; } }),
      h(IconButton, { icon: ICONS.mask, size: "sm", variant: "ghost", label: t`Add vector mask`, onClick: vectorMask, disabled: () => none() || !doc.active }),
      h(IconButton, { icon: PICONS.clip, size: "sm", variant: "ghost", label: t`Clipping path`, pressed: () => { const c = current(); return !!c && clippingPathId(doc) === c.id; }, onClick: () => { const id = untrack(sel); if (id) clip(id); }, disabled: none }),
      h(IconButton, { icon: ICONS.newLayer, size: "sm", variant: "ghost", label: t`New path`, onClick: add }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete path`, onClick: () => { const id = untrack(sel); if (id) del(id); }, disabled: none }),
    ),
  ];
}
