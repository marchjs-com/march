// MediaLibrary (march/library): the one library every editor shares — images, videos and
// sounds in a virtual grid, list or masonry wall; folders (drag media onto them), tags, live search, sort, a details
// pane that plays the media, a duplicates finder, drag & drop / paste / button import with progress per tile, delete
// with Undo. openMediaPicker(library, opts) shows it in a dialog (library.pick() loads it from here).
//   <MediaLibrary library={lib} select="multiple" bind:value={$ids} onOpen={(a) => edit(a)} />
//   const [photo] = await openMediaPicker(lib, { kind: "image" });
import "./media-library.css";
import { signal, computed, effect, untrack, batch, onCleanup, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { val, cx, uid, later, setStyle, isRtl, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { createSelection, type SelectionMode } from "../../../core/selection.ts";
import { model, live } from "../../../forms/util.ts";
import { ownPart } from "../../../ui/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { formatCount, formatDuration, errorText } from "../../../ui/format.ts";
import { glyph } from "../../../ui/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { mutate } from "../../../motion/engine/clock.ts";
import { moveCursor } from "../../../behaviors/list-nav/index.ts";
import { pointerDrag } from "../../../behaviors/drag/index.ts";
import { dragGhost, type DragGhost } from "../../../behaviors/drag/ghost.ts";
import { dropzone, accepts } from "../../../behaviors/dropzone/index.ts";
import { mediaLibrary } from "../../../media-lib/index.ts";
import type { MediaAsset, MediaKind, MediaLibrary as Library, PickOptions } from "../../../media-lib/types.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { Menu, type MenuItem } from "../../actions/menu/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { TreeView, type TreeViewNode, type DropPosition } from "../../data/tree-view/index.ts";
import { VirtualList, type VirtualListApi } from "../../data/virtual-list/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { OverflowText } from "../../typography/overflow-text/index.ts";
import { Media, openMedia } from "../../media/media/index.ts";
import { openDialog, prompt, confirm } from "../../overlays/dialog/index.ts";
import { toast } from "../../overlays/toast/index.ts";
import { image as imageIcon } from "../../../icons/glyphs/image.ts";
import { film } from "../../../icons/glyphs/film.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { star as starIcon } from "../../../icons/glyphs/star.ts";
import { starFilled } from "../../../icons/glyphs/starFilled.ts";
import { check } from "../../../icons/glyphs/check.ts";
import { folder as folderIcon } from "../../../icons/glyphs/folder.ts";
import { layers } from "../../../icons/glyphs/layers.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { edit } from "../../../icons/glyphs/edit.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import { download } from "../../../icons/glyphs/download.ts";
import { tag as tagIcon } from "../../../icons/glyphs/tag.ts";
import { upload } from "../../../icons/glyphs/upload.ts";
import { grid as gridIcon } from "../../../icons/glyphs/grid.ts";
import { list as listIcon } from "../../../icons/glyphs/list.ts";
import { columns } from "../../../icons/glyphs/columns.ts";
import { copy } from "../../../icons/glyphs/copy.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { MediaAsset, MediaKind, PickOptions };

/** What the media can be sorted by. */
export type MediaSortKey = "name" | "date" | "size" | "duration" | "kind";
/** How the media are laid out. */
export type MediaView = "grid" | "list" | "masonry";
/** The built-in actions on selected media. */
export type MediaActionId = "rename" | "tag" | "move" | "delete" | "download" | "star";

/** An action on the selected media (a built-in replaced, or your own). */
export interface MediaLibraryAction {
  /** A built-in id replaces that action (the Delete key, F2 and the tile star then run yours). */
  id: string;
  label: MaybeFn<string>;
  icon?: IconProp;
  danger?: boolean | undefined;
  /** Shown only while it returns true. */
  when?: ((assets: MediaAsset[]) => boolean) | undefined;
  run(assets: MediaAsset[], library: Library): unknown;
}

/** One replaceable animation: gets the element, returns what play() returns (or nothing). */
export type MediaAnimation = (el: HTMLElement, opts: { index: number; dx: number; dy: number; on: boolean }) => Played | void;
/** Each animation by name: a function replaces it, false turns it off. */
export interface MediaLibraryMotion {
  /** Tiles come in, one after the other (first show, imports, filter results). */
  enter?: MediaAnimation | false | undefined;
  /** Tiles glide to their new place when sorting, filtering or the view changes (FLIP). */
  move?: MediaAnimation | false | undefined;
  /** The check mark pops when a tile is selected. */
  select?: MediaAnimation | false | undefined;
  /** The drop overlay breathes while files are dragged over (`on` false: stop). */
  drop?: MediaAnimation | false | undefined;
  /** A deleted tile collapses. */
  remove?: MediaAnimation | false | undefined;
}

type Txt = string | undefined;
/** Own texts; each falls back to the built-in (translated) one. */
export interface MediaLibraryLabels {
  library?: Txt; toolbar?: Txt; search?: Txt; all?: Txt; images?: Txt; videos?: Txt; sounds?: Txt; kind?: Txt;
  sort?: Txt; name?: Txt; date?: Txt; size?: Txt; duration?: Txt; ascending?: Txt; descending?: Txt;
  view?: Txt; grid?: Txt; list?: Txt; masonry?: Txt; import?: Txt;
  folders?: Txt; allMedia?: Txt; newFolder?: Txt; renameFolder?: Txt; deleteFolder?: Txt; folderName?: Txt;
  deleteFolderConfirm?: ((name: string) => string) | undefined;
  tags?: Txt; starred?: Txt; clearFilters?: Txt;
  /** The live count: "12 items, 3 selected". */
  count?: ((items: number, selected: number) => string) | undefined;
  duplicates?: Txt; keepBest?: Txt; cleanAll?: Txt; noDuplicates?: Txt; noDuplicatesHint?: Txt; best?: Txt;
  details?: Txt; noSelection?: Txt; type?: Txt; dimensions?: Txt; added?: Txt; folder?: Txt; source?: Txt; license?: Txt;
  remixOf?: ((from: string) => string) | undefined; addTag?: Txt;
  rename?: Txt; tag?: Txt; move?: Txt; delete?: Txt; download?: Txt; star?: Txt; unstar?: Txt; clearSelection?: Txt; selection?: Txt;
  tagPrompt?: Txt; deleted?: ((n: number) => string) | undefined; undo?: Txt; moved?: ((n: number, folder: string) => string) | undefined;
  drop?: Txt; dropHint?: Txt; processing?: ((name: string) => string) | undefined;
  empty?: Txt; emptyHint?: Txt; noMatch?: Txt; noMatchHint?: Txt; loading?: Txt;
  /** The picker dialog. */
  choose?: Txt; cancel?: Txt; pickerTitle?: Txt;
}

export interface MediaLibraryProps {
  /** The library to show (default: the app's shared `mediaLibrary()`). @tr Gösterilecek kitaplık (varsayılan: uygulamanın ortak `mediaLibrary()`'si). */
  library?: Library | undefined;
  /** Only these kinds; a list keeps the kind switch to them. @tr Yalnız bu türler; bir liste tür seçiciyi onlarla sınırlar. */
  kind?: MaybeFn<MediaKind | readonly MediaKind[] | undefined>;
  /** grid (default), list or masonry. @tr grid (varsayılan), list ya da masonry. */
  view?: MaybeFn<MediaView | undefined>;
  /** Tile size: sm, md (default), lg or a width in px. @tr Karo boyutu: sm, md (varsayılan), lg ya da px cinsinden genişlik. */
  size?: MaybeFn<"sm" | "md" | "lg" | number | undefined>;
  /** none, single or multiple (default). @tr none, single ya da multiple (varsayılan). */
  select?: MaybeFn<SelectionMode | undefined>;
  /** The selected ids (`bind:value`). @tr Seçili kimlikler (`bind:value`). */
  value?: string[] | Signal<string[]> | null | undefined;
  /** Writes the selection back (set by `bind:value`). @tr Seçimi geri yazar (`bind:value` bunu verir). */
  setValue?: ((ids: string[]) => void) | undefined;
  /** Called with the selected ids on every change. @tr Her değişiklikte seçili kimliklerle çağrılır. */
  onChange?: Handler<[ids: string[]]> | undefined;
  /** Enter or double click on an item (default: a preview dialog). @tr Bir öğede Enter ya da çift tık (varsayılan: önizleme penceresi). */
  onOpen?: Handler<[asset: MediaAsset]> | undefined;
  /** Called with the selected assets when the selection changes. @tr Seçim değişince seçili ögelerle çağrılır. */
  onPick?: Handler<[assets: MediaAsset[]]> | undefined;
  /** Called with the assets an import added. @tr Bir içe aktarmanın eklediği ögelerle çağrılır. */
  onImport?: Handler<[assets: MediaAsset[]]> | undefined;
  /** The folder sidebar (default true); a path opens that folder. @tr Klasör kenar çubuğu (varsayılan true); bir yol o klasörü açar. */
  folders?: MaybeFn<boolean | string | undefined>;
  /** The tag chip row (default true); a list starts with those tags as the filter. @tr Etiket çipleri satırı (varsayılan true); bir liste o etiketlerle süzerek başlar. */
  tags?: MaybeFn<boolean | readonly string[] | undefined>;
  /** The search box (default true); a text starts searching for it. @tr Arama kutusu (varsayılan true); bir metin onu arayarak başlar. */
  search?: MaybeFn<boolean | string | undefined>;
  /** Sort by name, date (default), size, duration or kind; false hides the sort menu. @tr Ad, tarih (varsayılan), boyut, süre ya da türe göre sırala; false sıralama menüsünü gizler. */
  sort?: MaybeFn<MediaSortKey | false | undefined>;
  /** asc or desc (default: desc for date / size / duration, asc otherwise). @tr asc ya da desc (varsayılan: tarih / boyut / sürede desc, diğerlerinde asc). */
  order?: MaybeFn<"asc" | "desc" | undefined>;
  /** The duplicates finder button and panel (default true). @tr Kopya bulucu düğmesi ve paneli (varsayılan true). */
  duplicates?: MaybeFn<boolean | undefined>;
  /** The details side pane (default true). @tr Ayrıntılar yan paneli (varsayılan true). */
  details?: MaybeFn<boolean | undefined>;
  /** Import by drop, paste and the button (default true). @tr Bırakma, yapıştırma ve düğmeyle içe aktarma (varsayılan true). */
  import?: MaybeFn<boolean | undefined>;
  /** File types taken (default "image/*,video/*,audio/*"). @tr Kabul edilen dosya türleri (varsayılan "image/*,video/*,audio/*"). */
  accept?: MaybeFn<string | undefined>;
  /** Actions on the selection: true (default: all), false, or the ones to keep in order; an object adds one or replaces a built-in by id. @tr Seçim üzerindeki eylemler: true (varsayılan: hepsi), false ya da sırasıyla tutulacaklar; bir nesne eylem ekler ya da kimliğiyle yerleşik olanın yerine geçer. */
  actions?: boolean | readonly (MediaActionId | MediaLibraryAction)[] | undefined;
  /** What an empty library shows: a node, text, `() => node`, or false for nothing. @tr Boş kitaplığın gösterdiği: düğüm, metin, `() => node` ya da hiçbir şey için false. */
  empty?: unknown;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: MediaLibraryLabels | undefined;
  /** Motion: false / "none" turns it off; an object replaces or turns off each animation (enter, move, select, drop, remove). @tr Hareket: false / "none" kapatır; bir nesne her animasyonu değiştirir ya da kapatır (enter, move, select, drop, remove). */
  motion?: MaybeFn<boolean | "none" | MediaLibraryMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

// ------------------------------------------------------------------ constants and small helpers
const KINDS: readonly MediaKind[] = ["image", "video", "audio"];
const KIND_ICON = { image: imageIcon, video: film, audio: music } as const;
const TILE: Record<string, number> = { sm: 116, md: 164, lg: 232 };
const GAP = 12;
const UNDO_MS = 6000;
const ACTION_ORDER: readonly MediaActionId[] = ["star", "rename", "tag", "move", "download", "delete"];
const ACCEPT = "image/*,video/*,audio/*";
const parentOf = (p: string): string => p.slice(0, p.lastIndexOf("/")) || "/";
const baseOf = (p: string): string => p.slice(p.lastIndexOf("/") + 1);
const join = (dir: string, name: string): string => `${dir === "/" ? "" : dir}/${name.replace(/\//g, " ").trim()}`;
const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
const bytes = (n: number): string => applyPipe("bytes", n);
const kindOfFile = (f: File): MediaKind => (f.type.startsWith("video/") ? "video" : f.type.startsWith("audio/") ? "audio" : "image");
const arr = <T>(list: ArrayLike<T> | Iterable<T>): T[] => Array.from(list as ArrayLike<T>);

// the default animations (each one replaceable through `motion`)
const enterTile: MediaAnimation = (el, { index }) => play(el, [{ opacity: 0, transform: "translateY(14px) scale(.94)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: Math.min(index, 18) * 26, easing: "expo" });
const glide: MediaAnimation = (el, { dx, dy }) => play(el, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 420, easing: "expo" });
const pop: MediaAnimation = (el) => play(el, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1.22)", offset: 0.6 }, { opacity: 1, transform: "scale(1)" }], { duration: 340, easing: "out" });
const breathe: MediaAnimation = (el, { on }) => (on ? play(el, [{ transform: "scale(1)", opacity: 0.88 }, { transform: "scale(1.035)", opacity: 1 }, { transform: "scale(1)", opacity: 0.88 }], { duration: 1800, iterations: Infinity, easing: "in-out" }) : undefined);
const collapse: MediaAnimation = (el) => play(el, [{ opacity: 1, transform: "none", filter: "blur(0px)" }, { opacity: 0, transform: "scale(.55)", filter: "blur(4px)" }], { duration: 220, easing: "in", fill: "forwards" });
const ANIM: Required<{ [K in keyof MediaLibraryMotion]: MediaAnimation }> = { enter: enterTile, move: glide, select: pop, drop: breathe, remove: collapse };

interface Pending { key: string; name: string; kind: MediaKind; preview: string | null; error: Signal<string | null> }

/** The media library: `<MediaLibrary library={lib} select="multiple" bind:value={$ids} onOpen={edit} />`. */
export function MediaLibrary(props: MediaLibraryProps): Element {
  const lib = props.library ?? mediaLibrary();
  const id = uid("m-ml");
  const L = (): MediaLibraryLabels => props.labels ?? {};
  const [getValue, setValue] = model<string[]>(props, []);

  // ------------------------------------------------------------------ state
  const initial = <T>(p: unknown, pick: (v: unknown) => T | undefined, d: T): T => pick(untrack(() => val(p as MaybeFn<unknown>))) ?? d;
  const query = signal(initial(props.search, (v) => (typeof v === "string" ? v : undefined), ""));
  const kindF = signal<"all" | MediaKind>("all");
  const folder = signal(initial(props.folders, (v) => (typeof v === "string" ? v : undefined), "/"));
  const activeTags = signal<readonly string[]>(initial(props.tags, (v) => (Array.isArray(v) ? v as readonly string[] : undefined), []));
  const starredOnly = signal(false);
  const natural = (k: MediaSortKey): "asc" | "desc" => (k === "name" || k === "kind" ? "asc" : "desc");
  const sortKey = signal<MediaSortKey>("date");
  const order = signal<"asc" | "desc">("desc");
  const view = signal<MediaView>("grid");
  const cursorId = signal<string | null>(null);
  const renaming = signal<string | null>(null);
  const pendingDel = signal<ReadonlySet<string>>(new Set());
  const importing = signal<Pending[]>([]);
  const dupOpen = signal(false);
  const over = signal(false);
  const dragging = signal<ReadonlySet<string>>(new Set());
  const width = signal(0);
  // props that may change while shown: they reset the matching state
  effect(() => { const s = val(props.sort); untrack(() => { if (s) { sortKey.set(s); order.set(val(props.order) ?? natural(s)); } else if (val(props.order)) order.set(val(props.order)!); }); });
  effect(() => { const v = val(props.view); if (v) untrack(() => view.set(v)); });
  effect(() => { val(props.kind); untrack(() => kindF.set("all")); });

  const selectMode = (): SelectionMode => val(props.select) ?? "multiple";
  const on = (p: MaybeFn<unknown>): boolean => val(p) !== false;
  const allowed = (): readonly MediaKind[] => { const k = val(props.kind); return k == null ? KINDS : typeof k === "string" ? [k as MediaKind] : (k as readonly MediaKind[]); };
  const accept = (): string => val(props.accept) ?? ACCEPT;
  const tileW = (): number => { const s = val(props.size) ?? "md"; return typeof s === "number" ? s : TILE[s] ?? TILE["md"]!; };

  // ------------------------------------------------------------------ what is shown
  const byId = computed(() => new Map(lib.items().map((a) => [a.id, a])));
  const visible = computed((): MediaAsset[] => {
    const all = lib.items(), q = query().trim(), gone = pendingDel(), tags = activeTags();
    const kinds = kindF() === "all" ? allowed() : [kindF() as MediaKind];
    const f = { kind: kinds, deep: true, ...(folder() !== "/" ? { folder: folder() } : {}), ...(tags.length ? { tags } : {}), ...(starredOnly() ? { starred: true } : {}) };
    void all;
    const found = lib.search(q, f).filter((a) => !gone.has(a.id));
    if (q) return found; // best match first
    const dir = order() === "asc" ? 1 : -1, k = sortKey(), loc = locale();
    const byName = (a: MediaAsset, b: MediaAsset): number => a.name.localeCompare(b.name, loc, { numeric: true, sensitivity: "base" });
    const cmp: Record<MediaSortKey, (a: MediaAsset, b: MediaAsset) => number> = {
      name: byName, date: (a, b) => a.created - b.created, size: (a, b) => a.size - b.size,
      duration: (a, b) => (a.duration ?? 0) - (b.duration ?? 0), kind: (a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || byName(a, b),
    };
    return [...found].sort((a, b) => cmp[k](a, b) * dir || byName(a, b));
  });
  const indexOf = computed(() => new Map(visible().map((a, i) => [a.id, i])));
  const cols = computed(() => {
    if (view() === "list") return 1;
    const w = width() || 4 * (tileW() + GAP);
    return Math.max(1, Math.floor((w + GAP) / (tileW() + GAP)));
  });
  const cursorIndex = (): number => { const c = cursorId(); const i = c == null ? -1 : indexOf().get(c) ?? -1; return i; };
  const sel = createSelection<string>({
    items: () => visible().map((a) => a.id), mode: selectMode, initial: untrack(getValue),
    onChange: (ids) => { if (!sameIds(ids, untrack(getValue))) setValue(ids); props.onPick?.(ids.map((k) => untrack(byId).get(k)).filter((a): a is MediaAsset => !!a)); },
  });
  // bind:value from outside → the selection
  effect(() => { const v = getValue() ?? []; untrack(() => { if (!sameIds(v, sel.keys())) sel.set(v); }); });
  // the cursor stays on a shown item (the first one by default)
  effect(() => { const list = visible(); untrack(() => { const c = cursorId(); if (!list.length) { if (c) cursorId.set(null); } else if (c == null || !indexOf().has(c)) cursorId.set(list[0]!.id); }); });
  const assetsOf = (ids: readonly string[]): MediaAsset[] => ids.map((k) => byId.peek().get(k)).filter((a): a is MediaAsset => !!a);
  /** What an action or a key works on: the selection, else the item under the cursor. */
  const targets = (): string[] => { const s = sel.keys(); if (s.length) return s; const c = cursorId.peek(); return c ? [c] : []; };

  // ------------------------------------------------------------------ motion
  const moving = (): boolean => !still(props.motion as MaybeFn<unknown>);
  const anim = (k: keyof MediaLibraryMotion): MediaAnimation | null => {
    if (!moving()) return null;
    const m = val(props.motion), own = m && typeof m === "object" ? m[k] : undefined;
    return own === false ? null : own ?? ANIM[k];
  };
  let root!: HTMLElement, gridWrap!: HTMLElement, side: HTMLElement | null = null;
  const tileEls = (): HTMLElement[] => (gridWrap ? arr(gridWrap.querySelectorAll<HTMLElement>(".m-ml-tile[data-id]")) : []);
  const tileEl = (key: string): HTMLElement | undefined => tileEls().find((x) => x.dataset["id"] === key);
  // entering tiles: on the first show, after an import, and those a filter brings in
  let enterUntil = Date.now() + 900, enterN = 0, firstRects: Map<string, DOMRect> | null = null;
  const openEnter = (ms = 900): void => { enterUntil = Date.now() + ms; };
  const tileBorn = (el: HTMLElement, key: string): void => {
    const a = anim("enter");
    if (!a) return;
    const fresh = Date.now() < enterUntil, filtered = !!firstRects && !firstRects.has(key);
    if (!fresh && !filtered) return;
    if (!enterN) queueMicrotask(() => { enterN = 0; });
    a(el, { index: enterN++, dx: 0, dy: 0, on: true });
  };
  // FLIP: where the tiles were before the shown list changed, then glide them from there once drawn
  const runFlip = (): void => {
    const first = firstRects;
    firstRects = null;
    const a = anim("move");
    if (!first || !a) return;
    for (const el of tileEls()) {
      const was = first.get(el.dataset["id"] ?? "");
      if (!was) continue;
      const now = el.getBoundingClientRect(), dx = was.left - now.left, dy = was.top - now.top;
      if ((dx || dy) && Math.abs(dy) < 2400) a(el, { index: 0, dx, dy, on: true });
    }
  };
  let flipReady = false;
  effect(() => {
    visible(); view(); cols();
    if (!flipReady) { flipReady = true; return; }
    untrack(() => {
      if (!anim("move") || firstRects) return;
      firstRects = new Map(tileEls().map((el) => [el.dataset["id"] ?? "", el.getBoundingClientRect()]));
      mutate(runFlip);
    });
  });

  // ------------------------------------------------------------------ actions
  const commits = new Map<string, () => void>();
  onCleanup(() => { for (const c of [...commits.values()]) c(); });
  const removeAssets = (ids: readonly string[]): void => {
    const list = ids.filter((k) => !pendingDel.peek().has(k));
    if (!list.length) return;
    const n = list.length, key = uid("del");
    const hide = (): void => batch(() => {
      pendingDel.set(new Set([...pendingDel.peek(), ...list]));
      const keep = sel.keys().filter((k) => !list.includes(k));
      if (keep.length !== sel.size()) sel.set(keep);
    });
    const rm = anim("remove"), els = list.map(tileEl).filter((x): x is HTMLElement => !!x);
    if (rm && els.length) void Promise.all(els.map((el, i) => rm(el, { index: i, dx: 0, dy: 0, on: true })?.finished)).then(hide); else hide();
    const unhide = (): void => { const s = new Set(pendingDel.peek()); for (const k of list) s.delete(k); pendingDel.set(s); };
    const commit = (): void => { commits.delete(key); clearTimeout(timer); void lib.remove(list).finally(unhide); };
    const timer = later(commit, UNDO_MS);
    commits.set(key, commit);
    toast(L().deleted?.(n) ?? t("{n, plural, one {# item deleted} other {# items deleted}}", { n }), {
      timeout: UNDO_MS, action: { label: () => L().undo ?? t`Undo`, run: () => { if (!commits.delete(key)) return; clearTimeout(timer); openEnter(); unhide(); } },
    });
  };
  const moveAssets = async (ids: readonly string[], to: string): Promise<void> => {
    const list = ids.filter((k) => byId.peek().get(k)?.folder !== to);
    if (!list.length) return;
    await lib.move(list, to);
    const name = to === "/" ? L().allMedia ?? t`All media` : baseOf(to);
    toast(L().moved?.(list.length, name) ?? t("{n, plural, one {Moved # item to {f}} other {Moved # items to {f}}}", { n: list.length, f: name }), { kind: "success" });
  };
  const toggleStar = (ids: readonly string[]): void => {
    const list = assetsOf(ids), on = !list.every((a) => a.starred);
    for (const a of list) void lib.update(a.id, { starred: on });
  };
  const downloadAssets = async (ids: readonly string[]): Promise<void> => {
    for (const a of assetsOf(ids)) {
      const b = await lib.blob(a.id);
      if (!b || typeof URL === "undefined" || !URL.createObjectURL) continue;
      const u = URL.createObjectURL(b);
      (h("a", { href: u, download: a.name }) as HTMLAnchorElement).click();
      later(() => URL.revokeObjectURL(u), 4000);
    }
  };
  const tagAssets = async (ids: readonly string[]): Promise<void> => {
    const list = assetsOf(ids);
    if (!list.length) return;
    const common = list[0]!.tags.filter((x) => list.every((a) => a.tags.includes(x)));
    const v = await prompt({ title: L().tag ?? t`Tag`, label: L().tagPrompt ?? t`Tags, separated by commas`, value: common.join(", ") });
    if (v == null) return;
    const next = v.split(",").map((x) => x.trim()).filter(Boolean);
    await lib.tag(list.map((a) => a.id), next, common.filter((x) => !next.includes(x)));
  };
  const askFolder = async (ids: readonly string[]): Promise<void> => {
    const v = await prompt({ title: L().move ?? t`Move to`, label: L().folder ?? t`Folder`, value: folder.peek() });
    if (v != null) await moveAssets(ids, v.startsWith("/") ? v : `/${v}`);
  };
  const startRename = (key: string): void => { if (byId.peek().has(key)) renaming.set(key); };
  const BUILT: Record<MediaActionId, MediaLibraryAction> = {
    star: { id: "star", label: () => (assetsOf(targets()).every((a) => a.starred) ? L().unstar ?? t`Unstar` : L().star ?? t`Star`), icon: starIcon, run: (as) => toggleStar(as.map((a) => a.id)) },
    rename: { id: "rename", label: () => L().rename ?? t`Rename`, icon: edit, when: (as) => as.length === 1, run: (as) => { if (as[0]) startRename(as[0].id); } },
    tag: { id: "tag", label: () => L().tag ?? t`Tag`, icon: tagIcon, run: (as) => tagAssets(as.map((a) => a.id)) },
    move: { id: "move", label: () => L().move ?? t`Move to`, icon: folderIcon, run: (as) => askFolder(as.map((a) => a.id)) },
    download: { id: "download", label: () => L().download ?? t`Download`, icon: download, run: (as) => downloadAssets(as.map((a) => a.id)) },
    delete: { id: "delete", label: () => L().delete ?? t`Delete`, icon: trash, danger: true, run: (as) => removeAssets(as.map((a) => a.id)) },
  };
  const actionList = (): MediaLibraryAction[] => {
    const a = props.actions;
    if (a === false) return [];
    const list = a == null || a === true ? ACTION_ORDER : a;
    return list.map((x) => (typeof x === "string" ? BUILT[x as MediaActionId] : x)).filter((x): x is MediaLibraryAction => !!x);
  };
  const action = (key: string): MediaLibraryAction | undefined => actionList().find((x) => x.id === key);
  const runAction = (key: string, ids: readonly string[] = targets()): void => {
    const a = action(key), list = assetsOf(ids);
    if (a && list.length && (a.when?.(list) ?? true)) void a.run(list, lib);
  };
  const openAsset = async (key: string): Promise<void> => {
    const a = byId.peek().get(key);
    if (!a) return;
    if (props.onOpen) { props.onOpen(a); return; }
    const u = await lib.url(key);
    if (u) void openMedia(u, { title: a.name, kind: a.kind, alt: a.name, ...(a.thumb ? { poster: a.thumb } : {}), autoplay: a.kind !== "image" });
  };

  // ------------------------------------------------------------------ import: button, drop, paste
  const fileInput = h("input", {
    type: "file", class: "m-sr-only", tabindex: "-1", "aria-hidden": "true", multiple: true, accept: () => accept(),
    onChange: (e: Event) => { const el = e.target as HTMLInputElement; void importFiles(arr(el.files ?? [])); el.value = ""; },
  }) as HTMLInputElement;
  const importFiles = async (files: File[]): Promise<void> => {
    if (!on(props.import)) return;
    const ok = files.filter((f) => accepts(f, accept()));
    for (const f of files) if (!ok.includes(f)) toast(t`${f.name}: this file type is not allowed`, { kind: "warn" });
    if (!ok.length) return;
    const canUrl = typeof URL !== "undefined" && !!URL.createObjectURL;
    const added: MediaAsset[] = [];
    await Promise.all(ok.map(async (file) => {
      const p: Pending = { key: uid("imp"), name: file.name, kind: kindOfFile(file), preview: canUrl && file.type.startsWith("image/") ? URL.createObjectURL(file) : null, error: signal<string | null>(null) };
      importing.set([...importing.peek(), p]);
      try {
        const a = await lib.add(file, { folder: folder.peek(), ...(activeTags.peek().length ? { tags: [...activeTags.peek()] } : {}) });
        openEnter(700);
        added.push(a);
      } catch (e) {
        p.error.set(errorText(e));
        toast(t`${file.name} could not be added: ${errorText(e)}`, { kind: "danger" });
      } finally {
        importing.set(importing.peek().filter((x) => x !== p));
        if (p.preview) URL.revokeObjectURL(p.preview);
      }
    }));
    if (added.length) props.onImport?.(added);
  };
  const pendingTile = (p: Pending): unknown => h("div", { class: "m-ml-pending", role: "status" },
    h("div", { class: "m-ml-thumb" }, p.preview ? h("img", { class: "m-ml-img", src: p.preview, alt: "" }) : h("span", { class: "m-ml-ph" }, glyph(KIND_ICON[p.kind]))),
    h(Progress, { class: "m-ml-pending-bar", size: "sm", label: L().processing?.(p.name) ?? t`Processing ${p.name}` }),
    h("span", { class: "m-ml-pending-name" }, p.name));
  const pendingStrip = (): unknown => (importing().length ? h("div", { class: "m-ml-pendings" }, importing().map(pendingTile)) : null);

  // ------------------------------------------------------------------ drag media onto a folder
  let dragEnded = false;
  const onTilePress = (e: PointerEvent, key: string): void => {
    if ((e.pointerType === "mouse" && e.button !== 0) || !on(props.folders) || renaming.peek() === key) return;
    if ((e.target as Element).closest("input, .m-ml-check, .m-ml-star")) return;
    let ids: string[] = [], ghost: DragGhost | null = null, target: HTMLElement | null = null;
    pointerDrag(e, {
      threshold: 6, hold: e.pointerType === "touch" ? 380 : 0,
      onStart: () => {
        ids = sel.has(key) ? sel.keys() : [key];
        dragging.set(new Set(ids));
        const thumbs = assetsOf(ids).slice(0, 3);
        ghost = dragGhost(h("div", { class: "m-ml-ghost" },
          thumbs.map((a, i) => h("span", { class: "m-ml-ghost-card", "data-n": String(i) }, a.thumb ? h("img", { src: a.thumb, alt: "" }) : glyph(KIND_ICON[a.kind]))),
          ids.length > 1 ? h(Badge, { class: "m-ml-ghost-count", tone: "primary", count: ids.length }) : null) as HTMLElement,
        { offset: { x: 14, y: 12 }, motion: props.motion as MaybeFn<unknown> });
      },
      onMove: (p) => {
        ghost?.move(p.clientX, p.clientY);
        const hit = (root.ownerDocument.elementFromPoint?.(p.clientX, p.clientY) ?? null)?.closest?.<HTMLElement>(".m-tv-row[data-id]") ?? null;
        const next = hit && side?.contains(hit) ? hit : null;
        if (next !== target) { target?.classList.remove("m-ml-drop-target"); next?.classList.add("m-ml-drop-target"); target = next; }
      },
      onEnd: (_p, cancelled) => {
        dragEnded = true;
        later(() => { dragEnded = false; }, 0);
        target?.classList.remove("m-ml-drop-target");
        dragging.set(new Set());
        const to = target?.dataset["id"];
        void ghost?.leave(cancelled || !to ? [{ opacity: 1 }, { opacity: 0, transform: "scale(.8)" }] : [{ opacity: 1 }, { opacity: 0, transform: "scale(.4)" }], { duration: 180 });
        if (!cancelled && to) void moveAssets(ids, to);
      },
    });
  };

  // ------------------------------------------------------------------ a tile (grid, masonry) or a row (list)
  const describe = (a: MediaAsset): string => {
    const k = a.kind === "image" ? t`image` : a.kind === "video" ? t`video` : t`sound`;
    return [a.name, k, a.width && a.height ? `${a.width} × ${a.height}` : null, a.duration != null && a.kind !== "image" ? formatDuration(a.duration * 1000) : null].filter(Boolean).join(", ");
  };
  const metaLine = (a: MediaAsset): string => [a.duration != null && a.kind !== "image" ? formatDuration(a.duration * 1000) : null, a.width && a.height ? `${a.width}×${a.height}` : null, bytes(a.size)].filter(Boolean).join(" · ");
  const renameBox = (a: MediaAsset): unknown => {
    const draft = signal(a.name);
    let done = false;
    const finish = (save: boolean): void => {
      if (done) return;
      done = true;
      const v = draft.peek().trim();
      if (save && v && v !== a.name) void lib.update(a.id, { name: v });
      renaming.set(null);
      queueMicrotask(() => tileEl(a.id)?.focus({ preventScroll: true }));
    };
    return h(TextInput, {
      class: "m-ml-rename", value: draft, "aria-label": L().rename ?? t`Rename`,
      ref: (el: HTMLInputElement) => queueMicrotask(() => { el.focus(); const dot = el.value.lastIndexOf("."); el.setSelectionRange?.(0, dot > 0 ? dot : el.value.length); }),
      onKeyDown: (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); finish(true); } else if (e.key === "Escape") { e.preventDefault(); finish(false); } },
      onBlur: () => finish(true),
    });
  };
  const tile = (a: () => MediaAsset, index: () => number, mode: MediaView): HTMLElement => {
    const key = untrack(a).id;
    const isSel = (): boolean => sel.has(key);
    const kindGlyph = (): SVGSVGElement => glyph(KIND_ICON[a().kind]);
    const thumb = h("div", { class: "m-ml-thumb" },
      () => (a().thumb ? h("img", { class: "m-ml-img", src: a().thumb, alt: "", loading: "lazy", decoding: "async", draggable: "false" }) : h("span", { class: "m-ml-ph" }, kindGlyph())),
      h("span", { class: "m-ml-kind", "aria-hidden": "true" }, kindGlyph),
      () => (a().duration != null && a().kind !== "image" ? h(Badge, { class: "m-ml-dur" }, formatDuration(a().duration! * 1000)) : null),
      () => (action("star") ? h("span", { class: "m-ml-star", "aria-hidden": "true", onClick: (e: MouseEvent) => { e.stopPropagation(); runAction("star", [key]); } }, glyph(a().starred ? starFilled : starIcon)) : null),
      () => (selectMode() === "multiple" ? h("span", { class: "m-ml-check", "aria-hidden": "true" }, glyph(check)) : null)) as HTMLElement;
    if (mode === "masonry") effect(() => { const x = a(); setStyle(thumb, { "aspect-ratio": x.width && x.height ? `${x.width} / ${x.height}` : x.kind === "audio" ? "16 / 9" : null }); });
    const caption = h("div", { class: "m-ml-cap" },
      () => (renaming() === key ? untrack(() => renameBox(a())) : h(OverflowText, { class: "m-ml-name", text: () => a().name })),
      h("span", { class: "m-ml-meta" }, () => metaLine(a())),
      mode === "list" ? h("span", { class: "m-ml-when" }, () => applyPipe("date", a().created)) : null,
      mode === "list" && on(props.folders) ? h("span", { class: "m-ml-where" }, () => (a().folder === "/" ? "" : a().folder)) : null);
    const el = h("div", {
      class: () => cx("m-ml-tile", `m-ml-tile-${a().kind}`, isSel() && "is-selected", cursorId() === key && "is-cursor", dragging().has(key) && "is-dragging", a().starred && "is-starred"),
      role: mode === "grid" ? "gridcell" : "option", tabindex: () => (cursorId() === key ? "0" : "-1"),
      "aria-selected": () => (selectMode() === "none" ? null : String(isSel())), "aria-label": () => describe(a()),
      "aria-posinset": mode === "grid" ? null : () => String(index() + 1), "aria-setsize": mode === "grid" ? null : () => String(visible().length),
      "data-id": key, "data-i": () => String(index()),
      onClick: (e: MouseEvent) => onTileClick(e, key), onDblClick: () => { void openAsset(key); },
      onPointerDown: (e: PointerEvent) => onTilePress(e, key),
      onFocusIn: (e: FocusEvent) => { if (e.target === el && cursorId.peek() !== key) cursorId.set(key); },
    }, thumb, caption) as HTMLElement;
    // the check mark pops when the tile becomes selected
    let was = untrack(isSel);
    effect(() => { const s = isSel(); if (s && !was) { const c = el.querySelector<HTMLElement>(".m-ml-check"), f = anim("select"); if (c && f) f(c, { index: 0, dx: 0, dy: 0, on: true }); } was = s; });
    tileBorn(el, key);
    return el;
  };
  const onTileClick = (e: MouseEvent, key: string): void => {
    if (dragEnded || renaming.peek() === key) return;
    cursorId.set(key);
    const m = selectMode();
    if (m === "multiple" && (e.target as Element).closest(".m-ml-check")) sel.toggle(key);
    else if (m !== "none") sel.pick(key, e);
    tileEl(key)?.focus({ preventScroll: true });
  };

  // ------------------------------------------------------------------ the views and their keys
  let vapi: VirtualListApi | null = null;
  const focusItem = (i: number): void => {
    const list = visible.peek(), a = list[i];
    if (!a) return;
    cursorId.set(a.id);
    vapi?.scrollToIndex(view.peek() === "list" ? i : Math.floor(i / cols.peek()));
    const go = (): boolean => { const el = tileEl(a.id); el?.focus({ preventScroll: view.peek() !== "masonry" }); return !!el; };
    if (!go()) { queueMicrotask(go); mutate(() => { go(); }); }
  };
  const onGridKey = (e: KeyboardEvent): void => {
    const list = visible(), m = selectMode(), ctrl = e.ctrlKey || e.metaKey;
    const from = e.target as Element;
    if (!list.length || (from !== gridWrap && !from.closest?.(".m-ml-tile")) || from.closest?.("input, textarea")) return;
    const i = Math.max(0, cursorIndex()), cur = list[i]!.id;
    const rowH = view() === "list" ? 64 : tileW() + 52;
    const page = Math.max(1, Math.floor((gridWrap.clientHeight || 480) / rowH));
    const ni = moveCursor({ key: e.key, index: i, count: list.length, columns: cols(), page, ctrl, rtl: isRtl(root) });
    if (ni != null) {
      e.preventDefault();
      if (e.shiftKey && m === "multiple") { if (sel.anchor() === undefined) sel.anchor.set(cur); sel.range(list[ni]!.id); }
      focusItem(ni);
      return;
    }
    if (e.key === " ") { e.preventDefault(); if (m === "multiple") { if (e.shiftKey) sel.range(cur); else sel.toggle(cur); } else if (m === "single") sel.pick(cur); return; }
    if (e.key === "Enter") { e.preventDefault(); void openAsset(cur); return; }
    if (ctrl && e.key.toLowerCase() === "a" && m === "multiple") { e.preventDefault(); sel.selectAll(); return; }
    if ((e.key === "Delete" || (e.key === "Backspace" && ctrl)) && action("delete")) { e.preventDefault(); runAction("delete"); return; }
    if (e.key === "F2" && action("rename")) { e.preventDefault(); runAction("rename", [cur]); return; }
    if (e.key === "Escape" && sel.size()) { e.preventDefault(); sel.clear(); }
  };
  const rows = computed(() => { const list = visible(), c = cols(), out: { i: number; items: MediaAsset[] }[] = []; for (let i = 0; i < list.length; i += c) out.push({ i, items: list.slice(i, i + c) }); return out; });
  const gridLabel = (): string => L().library ?? t`Media library`;
  const gridAttrs = (box: Element, role: string): void => {
    effect(() => {
      const w = box.querySelector(".m-vlist-win") ?? box;
      w.setAttribute("aria-multiselectable", selectMode() === "multiple" ? "true" : "false");
      if (role === "grid") { w.setAttribute("aria-rowcount", String(rows().length)); w.setAttribute("aria-colcount", String(cols())); }
    });
  };
  const gridView = (): unknown => {
    const box = h(VirtualList<{ i: number; items: MediaAsset[] }>, {
      items: rows, key: (_r, i) => i, gap: GAP, role: "grid", label: gridLabel, class: "m-ml-vlist", estimate: tileW() + 52,
      api: (x: VirtualListApi) => { vapi = x; }, header: pendingStrip,
      render: (row) => h("div", { class: "m-ml-row", role: "row", "aria-rowindex": () => String(Math.floor(row().i / cols()) + 1) },
        h(For<MediaAsset>, { each: () => row().items, key: "id", children: (a, j) => tile(a, () => row().i + j(), "grid") })),
    }) as Element;
    gridAttrs(box, "grid");
    return box;
  };
  const listView = (): unknown => {
    const box = h(VirtualList<MediaAsset>, {
      items: visible, key: (a) => a.id, gap: 2, role: "listbox", label: gridLabel, class: "m-ml-vlist", estimate: 64,
      api: (x: VirtualListApi) => { vapi = x; }, header: pendingStrip,
      render: (a) => tile(a, () => indexOf().get(untrack(a).id) ?? 0, "list"),
    }) as Element;
    gridAttrs(box, "listbox");
    return box;
  };
  const masonryView = (): unknown => {
    vapi = null;
    const box = h("div", { class: "m-ml-masonry-wrap" }, pendingStrip,
      h("div", { class: "m-ml-masonry", role: "listbox", "aria-label": gridLabel, "aria-multiselectable": () => (selectMode() === "multiple" ? "true" : "false") },
        () => { const c = cols(); return untrack(() => Array.from({ length: c }, (_, k) => h("div", { class: "m-ml-col", role: "presentation" },
          h(For<MediaAsset>, { each: () => visible().filter((_a, i) => i % c === k), key: "id", children: (a) => tile(a, () => indexOf().get(untrack(a).id) ?? 0, "masonry") })))); }));
    return box;
  };

  // ------------------------------------------------------------------ toolbar
  const KIND_LABEL = (k: "all" | MediaKind): string => (k === "all" ? L().all ?? t`All` : k === "image" ? L().images ?? t`Images` : k === "video" ? L().videos ?? t`Videos` : L().sounds ?? t`Sounds`);
  const SORT_LABEL = (k: MediaSortKey): string => ({ name: L().name ?? t`Name`, date: L().date ?? t`Date`, size: L().size ?? t`Size`, duration: L().duration ?? t`Duration`, kind: L().kind ?? t`Kind` })[k];
  const setSort = (k: MediaSortKey): void => { batch(() => { if (sortKey.peek() !== k) order.set(natural(k)); sortKey.set(k); }); };
  const sortItems = (): MenuItem[] => [
    ...(["name", "date", "size", "duration", "kind"] as const).map((k) => ({ label: () => SORT_LABEL(k), checked: () => sortKey() === k, radio: true, onSelect: () => setSort(k) })),
    "-",
    { label: () => L().ascending ?? t`Ascending`, checked: () => order() === "asc", radio: true, onSelect: () => order.set("asc") },
    { label: () => L().descending ?? t`Descending`, checked: () => order() === "desc", radio: true, onSelect: () => order.set("desc") },
  ];
  const dupGroups = computed(() => { const gone = pendingDel(); return lib.duplicates().map((g) => g.filter((a) => !gone.has(a.id))).filter((g) => g.length > 1); });
  const toolbar = h(Toolbar, {
    class: "m-ml-bar", label: () => L().toolbar ?? t`Library tools`,
    end: [
      () => (on(props.duplicates) ? h(Button, {
        class: "m-ml-dup-toggle", size: "sm", variant: "ghost", icon: copy, pressed: dupOpen, onClick: () => dupOpen.set(!dupOpen.peek()),
        iconEnd: () => (dupGroups().length ? h(Badge, { tone: "warn", count: dupGroups().length }) : null),
      }, () => L().duplicates ?? t`Duplicates`) : null),
      () => (on(props.import) ? h(Button, { class: "m-ml-import", size: "sm", variant: "primary", icon: upload, onClick: () => fileInput.click() }, () => L().import ?? t`Import`) : null),
    ],
  },
  () => (on(props.search) ? untrack(() => h(SearchBox, { class: "m-ml-search", size: "sm", value: query, debounce: 90, placeholder: () => L().search ?? t`Search media` })) : null),
  () => { const ks = allowed(); return ks.length > 1 ? untrack(() => h(Segmented, {
    class: "m-ml-kinds", size: "sm" as const, indicator: "slide" as const, "aria-label": L().kind ?? t`Kind`,
    options: ["all" as const, ...ks].map((k) => ({ value: k, label: KIND_LABEL(k), ...(k === "all" ? {} : { icon: KIND_ICON[k] }) })),
    value: live(() => kindF()), onChange: (v: unknown) => kindF.set(v as "all" | MediaKind),
  })) : null; },
  () => (val(props.sort) === false ? null : untrack(() => h(Menu, { class: "m-ml-sort", size: "sm", variant: "ghost", label: () => t`Sort: ${SORT_LABEL(sortKey())}`, items: sortItems }))),
  h(Segmented, {
    class: "m-ml-views", size: "sm" as const, indicator: "slide" as const, "aria-label": L().view ?? t`View`,
    options: [{ value: "grid", icon: gridIcon, title: L().grid ?? t`Grid` }, { value: "list", icon: listIcon, title: L().list ?? t`List` }, { value: "masonry", icon: columns, title: L().masonry ?? t`Masonry` }],
    value: live(() => view()), onChange: (v: unknown) => view.set(v as MediaView),
  }));

  // ------------------------------------------------------------------ folders
  const counts = computed(() => { const m = new Map<string, number>(); for (const a of lib.items()) { if (pendingDel().has(a.id)) continue; let p = a.folder; for (;;) { m.set(p, (m.get(p) ?? 0) + 1); if (p === "/") break; p = parentOf(p); } } return m; });
  const folderNodes = computed((): TreeViewNode[] => {
    const n = counts(), nodes = new Map<string, TreeViewNode & { children: TreeViewNode[] }>();
    const node = (p: string): TreeViewNode & { children: TreeViewNode[] } => ({ id: p, label: p === "/" ? L().allMedia ?? t`All media` : baseOf(p), icon: p === "/" ? layers : folderIcon, meta: formatCount(n.get(p) ?? 0), children: [] });
    for (const p of lib.folders()) nodes.set(p, node(p));
    if (!nodes.has("/")) nodes.set("/", node("/"));
    for (const [p, nd] of nodes) if (p !== "/") (nodes.get(parentOf(p)) ?? nodes.get("/")!).children.push(nd);
    return [nodes.get("/")!];
  });
  const folderMoved = (ids: string[], targetId: string, pos: DropPosition): void => {
    const parent = pos === "inside" ? targetId : parentOf(targetId);
    void (async () => { for (const p of ids) { const to = join(parent, baseOf(p)); if (to !== p && !to.startsWith(`${p}/`)) { await lib.renameFolder(p, to); if (folder.peek() === p) folder.set(to); } } })();
  };
  const newFolder = async (): Promise<void> => {
    const v = await prompt({ title: L().newFolder ?? t`New folder`, label: L().folderName ?? t`Folder name` });
    if (!v?.trim()) return;
    const p = join(folder.peek(), v);
    await lib.addFolder(p);
    folder.set(p);
  };
  const renameFolder = async (): Promise<void> => {
    const from = folder.peek();
    if (from === "/") return;
    const v = await prompt({ title: L().renameFolder ?? t`Rename folder`, label: L().folderName ?? t`Folder name`, value: baseOf(from) });
    if (!v?.trim()) return;
    const to = join(parentOf(from), v);
    await lib.renameFolder(from, to);
    folder.set(to);
  };
  const deleteFolder = async (): Promise<void> => {
    const p = folder.peek();
    if (p === "/") return;
    const ok = await confirm({ title: L().deleteFolder ?? t`Delete folder`, message: L().deleteFolderConfirm?.(baseOf(p)) ?? t`Delete the folder "${baseOf(p)}"? What is inside moves up to its parent.`, danger: true, ok: L().delete ?? t`Delete` });
    if (!ok) return;
    await lib.removeFolder(p);
    folder.set(parentOf(p));
  };
  const sidebar = (): unknown => (on(props.folders) ? untrack(() => {
    const el = h("nav", { class: "m-ml-side", "aria-label": () => L().folders ?? t`Folders` },
      h(Toolbar, {
        class: "m-ml-side-bar", label: () => L().folders ?? t`Folders`,
        end: [
          h(IconButton, { size: "sm", icon: plus, label: () => L().newFolder ?? t`New folder`, onClick: () => { void newFolder(); } }),
          h(IconButton, { size: "sm", icon: edit, label: () => L().renameFolder ?? t`Rename folder`, disabled: () => folder() === "/", onClick: () => { void renameFolder(); } }),
          h(IconButton, { size: "sm", icon: trash, label: () => L().deleteFolder ?? t`Delete folder`, disabled: () => folder() === "/", onClick: () => { void deleteFolder(); } }),
        ],
      }, h("span", { class: "m-ml-side-title" }, () => L().folders ?? t`Folders`)),
      h(TreeView, {
        class: "m-ml-tree", nodes: folderNodes, selection: "single", selected: [folder.peek()], expanded: untrack(() => lib.folders()).filter((p) => p.split("/").length < 3),
        onSelect: (ids: string[]) => { const p = ids[0]; if (p && p !== folder.peek()) { openEnter(600); folder.set(p); } },
        draggable: true, canDrop: (ids: string[], target: TreeViewNode, pos: DropPosition) => !ids.includes("/") && (pos === "inside" || target.id !== "/"),
        onMove: folderMoved, height: 300, label: () => L().folders ?? t`Folders`,
      })) as HTMLElement;
    side = el;
    onCleanup(() => { if (side === el) side = null; });
    return el;
  }) : null);

  // ------------------------------------------------------------------ tags row
  const toggleTag = (x: string): void => { const cur = activeTags.peek(); activeTags.set(cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x]); };
  const anyStarred = computed(() => lib.items().some((a) => a.starred));
  const tagKey = computed(() => lib.tags().join("\n"));
  const tagRow = (): unknown => {
    if (!on(props.tags)) return null;
    const all = tagKey() ? tagKey().split("\n") : [], starOn = anyStarred() && !!action("star");
    if (!all.length && !starOn) return null;
    return untrack(() => h("div", { class: "m-ml-tags", role: "group", "aria-label": L().tags ?? t`Tags` },
      starOn ? h(Chip, { size: "sm", icon: starFilled, class: "m-ml-starchip", selected: starredOnly, onClick: () => starredOnly.set(!starredOnly.peek()) }, () => L().starred ?? t`Starred`) : null,
      all.map((x) => h(Chip, { size: "sm", selected: () => activeTags().includes(x), onClick: () => toggleTag(x) }, `#${x}`)),
      () => (activeTags().length || starredOnly() ? h(Button, { size: "sm", variant: "link", class: "m-ml-clear", onClick: () => batch(() => { activeTags.set([]); starredOnly.set(false); }) }, () => L().clearFilters ?? t`Clear filters`) : null)));
  };

  // ------------------------------------------------------------------ selection bar
  const folderItems = (ids: () => string[]): MenuItem[] => lib.folders().map((p) => ({
    label: p === "/" ? L().allMedia ?? t`All media` : p.slice(1).replace(/\//g, " / "), icon: p === "/" ? layers : folderIcon,
    onSelect: () => { void moveAssets(ids(), p); },
  }));
  const actionControl = (a: MediaLibraryAction, ids: () => string[]): unknown => (a === BUILT.move
    ? h(Menu, { size: "sm", variant: "ghost", icon: folderIcon, label: a.label, class: "m-ml-act m-ml-act-move", items: () => folderItems(ids) })
    : h(Button, { size: "sm", variant: a.danger ? "danger" : "ghost", icon: a.icon, class: cx("m-ml-act", `m-ml-act-${a.id}`), onClick: () => runAction(a.id, ids()) }, () => val(a.label)));
  const hasSel = computed(() => sel.size() > 0 && selectMode() !== "none");
  const selBar = (): unknown => {
    if (!hasSel()) return null;
    return untrack(() => {
      const bar = h(Toolbar, {
        class: "m-ml-selbar", label: () => L().selection ?? t`Selection`,
        end: h(IconButton, { size: "sm", icon: xIcon, label: () => L().clearSelection ?? t`Clear selection`, onClick: () => sel.clear() }),
      },
      h("span", { class: "m-ml-selcount", "aria-hidden": "true" }, () => t("{n, plural, one {# selected} other {# selected}}", { n: sel.size() })),
      () => { const as = assetsOf(sel.keys()); return untrack(() => actionList().filter((a) => a.when?.(as) ?? true).map((a) => actionControl(a, () => sel.keys()))); }) as HTMLElement;
      const f = anim("enter");
      if (f) f(bar, { index: 0, dx: 0, dy: 0, on: true });
      return bar;
    });
  };

  // ------------------------------------------------------------------ details pane
  const subjectKey = computed(() => { const s = sel.keys(); return (s.length ? s : selectMode() === "none" && cursorId() ? [cursorId()!] : []).join("\n"); });
  const dateText = (ms: number): string => applyPipe("date", ms);
  const tagEditor = (ids: string[]): unknown => {
    const draft = signal("");
    const common = (): string[] => { const as = ids.map((k) => byId().get(k)).filter((a): a is MediaAsset => !!a); return as[0] ? as[0].tags.filter((x) => as.every((a) => a.tags.includes(x))) : []; };
    const add = (): void => { const v = draft.peek().split(",").map((x) => x.trim()).filter(Boolean); if (v.length) { void lib.tag(ids, v); draft.set(""); } };
    return h("div", { class: "m-ml-tagedit" },
      h("div", { class: "m-ml-tagchips" }, () => common().map((x) => untrack(() => h(Chip, { size: "sm", onRemove: () => { void lib.tag(ids, [], [x]); }, removeLabel: `${L().delete ?? t`Delete`} #${x}` }, `#${x}`)))),
      h(TextInput, { class: "m-ml-tagin", value: draft, placeholder: L().addTag ?? t`Add tag`, "aria-label": L().addTag ?? t`Add tag`,
        onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }, onBlur: add }));
  };
  const one = (key: string): unknown => {
    const a = (): MediaAsset | undefined => byId().get(key);
    const url = signal<string | null>(null);
    void lib.url(key).then((u) => url.set(u));
    const name = signal(untrack(a)?.name ?? "");
    effect(() => { const n = a()?.name; if (n != null) untrack(() => name.set(n)); });
    const saveName = (): void => { const v = name.peek().trim(), cur = a(); if (cur && v && v !== cur.name) void lib.update(key, { name: v }); };
    const row = (label: () => string, value: () => unknown): unknown => () => { const v = value(); return v == null || v === "" ? null : untrack(() => [h("dt", null, label()), h("dd", null, v)]); };
    return h("div", { class: "m-ml-one" },
      h("div", { class: () => cx("m-ml-preview", `m-ml-preview-${a()?.kind ?? "image"}`) },
        () => { const k = a()?.kind ?? "image"; return untrack(() => h(Media, { src: () => url() ?? a()?.thumb, kind: k, alt: () => a()?.name ?? "", ...(k === "video" ? { poster: () => a()?.thumb } : {}) })); },
        () => (a()?.kind === "audio" && a()?.thumb ? h("img", { class: "m-ml-wave", src: a()!.thumb, alt: "" }) : null)),
      h("div", { class: "m-ml-namerow" },
        h(TextInput, { class: "m-ml-namein", value: name, "aria-label": L().name ?? t`Name`, readonly: !untrack(() => action("rename")),
          onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") { e.preventDefault(); saveName(); } else if (e.key === "Escape") name.set(a()?.name ?? ""); }, onBlur: saveName }),
        () => (action("star") ? h(IconButton, { size: "sm", class: "m-ml-starbtn", icon: () => (a()?.starred ? starFilled : starIcon), pressed: () => !!a()?.starred, label: () => (a()?.starred ? L().unstar ?? t`Unstar` : L().star ?? t`Star`), onClick: () => runAction("star", [key]) }) : null)),
      h("dl", { class: "m-ml-info" },
        row(() => L().type ?? t`Type`, () => a()?.type),
        row(() => L().size ?? t`Size`, () => (a() ? bytes(a()!.size) : null)),
        row(() => L().dimensions ?? t`Dimensions`, () => (a()?.width && a()?.height ? `${a()!.width} × ${a()!.height}` : null)),
        row(() => L().duration ?? t`Duration`, () => (a()?.duration != null && a()?.kind !== "image" ? formatDuration(a()!.duration! * 1000, { decimals: a()!.duration! < 10 ? 1 : 0 }) : null)),
        row(() => L().added ?? t`Added`, () => (a() ? dateText(a()!.created) : null)),
        row(() => L().folder ?? t`Folder`, () => (on(props.folders) && a() ? (a()!.folder === "/" ? L().allMedia ?? t`All media` : a()!.folder) : null)),
        row(() => L().source ?? t`Source`, () => { const s = a()?.source; if (!s) return null; const from = s.id ? `${s.from} · ${s.id}` : s.from; return h("span", { class: "m-ml-source" }, glyph(sparkles), L().remixOf?.(from) ?? t`Remix of ${from}`, s.author ? ` ${t`by ${s.author}`}` : ""); }),
        row(() => L().license ?? t`License`, () => a()?.license?.name)),
      action("tag") ? h("div", { class: "m-ml-field" }, h("span", { class: "m-ml-field-label" }, () => L().tags ?? t`Tags`), tagEditor([key])) : null,
      h("div", { class: "m-ml-oneacts" }, () => untrack(() => actionList().filter((x) => x.id !== "star" && x.id !== "rename" && x.id !== "tag").map((x) => actionControl(x, () => [key])))));
  };
  const many = (ids: string[]): unknown => {
    const as = (): MediaAsset[] => ids.map((k) => byId().get(k)).filter((a): a is MediaAsset => !!a);
    return h("div", { class: "m-ml-many" },
      h("div", { class: "m-ml-stack", "aria-hidden": "true" }, () => as().slice(0, 4).map((a, i) => h("span", { class: "m-ml-stack-card", "data-n": String(i) }, a.thumb ? h("img", { src: a.thumb, alt: "" }) : glyph(KIND_ICON[a.kind])))),
      h("p", { class: "m-ml-many-sum" }, () => t("{n, plural, one {# selected, {b}} other {# selected, {b} in total}}", { n: as().length, b: bytes(as().reduce((s, a) => s + a.size, 0)) })),
      action("tag") ? h("div", { class: "m-ml-field" }, h("span", { class: "m-ml-field-label" }, () => L().tags ?? t`Tags`), tagEditor(ids)) : null);
  };
  const detailsPane = (): unknown => (on(props.details) ? untrack(() => h("aside", { class: "m-ml-details", "aria-label": () => L().details ?? t`Details` },
    () => { const k = subjectKey(); return untrack(() => {
      const ids = k ? k.split("\n") : [];
      const body = !ids.length ? h(Empty, { size: "sm", icon: imageIcon, title: () => L().details ?? t`Details`, class: "m-ml-noselect" }, () => L().noSelection ?? t`Select an item to see its details.`)
        : ids.length === 1 ? one(ids[0]!) : many(ids);
      const f = anim("enter");
      if (f && body instanceof HTMLElement) f(body, { index: 0, dx: 0, dy: 0, on: true });
      return body;
    }); })) : null);

  // ------------------------------------------------------------------ duplicates finder
  const best = (g: MediaAsset[]): MediaAsset => [...g].sort((a, b) => (b.width ?? 0) * (b.height ?? 0) - (a.width ?? 0) * (a.height ?? 0) || (b.duration ?? 0) - (a.duration ?? 0) || b.size - a.size || a.created - b.created)[0]!;
  const dupCard = (a: MediaAsset, top: boolean): unknown => h("figure", { class: cx("m-ml-dupcard", top && "is-best") },
    h("div", { class: "m-ml-thumb" }, a.thumb ? h("img", { class: "m-ml-img", src: a.thumb, alt: "" }) : h("span", { class: "m-ml-ph" }, glyph(KIND_ICON[a.kind])),
      top ? h(Badge, { class: "m-ml-best", tone: "success" }, () => L().best ?? t`Best`) : null),
    h("figcaption", null, h(OverflowText, { class: "m-ml-name", text: a.name }), h("span", { class: "m-ml-meta" }, metaLine(a))));
  const dupPanel = (): unknown => h("section", { class: "m-ml-dups", "aria-label": () => L().duplicates ?? t`Duplicates` },
    () => { const gs = dupGroups(); return untrack(() => (!gs.length
      ? h(Empty, { icon: copy, title: () => L().noDuplicates ?? t`No duplicates` }, () => L().noDuplicatesHint ?? t`Every file in the library is one of a kind.`)
      : [
        h(Toolbar, { class: "m-ml-dups-bar", end: h(Button, { size: "sm", variant: "danger", icon: sparkles, onClick: () => removeAssets(gs.flatMap((g) => { const b = best(g); return g.filter((a) => a !== b).map((a) => a.id); })) }, () => L().cleanAll ?? t`Clean up all`) },
          h("strong", null, () => t("{n, plural, one {# group of look-alikes} other {# groups of look-alikes}}", { n: dupGroups().length }))),
        h("div", { class: "m-ml-dups-list" }, gs.map((g, gi) => {
          const b = best(g);
          const el = h("div", { class: "m-ml-dupgroup", role: "group", "aria-label": g.map((a) => a.name).join(", ") },
            h("div", { class: "m-ml-dupcards" }, g.map((a) => dupCard(a, a === b))),
            h(Button, { size: "sm", variant: "secondary", class: "m-ml-keep", onClick: () => removeAssets(g.filter((a) => a !== b).map((a) => a.id)) }, () => L().keepBest ?? t`Keep best, remove others`)) as HTMLElement;
          const f = anim("enter");
          if (f) f(el, { index: gi, dx: 0, dy: 0, on: true });
          return el;
        })),
      ])); });

  // ------------------------------------------------------------------ the main area
  const state = computed((): string => (dupOpen() && on(props.duplicates) ? "dups" : lib.loading() ? "loading"
    : !lib.items().length && !importing().length ? "empty" : !visible().length && !importing().length ? "none" : view()));
  const clearFilters = (): void => batch(() => { query.set(""); kindF.set("all"); activeTags.set([]); starredOnly.set(false); folder.set("/"); });
  const emptyPart = (): unknown => ownPart(props.empty, () => h(Empty, {
    class: "m-ml-empty", icon: upload, title: () => L().empty ?? t`No media yet`,
    action: on(props.import) ? h(Button, { variant: "primary", icon: upload, onClick: () => fileInput.click() }, () => L().import ?? t`Import`) : undefined,
  }, () => L().emptyHint ?? t`Drop images, videos or sounds here, paste them, or import them.`));
  gridWrap = h("div", { class: "m-ml-gridwrap", onKeyDown: onGridKey }, () => {
    const s = state();
    return untrack(() => {
      if (s === "dups") return dupPanel();
      if (s === "loading") return h("div", { class: "m-ml-loading" }, h(Spinner, { label: L().loading ?? t`Loading the library` }));
      if (s === "empty") return emptyPart();
      if (s === "none") return h(Empty, { class: "m-ml-empty", size: "sm", icon: sparkles, title: () => L().noMatch ?? t`Nothing matches`, action: h(Button, { size: "sm", onClick: clearFilters }, () => L().clearFilters ?? t`Clear filters`) }, () => L().noMatchHint ?? t`Try another word, kind or folder.`);
      openEnter(500);
      return s === "list" ? listView() : s === "masonry" ? masonryView() : gridView();
    });
  }) as HTMLElement;
  observeSize(gridWrap, (sz) => { if (Math.abs(sz.width - width.peek()) > 1) width.set(sz.width); });
  effect(() => { setStyle(gridWrap, { "--m-ml-cols": String(cols()), "--m-ml-tile": `${tileW()}px` }); });

  // drop overlay (dropzone behavior: counted enter / leave, files only, paste)
  const ring = h("div", { class: "m-ml-drop-ring" }, glyph(upload), h("strong", null, () => L().drop ?? t`Drop to add to the library`),
    h("span", null, () => L().dropHint ?? t`Images, videos and sounds`), () => (folder() !== "/" ? h(Badge, { tone: "primary", class: "m-ml-drop-folder" }, baseOf(folder())) : null)) as HTMLElement;
  const overlay = h("div", { class: "m-ml-drop", "aria-hidden": "true" }, ring);
  let breathing: Played | void;
  effect(() => {
    const o = over();
    untrack(() => {
      breathing?.cancel();
      breathing = undefined;
      const f = anim("drop");
      if (o && f) breathing = f(ring, { index: 0, dx: 0, dy: 0, on: true });
      else f?.(ring, { index: 0, dx: 0, dy: 0, on: false });
    });
  });
  onCleanup(() => breathing?.cancel());

  const live1 = h("p", { class: "m-sr-only", role: "status", "aria-live": "polite", id: `${id}-live` }, () => {
    const n = visible().length, s = sel.size();
    return L().count?.(n, s) ?? (s ? t("{n, plural, one {# item} other {# items}}, {s} selected", { n, s: formatCount(s, "full") }) : t("{n, plural, one {# item} other {# items}}", { n }));
  });

  root = h("div", {
    class: () => cx("m-ml", `m-ml-${view()}`, on(props.folders) && "is-side", on(props.details) && "is-details", over() && "is-drop-over", val(props.class)),
    role: "region", "aria-label": () => L().library ?? t`Media library`, "aria-busy": () => (importing().length ? "true" : null),
  },
  fileInput, toolbar,
  h("div", { class: "m-ml-body" },
    sidebar,
    h("div", { class: "m-ml-main" }, tagRow, selBar, gridWrap, overlay),
    detailsPane),
  live1) as HTMLElement;
  dropzone(root, { onFiles: (fs) => { void importFiles(fs); }, onOver: (o) => over.set(o), paste: true, disabled: () => !on(props.import) });
  return root;
}

/**
 * The library in a dialog with Cancel / Choose (n): resolves with the chosen assets, [] when closed.
 * `const [photo] = await openMediaPicker(lib, { kind: "image" })`. A double click or Enter chooses that item at once.
 */
export function openMediaPicker(library: Library, opts: PickOptions = {}): Promise<MediaAsset[]> {
  const ids = signal<string[]>([]);
  const chosen = (): MediaAsset[] => ids.peek().map((k) => library.get(k)).filter((a): a is MediaAsset => !!a);
  return openDialog<MediaAsset[]>((close) => h(MediaLibrary, {
    library, value: ids, select: opts.multiple ? "multiple" : "single", details: false, duplicates: false, class: "m-ml-picker",
    ...(opts.kind ? { kind: opts.kind } : {}), onOpen: (a: MediaAsset) => close([a]),
  }), {
    title: opts.title ?? t`Choose media`, size: "lg", dismissValue: [], class: "m-ml-picker-dialog",
    footer: (close) => [
      h(Button, { variant: "ghost", class: "m-ml-pick-cancel", onClick: () => close([]) }, t`Cancel`),
      h(Button, { variant: "primary", class: "m-ml-pick-choose", disabled: () => !ids().length, onClick: () => close(chosen()) }, () => (ids().length ? t`Choose (${ids().length})` : t`Choose`)),
    ],
  });
}
