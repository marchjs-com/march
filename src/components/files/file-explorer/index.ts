// FileExplorer (march/files): folders and files as a grid of tiles or a list of rows, the way a desktop file manager
// shows them. The app owns the data (a flat list with parent ids) and changes it in the hooks; the explorer draws the
// current folder, a breadcrumb path back up, selection, keyboard, renaming in place and drag to move.
//
// READ prop items, folder (bind), view (bind), selected (bind), sort, onOpen, onRename, onMove, onDelete, onFiles
// STATE folder, view, selected, cursor, renaming, dropTarget, sortKey
// DERIVE here (the folder's items, folders first, sorted), path (root → folder)
// COMPOSE Breadcrumbs (path), Segmented (grid / list), InlineEdit (rename), Picture (thumbnails), Empty
// ROLE listbox (aria-multiselectable), option per item
// ON key Arrows|Home|End (moveCursor, columns from the measured grid), Enter (open), Backspace|Alt+ArrowUp (up),
//    F2 (rename), Space (toggle), Ctrl+A (all), Delete (onDelete), Escape (clear)
// ON press (select: plain, Ctrl / ⌘ toggles, Shift ranges), dblclick (open)
// DRAG item (draggable + dragGhost) → hit test [data-m-drop] under the pointer (a folder or a crumb) → onMove
// DROP files from the system (dropzone) → onFiles(files, folder)
// ANIMATE list enter / exit / moves (animateList), unless still(motion)
// TRANSLATE every text (labels)
import "./file-explorer.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { model, live } from "../../../forms/util.ts";
import { isMod } from "../../../ui/key-label.ts";
import { isRtl } from "../../../ui/focus.ts";
import { observeSize } from "../../../ui/observe.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dragGhost } from "../../../behaviors/drag/ghost.ts";
import { dropzone } from "../../../behaviors/dropzone/index.ts";
import { animateList } from "../../../motion/list.ts";
import { still } from "../../../motion/engine/parts.ts";
import { svgIcon } from "../../../icons/svg.ts";
import { grid as gridIcon } from "../../../icons/glyphs/grid.ts";
import { list as listIcon } from "../../../icons/glyphs/list.ts";
import { home } from "../../../icons/glyphs/home.ts";
import { Breadcrumbs } from "../../navigation/breadcrumbs/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { InlineEdit } from "../../entry/inline-edit/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { fileKind, kindIcon } from "../kinds.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One file or folder. `parent` is the id of the folder it is in (null / missing: the root). @tr Bir dosya ya da klasör. `parent` içinde bulunduğu klasörün id'si (null / yok: kök). */
export interface FileItem {
  id: string;
  name: string;
  /** A folder (it can be opened and dropped on). */
  folder?: boolean | undefined;
  parent?: string | null | undefined;
  /** Bytes. */
  size?: number | undefined;
  /** Last change (a Date, a timestamp or an ISO text). */
  modified?: Date | number | string | undefined;
  /** MIME type (the kind is read from it and the name). */
  type?: string | undefined;
  /** An image address drawn as the tile's thumbnail (grid view). */
  thumb?: string | undefined;
}

/** How the items are ordered (folders always first). @tr Öğelerin sırası (klasörler hep önce). */
export type FileSort = "name" | "size" | "modified" | "kind";

/** Own texts. @tr Kendi metinler. */
export interface FileExplorerLabels {
  root?: string | undefined;
  empty?: string | undefined;
  grid?: string | undefined;
  list?: string | undefined;
  name?: string | undefined;
  size?: string | undefined;
  modified?: string | undefined;
  /** The list's accessible name (default "Files"). */
  label?: string | undefined;
  /** "3 items" / "2 of 5 selected" under the list. */
  count?: ((items: number, selected: number) => string) | undefined;
  /** Shown over the list while files from the system are dragged over it. */
  drop?: string | undefined;
}

