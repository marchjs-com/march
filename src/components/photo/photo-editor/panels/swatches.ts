// The Swatches panel: folders of swatches (Basic = the editor's swatches, Pastel, Earth, Neon, plus your own groups),
// a click sets the foreground (Alt+click: the background), "+" adds the current color to the chosen folder, delete by
// dragging to the bin, the Delete key or the context menu, rename (F2, double click or the menu; the hover tip shows
// name and hex), search by name or hex, small / large tiles or a list, and color libraries (generated books) to add.
import { signal, computed, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Button } from "../../../actions/button/index.ts";
import { Menu } from "../../../actions/menu/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { Swatch } from "../../../forms/swatch/index.ts";
import { Disclosure } from "../../../layout/disclosure/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { color as C, type RGBA } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { Editor } from "../editor.ts";
import { CICONS, hexOf, cssOf, kept, pop, gridKeys, columnsOf, sameColor, shortId } from "./creative-common.ts";

export interface SwatchItem { name: string; color: RGBA }
export interface SwatchGroup { id: string; name: string; items: SwatchItem[]; builtin?: boolean | undefined }

/** The starting folders: Basic (the editor's swatches) and the Pastel, Earth and Neon books. */
function startGroups(): SwatchGroup[] {
  const book = (id: string, name: string): SwatchGroup => ({ id, name, builtin: true, items: (C.swatchBook(id)?.swatches ?? []).map((s) => ({ name: s.name, color: [...s.color] as RGBA })) });
  return [{ id: "basic", name: "Basic", builtin: true, items: [] }, book("pastel", "Pastel"), book("earth", "Earth"), book("neon", "Neon")];
}
/** Libraries offered to add as folders (generated sets). */
const LIBRARIES = ["grayscale", "web-safe", "brand", "pastel", "earth", "neon"];

/** The panel state (kept per editor: reopening the panel keeps folders, names and the view). */
export function swatchState(ed: Editor) {
  const groups = kept<SwatchGroup[]>(ed, "swatches.groups", startGroups);
  /** Names of the editor's own swatches (ed.swatches holds colors only). */
  const names = kept<Record<string, string>>(ed, "swatches.names", () => ({}));
  const items = (g: SwatchGroup): SwatchItem[] => (g.id === "basic" ? ed.swatches().map((c) => ({ color: c, name: names()[hexOf(c)] ?? hexOf(c).toUpperCase() })) : g.items);
  const target = kept<string>(ed, "swatches.target", () => "basic");
  const update = (id: string, fn: (g: SwatchGroup) => SwatchGroup | null): void => {
    groups.set(untrack(groups).flatMap((g) => { if (g.id !== id) return [g]; const n = fn(g); return n ? [n] : []; }));
  };
  return {
    groups, names, items, target, update,
    add(id: string, c: RGBA, name?: string): void {
      const item = { color: [...c] as RGBA, name: name ?? hexOf(c).toUpperCase() };
      if (id === "basic") { ed.swatches.set([...untrack(ed.swatches), item.color]); if (name) names.set({ ...untrack(names), [hexOf(c)]: name }); }
      else update(id, (g) => ({ ...g, items: [...g.items, item] }));
    },
    remove(id: string, i: number): void {
      if (id === "basic") ed.swatches.set(untrack(ed.swatches).filter((_, k) => k !== i));
      else update(id, (g) => ({ ...g, items: g.items.filter((_, k) => k !== i) }));
    },
    rename(id: string, i: number, name: string): void {
      if (i < 0) { update(id, (g) => ({ ...g, name })); return; }
      if (id === "basic") { const c = untrack(ed.swatches)[i]; if (c) names.set({ ...untrack(names), [hexOf(c)]: name }); }
      else update(id, (g) => ({ ...g, items: g.items.map((x, k) => (k === i ? { ...x, name } : x)) }));
    },
  };
}