export interface FileExplorerProps {
  /** Every file and folder, flat, with parent ids. @tr Tüm dosya ve klasörler, düz bir liste, parent id'leriyle. */
  items: MaybeFn<readonly FileItem[]>;
  /** The open folder's id (null: the root); `bind:folder` keeps it yours. @tr Açık klasörün id'si (null: kök); `bind:folder` sizde tutar. */
  folder?: MaybeFn<string | null | undefined>;
  /** Writes the open folder back (set by `bind:folder`). @tr Açık klasörü geri yazar (`bind:folder` verir). */
  setFolder?: ((id: string | null) => void) | undefined;
  /** "grid" (tiles, default) or "list" (rows with size and date); `bind:view`. @tr "grid" (kutucuklar, varsayılan) ya da "list" (boyut ve tarihli satırlar); `bind:view`. */
  view?: MaybeFn<"grid" | "list" | undefined>;
  /** Writes the view back (set by `bind:view`). @tr Görünümü geri yazar (`bind:view` verir). */
  setView?: ((v: "grid" | "list") => void) | undefined;
  /** Selected ids; `bind:selected`. @tr Seçili id'ler; `bind:selected`. */
  selected?: MaybeFn<readonly string[] | undefined>;
  /** Writes the selection back (set by `bind:selected`). @tr Seçimi geri yazar (`bind:selected` verir). */
  setSelected?: ((ids: readonly string[]) => void) | undefined;
  /** Order: "name" (default), "size", "modified" or "kind"; folders come first. @tr Sıra: "name" (varsayılan), "size", "modified" ya da "kind"; klasörler önce gelir. */
  sort?: MaybeFn<FileSort | undefined>;
  /** A file was opened (double click, Enter); folders open in place. @tr Bir dosya açıldı (çift tıklama, Enter); klasörler yerinde açılır. */
  onOpen?: Handler<[item: FileItem]> | undefined;
  /** Renaming is on (F2, a slow second click on the name): change the name in your data; a rejected promise keeps the editor open with its message. @tr Yeniden adlandırma açık (F2, ada ikinci yavaş tıklama): adı verinizde değiştirin; reddedilen promise düzenleyiciyi mesajıyla açık tutar. */
  onRename?: ((item: FileItem, name: string) => unknown) | undefined;
  /** Dragging is on: move these ids into the folder (null: the root) in your data. @tr Sürükleme açık: bu id'leri verinizde klasöre (null: kök) taşıyın. */
  onMove?: Handler<[ids: string[], folder: string | null]> | undefined;
  /** Delete key on a selection. @tr Bir seçimde Delete tuşu. */
  onDelete?: Handler<[ids: string[]]> | undefined;
  /** Files from the system dropped (or pasted) on the open folder. @tr Sistemden açık klasöre bırakılan (ya da yapıştırılan) dosyalar. */
  onFiles?: Handler<[files: File[], folder: string | null]> | undefined;
  /** The path bar and the view switch (default true). @tr Yol çubuğu ve görünüm anahtarı (varsayılan true). */
  toolbar?: boolean | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: FileExplorerLabels | undefined;
  /** Shown in an empty folder instead of the default. @tr Boş klasörde varsayılanın yerine gösterilir. */
  empty?: unknown;
  /** false / "none": items appear and move without animation (reduced motion does the same). @tr false / "none": öğeler animasyonsuz gelir ve yer değiştirir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const dateOf = (v: FileItem["modified"]): Date | null => (v == null ? null : v instanceof Date ? v : new Date(v));
const time = (v: FileItem["modified"]): number => dateOf(v)?.getTime() ?? 0;

/** Sorts a folder's items: folders first, then by the key (names in the page's language, numbers by value). @tr Bir klasörün öğelerini sıralar: önce klasörler, sonra anahtara göre (adlar sayfanın diline göre, sayılar değere göre). */
export function sortFiles(list: readonly FileItem[], by: FileSort = "name", lang = "en"): FileItem[] {
  const coll = new Intl.Collator(lang, { numeric: true, sensitivity: "base" });
  const name = (a: FileItem, b: FileItem): number => coll.compare(a.name, b.name);
  const cmp: Record<FileSort, (a: FileItem, b: FileItem) => number> = {
    name, size: (a, b) => (b.size ?? 0) - (a.size ?? 0) || name(a, b), modified: (a, b) => time(b.modified) - time(a.modified) || name(a, b),
    kind: (a, b) => fileKind(a).localeCompare(fileKind(b)) || name(a, b),
  };
  return [...list].sort((a, b) => Number(!!b.folder) - Number(!!a.folder) || cmp[by](a, b));
}

/** `<FileExplorer items={$files} bind:folder={$folder} onOpen={open} onRename={rename} onMove={move} />` */
export function FileExplorer(props: FileExplorerProps): Element {
  const L = (): FileExplorerLabels => props.labels ?? {};
  const [folder, setFolder] = model<string | null>(props, null, "folder");
  const [view, setView] = model<"grid" | "list">(props, "grid", "view");
  const [selected, setSelected] = model<readonly string[]>(props, [], "selected");
  const cursor = signal(0), renaming = signal<string | null>(null), dropOn = signal<string | null | undefined>(undefined), sysOver = signal(false);
  const all = computed(() => val(props.items) ?? []);
  const byId = computed(() => new Map(all().map((x) => [x.id, x])));
  const here = computed(() => sortFiles(all().filter((x) => (x.parent ?? null) === folder()), val(props.sort) ?? "name", locale()));
  const path = computed(() => { const out: FileItem[] = []; let id = folder(); const seen = new Set<string>(); while (id != null && !seen.has(id)) { seen.add(id); const f = byId().get(id); if (!f) break; out.unshift(f); id = f.parent ?? null; } return out; });
  const isSel = (id: string): boolean => selected().includes(id);
  let body!: HTMLElement, anchor = -1, columns = 1, lastClick = { id: "", at: 0 };

  const go = (id: string | null): void => { renaming.set(null); setSelected([]); cursor.set(0); anchor = -1; setFolder(id); };
  const open = (item: FileItem): void => { if (item.folder) go(item.id); else props.onOpen?.(item); };
  const focusAt = (i: number): void => { cursor.set(i); (body?.querySelectorAll<HTMLElement>(".m-fx-item")[i])?.focus(); };
  const pick = (i: number, e: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }): void => {
    const list = here(), it = list[i];
    if (!it) return;
    if (e.shiftKey && anchor >= 0) { const [a, b] = anchor < i ? [anchor, i] : [i, anchor]; setSelected(list.slice(a, b + 1).map((x) => x.id)); }
    else if (isMod(e as KeyboardEvent)) { setSelected(isSel(it.id) ? selected().filter((x) => x !== it.id) : [...selected(), it.id]); anchor = i; }
    else { setSelected([it.id]); anchor = i; }
    cursor.set(i);
  };
  // a folder under the pointer that may take these ids (not one of them, not inside one of them)
  const canDrop = (target: string | null, ids: string[]): boolean => {
    for (let id: string | null = target; id != null; id = byId().get(id)?.parent ?? null) if (ids.includes(id)) return false;
    return ids.some((id) => (byId().get(id)?.parent ?? null) !== target);
  };

  const onKey = (e: KeyboardEvent): void => {
    if (renaming() || (e.target as Element).closest?.("input, textarea")) return;
    // the item the key was pressed on (focus), else the cursor
    const from = (e.target as Element).closest?.(".m-fx-item"), at = from ? [...body.querySelectorAll(".m-fx-item")].indexOf(from) : -1;
    const list = here(), i = at >= 0 ? at : Math.min(cursor(), list.length - 1), it = list[i];
    const next = moveCursor({ key: e.key, index: i, count: list.length, columns: view() === "grid" ? columns : 1, ctrl: isMod(e), rtl: isRtl(body) });
    if (next != null && !(e.altKey && e.key === "ArrowUp")) { e.preventDefault(); focusAt(next); if (e.shiftKey) pick(next, e); else if (!isMod(e)) { setSelected(list[next] ? [list[next]!.id] : []); anchor = next; } return; }
    if (e.key === "Enter" && it) { e.preventDefault(); open(it); }
    else if ((e.key === "Backspace" || (e.altKey && e.key === "ArrowUp")) && folder() != null) { e.preventDefault(); const from = folder(); go(byId().get(from as string)?.parent ?? null); queueMicrotask(() => focusAt(Math.max(0, here().findIndex((x) => x.id === from)))); }
    else if (e.key === "F2" && it && props.onRename) { e.preventDefault(); renaming.set(it.id); }
    else if (e.key === " " && it) { e.preventDefault(); pick(i, { ctrlKey: true }); }
    else if (isMod(e) && e.key.toLowerCase() === "a") { e.preventDefault(); setSelected(list.map((x) => x.id)); }
    else if ((e.key === "Delete") && props.onDelete && selected().length) { e.preventDefault(); props.onDelete([...selected()]); }
    else if (e.key === "Escape" && selected().length) { setSelected([]); }
  };