export default function SwatchesPanel(ed: Editor): Element {
  const st = swatchState(ed);
  const query = signal("");
  const size = kept<"sm" | "lg">(ed, "swatches.size", () => "sm");
  const layout = kept<"grid" | "list">(ed, "swatches.layout", () => "grid");
  const renaming = signal<{ group: string; index: number; name: string } | null>(null);
  const dragging = signal<{ group: string; index: number } | null>(null);
  const opened = kept<Record<string, boolean>>(ed, "swatches.open", () => ({ basic: true }));

  const matches = (it: SwatchItem): boolean => {
    const q = query().trim().toLowerCase();
    return !q || it.name.toLowerCase().includes(q) || hexOf(it.color).includes(q.replace(/^#?/, "#"));
  };
  const pick = (it: SwatchItem, bg: boolean, el?: Element | null): void => {
    ed.setColor(bg ? "bg" : "fg", [...it.color] as RGBA);
    pop(ed, el);
    ed.announce(bg ? t`Background color ${it.name}` : t`Foreground color ${it.name}`);
  };
  const remove = (group: string, i: number): void => {
    const g = untrack(st.groups).find((x) => x.id === group), it = g && st.items(g)[i];
    st.remove(group, i);
    if (it) ed.announce(t`Swatch ${it.name} deleted`);
  };
  const startRename = (group: string, index: number): void => {
    const g = untrack(st.groups).find((x) => x.id === group);
    if (!g) return;
    renaming.set({ group, index, name: index < 0 ? g.name : st.items(g)[index]?.name ?? "" });
  };
  const addCurrent = (): void => {
    const id = untrack(st.target), g = untrack(st.groups).find((x) => x.id === id) ?? untrack(st.groups)[0]!;
    const c = untrack(ed.fg);
    st.add(g.id, c);
    opened.set({ ...untrack(opened), [g.id]: true });
    ed.announce(t`Swatch ${hexOf(c).toUpperCase()} added to ${t(g.name)}`);
  };
  const newGroup = (): void => {
    const id = shortId("sg"), n = untrack(st.groups).filter((g) => !g.builtin).length + 1;
    st.groups.set([...untrack(st.groups), { id, name: t`Group ${n}`, items: [] }]);
    st.target.set(id);
    startRename(id, -1);
  };

  const tile = (g: SwatchGroup, it: SwatchItem, i: number, first: boolean): unknown => {
    const tip = `${it.name} · ${hexOf(it.color).toUpperCase()}`;
    const sw = h(Swatch, {
      class: "m-pe-sw-tile", size: () => (size() === "lg" ? "lg" : "sm"), color: cssOf(it.color), label: tip, "m:tip": tip,
      tabindex: first ? "0" : "-1", "data-group": g.id, "data-index": String(i), draggable: "true",
      selected: () => sameColor(it.color, ed.fg()),
      onClick: (e: MouseEvent) => pick(it, e.altKey, e.currentTarget as Element),
      onDblClick: () => startRename(g.id, i),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(g.id, i); }
        else if (e.key === "F2") { e.preventDefault(); startRename(g.id, i); }
        else if (e.key === "Enter" && e.altKey) { e.preventDefault(); pick(it, true); }
      },
      onDragStart: (e: DragEvent) => { dragging.set({ group: g.id, index: i }); e.dataTransfer?.setData("text/plain", hexOf(it.color)); },
      onDragEnd: () => dragging.set(null),
    });
    return layout() === "list"
      ? h("div", { class: "m-pe-sw-line" }, sw, h("span", { class: "m-pe-sw-name" }, it.name), h("span", { class: "m-pe-sw-hex" }, hexOf(it.color).toUpperCase()))
      : sw;
  };

  const folder = (g: SwatchGroup): unknown => {
    let grid: HTMLElement | undefined;
    const list = computed(() => st.items(g).map((it, i) => ({ it, i })).filter((x) => matches(x.it)));
    return h(Disclosure, {
      class: () => cx("m-pe-sw-folder", st.target() === g.id && "is-target"),
      open: () => !!opened()[g.id] || !!query(),
      onToggle: (open: boolean) => { if (open !== !!untrack(opened)[g.id]) opened.set({ ...untrack(opened), [g.id]: open }); },
      title: h("span", { class: "m-pe-sw-folder-title" },
        h("span", { class: "m-pe-sw-folder-icon", "aria-hidden": "true" }, ICONS.folder),
        h("span", { class: "m-pe-sw-folder-name" }, () => t(g.name)),
        h("span", { class: "m-pe-sw-count" }, () => String(list().length))),
      children: () => (list().length
        ? untrack(() => h("div", {
          class: () => cx("m-pe-sw-grid", `is-${size()}`, `is-${layout()}`), role: "group", "aria-label": t(g.name),
          ref: (x: HTMLElement) => { grid = x; },
          onKeyDown: (e: KeyboardEvent) => gridKeys(e, grid, ".m-pe-sw-tile", layout() === "list" ? 1 : columnsOf(grid)),
          onFocusIn: () => st.target.set(g.id),
        }, () => { layout(); return list().map((x, k) => untrack(() => tile(g, x.it, x.i, k === 0))); }))
        : h("p", { class: "m-pe-sw-empty" }, query() ? t`No match` : t`Empty: add the current color with +`)),
    });
  };

  const ctxItems = (target: Element): readonly import("../../../actions/menu/index.ts").MenuItem[] => {
    const el = target.closest?.("[data-index]");
    if (!el) return [];
    const group = el.getAttribute("data-group")!, i = Number(el.getAttribute("data-index"));
    const g = untrack(st.groups).find((x) => x.id === group), it = g && st.items(g)[i];
    if (!it) return [];
    return [
      { label: t`Set as foreground`, onSelect: () => pick(it, false) },
      { label: t`Set as background`, onSelect: () => pick(it, true) },
      "-",
      { label: t`Rename swatch…`, onSelect: () => startRename(group, i) },
      { label: t`Delete swatch`, danger: true, onSelect: () => remove(group, i) },
    ];
  };

  const bin = h(IconButton, {
    class: () => cx("m-pe-sw-bin", dragging() && "is-armed"), icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete swatch (drop here)`,
    disabled: () => !dragging(),
    onDragOver: (e: DragEvent) => { if (untrack(dragging)) e.preventDefault(); },
    onDrop: (e: DragEvent) => { e.preventDefault(); const d = untrack(dragging); if (d) remove(d.group, d.index); dragging.set(null); },
  });

  const renameBar = (): unknown => {
    const r = renaming();
    if (!r) return null;
    const done = (ok: boolean): void => { const v = untrack(renaming); renaming.set(null); if (ok && v && v.name.trim()) { st.rename(v.group, v.index, v.name.trim()); ed.announce(t`Renamed to ${v.name.trim()}`); } };
    return untrack(() => h("div", { class: "m-pe-sw-rename" },
      h(TextInput, {
        size: "sm", "aria-label": r.index < 0 ? t`Group name` : t`Swatch name`, "data-autofocus": "",
        ref: (x: HTMLInputElement) => queueMicrotask(() => { x.focus?.(); x.select?.(); }),
        get value() { return renaming()?.name ?? ""; },
        setValue: (v: string) => { const x = untrack(renaming); if (x) renaming.set({ ...x, name: v }); },
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") done(true); if (e.key === "Escape") { e.stopPropagation(); done(false); } },
      }),
      h(IconButton, { icon: CICONS.check, size: "sm", variant: "ghost", label: t`Rename`, onClick: () => done(true) })));
  };

  const groupMenu = (): unknown => h(Menu, {
    icon: ICONS.folder, size: "sm", variant: "ghost", label: t`Folders`, placement: "bottom-end",
    items: () => [
      ...st.groups().map((g) => ({ label: t`Add to ${t(g.name)}`, checked: () => st.target() === g.id, radio: true, onSelect: () => st.target.set(g.id) })),
      "-" as const,
      { label: t`New group…`, icon: CICONS.folderPlus, onSelect: newGroup },
      { label: t`Rename group…`, icon: CICONS.rename, onSelect: () => startRename(untrack(st.target), -1) },
      { label: t`Delete group`, icon: ICONS.trash, danger: true, disabled: () => !!st.groups().find((g) => g.id === st.target())?.builtin, onSelect: () => { const id = untrack(st.target); st.groups.set(untrack(st.groups).filter((g) => g.id !== id)); st.target.set("basic"); } },
    ],
  });

  const libraries = h(Disclosure, {
    class: "m-pe-sw-libs", title: t`Color libraries`,
    children: () => h("div", { class: "m-pe-sw-libs-list" }, LIBRARIES.map((id) => {
      const b = C.swatchBook(id);
      if (!b) return null;
      return h("div", { class: "m-pe-sw-lib" },
        h("span", { class: "m-pe-sw-lib-strip", "aria-hidden": "true" }, b.swatches.slice(0, 12).map((s) => h(Swatch, { size: "xs", shape: "square", checker: false, color: cssOf(s.color) }))),
        h("span", { class: "m-pe-sw-lib-name" }, t(b.name), h("small", {}, ` · ${b.swatches.length}`)),
        h(Button, {
          size: "sm", variant: "ghost", icon: CICONS.plus,
          onClick: () => { const gid = shortId("sg"); st.groups.set([...untrack(st.groups), { id: gid, name: b.name, items: b.swatches.map((s) => ({ name: s.name, color: [...s.color] as RGBA })) }]); ed.announce(t`${t(b.name)} added`); },
        }, t`Add`));
    })),
  });

  return h("div", { class: "m-pe-creative m-pe-swatches", role: "region", "aria-label": t`Swatches` },
    h("div", { class: "m-pe-c-toolbar" },
      h(SearchBox, { size: "sm", class: "m-pe-c-search", label: t`Search swatches`, placeholder: t`Name or hex`, value: query, setValue: (v: string) => query.set(v) }),
      h(Segmented, { size: "sm", "aria-label": t`Swatch size`, options: [{ value: "sm", icon: CICONS.small, title: t`Small`, label: "" }, { value: "lg", icon: CICONS.big, title: t`Large`, label: "" }], get value() { return size(); }, setValue: (v: unknown) => size.set((v as "sm" | "lg") ?? "sm") }),
      h(Segmented, { size: "sm", "aria-label": t`Layout`, options: [{ value: "grid", icon: CICONS.grid, title: t`Grid`, label: "" }, { value: "list", icon: CICONS.list, title: t`List`, label: "" }], get value() { return layout(); }, setValue: (v: unknown) => layout.set((v as "grid" | "list") ?? "grid") })),
    renameBar,
    h(ContextMenu, { class: "m-pe-sw-body", label: t`Swatch`, items: ctxItems, when: (el: Element) => !!el.closest?.("[data-index]") },
      () => (st.groups().length ? st.groups().map((g) => untrack(() => folder(g))) : h(Empty, { size: "sm", title: t`No swatches` }))),
    libraries,
    h("div", { class: "m-pe-c-footer" },
      h(Swatch, { size: "sm", color: () => cssOf(ed.fg()), label: () => t`Foreground color ${hexOf(ed.fg())}` }),
      h("span", { class: "m-pe-c-footer-text" }, () => t`Adds to ${t(st.groups().find((g) => g.id === st.target())?.name ?? "Basic")}`),
      groupMenu(),
      h(IconButton, { icon: CICONS.folderPlus, size: "sm", variant: "ghost", label: t`New group`, onClick: newGroup }),
      h(IconButton, { icon: CICONS.plus, size: "sm", variant: "ghost", label: t`Add the foreground color`, onClick: addCurrent }),
      bin));
}