  // one tile or row; drag starts on it, the name renames in place
  const item = (x: () => FileItem, index: () => number): Element => {
    const kind = (): string => fileKind(x());
    const name = (): unknown => props.onRename
      ? h(InlineEdit, {
          class: "m-fx-name", value: live(() => x().name), label: L().name ?? t`Name`, editing: () => renaming() === x().id, editIcon: false, trigger: "dblclick" as const, blur: "save" as const,
          onEditingChange: (on: boolean) => { if (on) renaming.set(x().id); else if (untrack(renaming) === x().id) { renaming.set(null); queueMicrotask(() => focusAt(index())); } },
          onSave: (v: string) => { const n = v.trim(); return n && n !== x().name ? props.onRename?.(x(), n) : undefined; },
          display: (v: string) => h("span", { class: "m-fx-label", title: v }, v),
        })
      : h("span", { class: "m-fx-name m-fx-label", title: () => x().name }, () => x().name);
    const thumb = (): unknown => (x().thumb && view() === "grid" ? h(Picture, { class: "m-fx-thumb", src: x().thumb, alt: "", loading: "lazy", fit: "cover" }) : svgIcon(kindIcon(fileKind(x())), "m-svg m-fx-icon"));
    const el = h("div", {
      class: () => cx("m-fx-item", `is-${kind()}`, isSel(x().id) && "is-selected", dropOn() === x().id && "is-drop", renaming() === x().id && "is-renaming"),
      role: "option", "aria-selected": () => String(isSel(x().id)), tabindex: () => (index() === Math.min(cursor(), here().length - 1) ? "0" : "-1"),
      "data-key": () => x().id, "data-m-drop": () => (x().folder ? x().id : null),
      onPointerDown: (e: PointerEvent) => {
        if ((e.target as Element).closest?.("input")) return;
        if (!isSel(x().id) || isMod(e) || e.shiftKey) pick(index(), e);
      },
      onClick: (e: MouseEvent) => {
        const now = Date.now(), id = x().id;
        // a slow second press on the name of the only selected item renames it (as desktop file managers do)
        if (props.onRename && !isMod(e) && !e.shiftKey && lastClick.id === id && now - lastClick.at > 500 && now - lastClick.at < 1500 && selected().length === 1 && (e.target as Element).closest?.(".m-fx-label")) renaming.set(id);
        lastClick = { id, at: now };
      },
      onDblClick: (e: MouseEvent) => { if (!(e.target as Element).closest?.("input")) { lastClick = { id: "", at: 0 }; open(x()); } },
      onFocus: () => cursor.set(index()),
    },
      h("span", { class: "m-fx-visual", "aria-hidden": "true" }, thumb),
      name,
      () => (view() === "list" ? [
        h("span", { class: "m-fx-size" }, () => (x().folder || x().size == null ? "—" : applyPipe("bytes", x().size))),
        h("span", { class: "m-fx-date" }, () => { const d = dateOf(x().modified); return d ? applyPipe("datetime", d) : "—"; }),
      ] : null)) as HTMLElement;
    if (props.onMove) {
      let ghost: ReturnType<typeof dragGhost> | null = null, ids: string[] = [];
      onCleanup(draggable(el, {
        disabled: () => renaming() != null,
        onStart: (p) => {
          ids = isSel(x().id) ? [...selected()] : [x().id];
          const g = h("div", { class: "m-fx-ghost" }, svgIcon(kindIcon(fileKind(x())), "m-svg m-fx-icon"), h("span", null, ids.length > 1 ? t`${ids.length} items` : x().name)) as HTMLElement;
          ghost = dragGhost(g, { enter: still(props.motion) ? false : undefined });
          ghost.move(p.clientX, p.clientY);
          el.classList.add("is-dragging");
        },
        onMove: (p) => {
          ghost?.move(p.clientX, p.clientY);
          const hit = (globalThis.document.elementFromPoint?.(p.clientX, p.clientY) as Element | null)?.closest?.("[data-m-drop]");
          const target = hit ? (hit.getAttribute("data-m-drop") || null) : undefined;
          dropOn.set(target !== undefined && canDrop(target, ids) ? target : undefined);
        },
        onEnd: (_p, cancelled) => {
          const target = dropOn();
          dropOn.set(undefined);
          el.classList.remove("is-dragging");
          void ghost?.leave([{ opacity: 1 }, { opacity: 0 }]);
          ghost = null;
          if (!cancelled && target !== undefined) { props.onMove?.(ids, target); setSelected([]); }
        },
      }));
    }
    return el;
  };

  body = h("div", {
    class: () => cx("m-fx-body", `is-${view()}`, sysOver() && "is-over"),
    role: "listbox", "aria-multiselectable": "true", "aria-label": () => L().label ?? t`Files`, onKeyDown: onKey,
    onPointerDown: (e: PointerEvent) => { if (e.target === body) setSelected([]); },
  },
    () => (view() === "list" ? h("div", { class: "m-fx-head", "aria-hidden": "true" },
      h("span", { class: "m-fx-visual" }), h("span", null, L().name ?? t`Name`), h("span", { class: "m-fx-size" }, L().size ?? t`Size`), h("span", { class: "m-fx-date" }, L().modified ?? t`Modified`)) : null),
    h(For, { each: here, key: "id", children: (x: () => FileItem, i: () => number) => item(x, i) }),
    () => (here().length ? null : h("div", { class: "m-fx-empty" }, props.empty ?? h(Empty, { size: "sm", title: L().empty ?? t`This folder is empty` }))),
    () => (sysOver() ? h("div", { class: "m-fx-drop", "aria-hidden": "true" }, L().drop ?? t`Drop to add here`) : null)) as HTMLElement;

  // the grid's column count, for the up / down arrows
  observeSize(body, () => {
    const first = body.querySelector<HTMLElement>(".m-fx-item");
    if (!first) return;
    const w = first.offsetWidth || 1;
    columns = Math.max(1, Math.round(body.clientWidth / w));
  });
  effect(() => { if (still(props.motion)) return; onCleanup(animateList(body, { enter: "pop", exit: "fade", stagger: 18, duration: 220 })); });
  if (props.onFiles) onCleanup(dropzone(body, { onFiles: (files) => props.onFiles?.(files, untrack(folder)), onOver: (o) => sysOver.set(o), paste: true }));
  // the cursor stays inside the folder's items when they change
  effect(() => { const n = here().length; if (untrack(cursor) >= n) cursor.set(Math.max(0, n - 1)); });

  const crumbs = (): unknown => h(Breadcrumbs, {
    class: "m-fx-path", label: t`Folder path`,
    items: () => [{ id: "", label: L().root ?? t`All files`, icon: home, onSelect: () => go(null) },
      ...path().map((f, i, a) => ({ id: f.id, label: f.name, onSelect: i === a.length - 1 ? undefined : () => go(f.id) }))],
  });
  const tools = props.toolbar === false ? null : h("div", { class: "m-fx-bar" },
    h("div", { class: () => cx("m-fx-crumbs", dropOn() === null && "is-drop") }, crumbs),
    h(Segmented, { class: "m-fx-views", size: "sm" as const, value: live(view), setValue: (v: unknown) => setView(v === "list" ? "list" : "grid"), label: t`View`,
      options: () => [{ value: "grid", label: "", icon: gridIcon, title: L().grid ?? t`Tiles` }, { value: "list", label: "", icon: listIcon, title: L().list ?? t`List` }] }));
  const count = h("p", { class: "m-fx-count", "aria-live": "polite" }, () => {
    const n = here().length, s = selected().length;
    return L().count?.(n, s) ?? (s ? t`${s} of ${n} selected` : n === 1 ? t`1 item` : t`${n} items`);
  });
  // drop on a crumb (a parent folder): the crumbs carry their ids
  effect(() => { path(); queueMicrotask(() => { const lis = tools?.querySelectorAll<HTMLElement>(".m-fx-crumbs li") ?? []; const ids = [null, ...path().map((f) => f.id)]; lis.forEach((li, i) => { const id = ids[i]; if (i < ids.length - 1) li.setAttribute("data-m-drop", id ?? ""); else li.removeAttribute("data-m-drop"); }); }); });
  return h("div", { class: () => cx("m-fx", val(props.class)) }, tools, body, count) as Element;
}
