// MediaBins (march/video): the project / bins panel of a professional editor. Folder: src/components/video/media-bins/.
//   <MediaBins bind:value={$bins} media={project.media} bind:bin={$open} bind:view={$view} onOpen={toSource} />
// A bins tree (smart collections under their own heading), the open bin's path, a toolbar (typo-tolerant search, grid /
// list, new bin, new smart collection, label), the items as thumbnail cards or virtual list rows, a label menu, an
// info strip with the selected item's metadata (edited in place) and a smart-collection editor. Items drag onto a bin
// to move (and carry `application/x-march-clip` for a timeline); files dropped from the OS go to `onImport`.
//
// Pseudocode:
//   READ prop value, media, bin, view, selected
//   DERIVE items of the open bin | smart collection | search
//   COMPOSE TreeView, Toolbar, SearchBox, Segmented, IconButton, Menu, Swatch, Badge, OverflowText, VirtualList, Dialog
//   FOCUS roving
//   ON key Enter|F2|Delete|Space|ContextMenu
//   DRAG
//   LOCK IF readonly|disabled
//   ANIMATE
//   RESPECT reduced-motion
//   FORMAT duration, count
//   WRITE value, bin, view, selected
//   EMIT open, remove, import, move
import "./media-bins.css";
import { signal, computed, effect, untrack, batch, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, uid, val, clamp, setStyle, type ClassProp, type MaybeFn } from "../../../core/util.ts";
import { locked } from "../../../ui/behave.ts";
import { glyph } from "../../../ui/util.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { formatCount } from "../../../ui/format.ts";
import { tokenColor } from "../../../theme/colors.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { draggable } from "../../../behaviors/drag/index.ts";
import { dragGhost } from "../../../behaviors/drag/ghost.ts";
import { rovingFocus } from "../../../behaviors/roving-focus/index.ts";
import { dropzone } from "../../../behaviors/dropzone/index.ts";
import { OverflowText } from "../../../ui/marquee.ts";
import { TreeView, type TreeViewNode } from "../../data/tree-view/index.ts";
import { VirtualList } from "../../data/virtual-list/index.ts";
import { Badge } from "../../data/badge/index.ts";
import { Empty } from "../../feedback/empty/index.ts";
import { Toolbar } from "../../layout/stack/index.ts";
import { SearchBox } from "../../forms/search-box/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Menu, menuPanel, menuItems, type MenuItem } from "../../actions/menu/index.ts";
import { Dialog, prompt } from "../../overlays/dialog/index.ts";
import { folder } from "../../../icons/glyphs/folder.ts";
import { plus } from "../../../icons/glyphs/plus.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { tag } from "../../../icons/glyphs/tag.ts";
import { grid as gridIcon } from "../../../icons/glyphs/grid.ts";
import { list as listIcon } from "../../../icons/glyphs/list.ts";
import { video } from "../../../icons/glyphs/video.ts";
import { music } from "../../../icons/glyphs/music.ts";
import { image } from "../../../icons/glyphs/image.ts";
import { film } from "../../../icons/glyphs/film.ts";
import { layers } from "../../../icons/glyphs/layers.ts";
import { starFilled } from "../../../icons/glyphs/starFilled.ts";
import { trash } from "../../../icons/glyphs/trash.ts";
import {
  LABEL_COLORS, addBin, removeBin, moveItems, updateItems, search, collect, binPath, childBins, fieldOf,
  type BinState, type BinItem, type SmartCollection, type Rule, type RuleOp,
} from "../../../video/pro/bins.ts";
import { newId, type MediaRef } from "../../../video/pro/model.ts";
import { timecode } from "../../../video/pro/timecode.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** MIME type of a dragged bin item (a timeline accepts it): `{ kind, ref, in?, out? }` JSON. */
export const CLIP_MIME = "application/x-march-clip";
/** MIME type of the ids dragged between bins (JSON array). */
export const ITEMS_MIME = "application/x-march-bin-items";

/** A replaceable animation: gets the element and what it needs; returns the played effect (or nothing). */
export type MediaBinsMotionFn = (el: HTMLElement, opts: { index: number; from?: DOMRect | undefined; to?: DOMRect | undefined }) => Played | void;
/** The named animations: `items` (stagger in when a bin opens), `move` (an item flies to its new bin), `label` (stripe glide), `filter` (search results). */
export interface MediaBinsMotion {
  items?: boolean | MediaBinsMotionFn | undefined;
  move?: boolean | MediaBinsMotionFn | undefined;
  label?: boolean | MediaBinsMotionFn | undefined;
  filter?: boolean | MediaBinsMotionFn | undefined;
}

/** Texts MediaBins writes itself. */
export interface MediaBinsLabels {
  panel?: string; bins?: string; smart?: string; newBin?: string; newBinName?: string; newSmart?: string; newSmartName?: string;
  search?: string; view?: string; grid?: string; list?: string; label?: string; noLabel?: string; items?: string; empty?: string;
  path?: string; rename?: string; renameBin?: string; infoHint?: string; name?: string; kind?: string; duration?: string;
  inPoint?: string; outPoint?: string; tags?: string; rating?: string; drop?: string; smartTitle?: string; match?: string;
  matchAll?: string; matchAny?: string; field?: string; op?: string; value?: string; addRule?: string; removeRule?: string;
  save?: string; cancel?: string; camera?: string; scene?: string; media?: string; sequence?: string; subclip?: string;
  colorName?: ((token: string, index: number) => string) | undefined;
  noMatch?: ((query: string) => string) | undefined;
  results?: ((query: string) => string) | undefined;
  selectedCount?: ((n: number) => string) | undefined;
  stars?: ((n: number) => string) | undefined;
  rate?: ((n: number) => string) | undefined;
  opName?: ((op: RuleOp) => string) | undefined;
}

export interface MediaBinsProps extends ControlProps<BinState> {
  /** The project's media (names, durations, kinds, `meta.thumb`). @tr Projenin medyası (adlar, süreler, türler, `meta.thumb`). */
  media?: MaybeFn<readonly MediaRef[] | undefined>;
  /** Frames per second of the timecodes (default: the media's, else 25). @tr Zaman kodlarının saniyedeki kare sayısı (varsayılan: medyanınki, yoksa 25). */
  fps?: number | undefined;
  /** The open bin or smart collection id (`bind:bin`; default "root"). @tr Açık klasörün ya da akıllı koleksiyonun kimliği (`bind:bin`; varsayılan "root"). */
  bin?: MaybeFn<string | undefined>;
  /** Writes the open bin back (set by `bind:bin`). @tr Açık klasörü geri yazar (`bind:bin` bunu verir). */
  setBin?: ((id: string) => void) | undefined;
  /** "grid" (default) or "list" (`bind:view`). @tr "grid" (varsayılan) ya da "list" (`bind:view`). */
  view?: MaybeFn<"grid" | "list" | undefined>;
  /** Writes the view back (set by `bind:view`). @tr Görünümü geri yazar (`bind:view` bunu verir). */
  setView?: ((v: "grid" | "list") => void) | undefined;
  /** Selected item ids (`bind:selected`). @tr Seçili öge kimlikleri (`bind:selected`). */
  selected?: MaybeFn<readonly string[] | undefined>;
  /** Writes the selection back (set by `bind:selected`). @tr Seçimi geri yazar (`bind:selected` bunu verir). */
  setSelected?: ((ids: string[]) => void) | undefined;
  /** Enter or double-click on an item: load it into the source monitor. @tr Bir ögede Enter ya da çift tıklama: onu kaynak monitörüne yükle. */
  onOpen?: ((item: BinItem, media: MediaRef | undefined) => void) | undefined;
  /** Delete on items: the app removes them (or asks first). @tr Ögelerde Delete: uygulama onları kaldırır (ya da önce sorar). */
  onRemove?: ((ids: string[], bin: string) => void) | undefined;
  /** Files dropped from the OS into the open bin. @tr İşletim sisteminden açık klasöre bırakılan dosyalar. */
  onImport?: ((files: File[], bin: string) => void) | undefined;
  /** After items moved to another bin (the value already shows it). @tr Ögeler başka bir klasöre taşındıktan sonra (değer bunu zaten gösterir). */
  onMove?: ((ids: string[], bin: string) => void) | undefined;
  /** The bins tree (default true). @tr Klasör ağacı (varsayılan true). */
  tree?: boolean | undefined;
  /** Smart collections under their heading in the tree (default true). @tr Ağaçta başlıkları altında akıllı koleksiyonlar (varsayılan true). */
  smart?: boolean | undefined;
  /** The open bin's path (default true). @tr Açık klasörün yolu (varsayılan true). */
  breadcrumb?: boolean | undefined;
  /** The toolbar: true (default), false, or the parts to keep. @tr Araç çubuğu: true (varsayılan), false ya da tutulacak parçalar. */
  toolbar?: boolean | readonly ("search" | "view" | "newBin" | "newSmart" | "label")[] | undefined;
  /** The label menu on right-click (default true). @tr Sağ tıkta etiket menüsü (varsayılan true). */
  labelMenu?: boolean | undefined;
  /** The info strip of the selected item (default true). @tr Seçili ögenin bilgi şeridi (varsayılan true). */
  info?: boolean | undefined;
  /** Rating stars on cards and in the info strip (default true). @tr Kartlarda ve bilgi şeridinde puan yıldızları (varsayılan true). */
  rating?: boolean | undefined;
  /** Hover scrub hint on thumbnails (default true). @tr Küçük resimlerde üzerine gelince tarama ipucu (varsayılan true). */
  scrub?: boolean | undefined;
  /** The smart-collection editor (default true). @tr Akıllı koleksiyon düzenleyicisi (varsayılan true). */
  smartEditor?: boolean | undefined;
  /** Fields the smart-collection rules offer (default name, kind, label, tags, rating, duration, meta.camera, meta.scene, meta.take, media.kind). @tr Akıllı koleksiyon kurallarının sunduğu alanlar. */
  fields?: readonly string[] | undefined;
  /** Height of the tree, px (default 320). @tr Ağacın yüksekliği, px (varsayılan 320). */
  treeHeight?: number | undefined;
  /** Animations: false turns all off; each named one can be false or your own function. @tr Animasyonlar: false hepsini kapatır; her biri false ya da kendi fonksiyonunuz olabilir. */
  motion?: boolean | MediaBinsMotion | undefined;
  /** Own texts; each falls back to the built-in one. @tr Kendi metinlerin; her biri yerleşik olana döner. */
  labels?: MediaBinsLabels | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

const EMPTY: BinState = { bins: [{ id: "root", name: "Project", items: [] }], items: [], smart: [] };
const SMART = "§smart";
const FIELDS = ["name", "kind", "label", "tags", "rating", "duration", "meta.camera", "meta.scene", "meta.take", "media.kind"];
const OPS: RuleOp[] = ["is", "not", "contains", "starts", ">", "<", "has"];

/** Project / bins panel of an editor: `<MediaBins bind:value={$bins} media={media} onOpen={load} />`. */
export function MediaBins(props: MediaBinsProps): unknown {
  const [get, set] = model<BinState>(props, EMPTY);
  const p = props as unknown as Record<string, unknown>;
  // a bindable prop besides value (bind:bin, bind:view, bind:selected): follows the prop, writes back through setX
  const bound = <T>(name: string, def: T): [() => T, (v: T) => void] => {
    const own = signal<T>(untrack(() => (val(p[name] as MaybeFn<T | undefined>) ?? def)));
    effect(() => { const v = val(p[name] as MaybeFn<T | undefined>); if (v !== undefined) untrack(() => own.set(v)); });
    const setter = p[`set${name.charAt(0).toUpperCase()}${name.slice(1)}`] as ((v: T) => void) | undefined;
    return [own, (v: T) => { own.set(v); setter?.(v); }];
  };
  const [bin, setBin] = bound<string>("bin", "root");
  const [view, setView] = bound<"grid" | "list">("view", "grid");
  const [selectedRaw, setSelected] = bound<readonly string[]>("selected", []);
  const selected = (): readonly string[] => selectedRaw();
  const id = uid("m-mb");
  const ro = (): boolean => locked(props);
  const L = (): MediaBinsLabels => props.labels ?? {};
  const query = signal("");
  const cursor = signal<string | null>(null);
  const renaming = signal<string | null>(null);

  // ------------------------------------------------------------------ data
  const mediaMap = computed(() => new Map((val(props.media) ?? []).map((m) => [m.id, m])));
  const itemMap = computed(() => new Map(get().items.map((i) => [i.id, i])));
  const smartOf = (sid: string): SmartCollection | undefined => get().smart.find((c) => c.id === sid);
  const isBin = (bid: string): boolean => untrack(get).bins.some((b) => b.id === bid);
  const shown = computed((): BinItem[] => {
    const s = get(), q = query().trim(), media = val(props.media) ?? [];
    if (q) return search(s, q, media);
    const c = smartOf(bin());
    if (c) return collect(s, c, media);
    const m = itemMap();
    return (s.bins.find((b) => b.id === bin())?.items ?? []).map((x) => m.get(x)).filter((x): x is BinItem => !!x);
  });
  const mediaOf = (it: BinItem): MediaRef | undefined => mediaMap().get(it.ref);
  const fps = (): number => props.fps ?? (val(props.media) ?? []).find((m) => m.fps)?.fps ?? 25;
  const tc = (sec: number | undefined): string => (sec == null || !isFinite(sec) ? "--:--:--:--" : timecode(sec, fps()));
  const nameOf = (it: BinItem): string => String(fieldOf(it, "name", mediaOf(it)) ?? it.ref);
  const durOf = (it: BinItem): number | undefined => fieldOf(it, "duration", mediaOf(it)) as number | undefined;
  const kindName = (it: BinItem): string => (it.kind === "media" ? L().media ?? t`Media` : it.kind === "sequence" ? L().sequence ?? t`Sequence` : L().subclip ?? t`Subclip`);
  const colorName = (c: string): string => { const i = (LABEL_COLORS as readonly string[]).indexOf(c); return L().colorName?.(c, i) ?? t`Label ${i + 1}`; };
  const kindIcon = (it: BinItem): unknown => {
    if (it.kind === "sequence") return glyph(layers);
    if (it.kind === "subclip") return glyph(film);
    const k = mediaOf(it)?.kind;
    return glyph(k === "audio" ? music : k === "image" ? image : video);
  };
  const update = (s: BinState): void => { if (!ro()) set(s); };

  // ------------------------------------------------------------------ motion (each named animation replaceable)
  const motionOn = (name: keyof MediaBinsMotion): boolean | MediaBinsMotionFn => {
    const m = props.motion;
    if (m === false || still(m === undefined || m === true ? undefined : m)) return false;
    const own = typeof m === "object" ? m[name] : undefined;
    return own === undefined ? true : own;
  };
  const run = (name: keyof MediaBinsMotion, el: HTMLElement, o: { index: number; from?: DOMRect; to?: DOMRect }, def: () => Played): Played | null => {
    const m = motionOn(name);
    if (m === false) return null;
    return typeof m === "function" ? m(el, o) ?? null : def();
  };

  // ------------------------------------------------------------------ selection
  let anchor: string | null = null;
  let lastKey: KeyboardEvent | null = null;
  const order = (): string[] => untrack(shown).map((x) => x.id);
  const pick = (iid: string, e: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean }): void => {
    const cur = untrack(selected);
    cursor.set(iid);
    if (e.ctrlKey || e.metaKey) { anchor = iid; setSelected(cur.includes(iid) ? cur.filter((x) => x !== iid) : [...cur, iid]); return; }
    if (e.shiftKey && anchor) {
      const ids = order(), a = ids.indexOf(anchor), b = ids.indexOf(iid);
      if (a >= 0 && b >= 0) { setSelected(ids.slice(Math.min(a, b), Math.max(a, b) + 1)); return; }
    }
    anchor = iid;
    setSelected([iid]);
  };
  const targets = (iid: string): string[] => { const cur = untrack(selected); return cur.includes(iid) ? [...cur] : [iid]; };
  const open = (iid: string): void => { const it = untrack(itemMap).get(iid); if (it) props.onOpen?.(it, untrack(() => mediaOf(it))); };
  const remove = (iid: string): void => { if (!ro()) props.onRemove?.(targets(iid), untrack(bin)); };
  const setLabel = (label: string | undefined): void => { const ids = untrack(selected); if (ids.length) update(updateItems(untrack(get), ids, { label })); };
  const commitName = (iid: string, name: string): void => {
    if (untrack(renaming) !== iid) return;
    renaming.set(null);
    const v = name.trim();
    if (v) update(updateItems(untrack(get), [iid], { name: v }));
  };

  // ------------------------------------------------------------------ bins
  let treeEl: HTMLElement | undefined;
  const treeKey = signal(0);
  const openBin = (bid: string, fromTree = false): void => {
    batch(() => { setBin(bid); query.set(""); setSelected([]); cursor.set(null); if (!fromTree) treeKey.set(untrack(treeKey) + 1); });
  };
  const fly = (ids: readonly string[], to: Element | null): void => {
    const target = to?.getBoundingClientRect();
    if (!itemsEl || !target || !target.width || motionOn("move") === false) return;
    let n = 0;
    for (const el of Array.from(itemsEl.querySelectorAll<HTMLElement>(".m-mb-item"))) {
      if (!ids.includes(el.getAttribute("data-id") ?? "") || n++ > 5) continue;
      const from = el.getBoundingClientRect();
      const g = dragGhost(el.cloneNode(true) as HTMLElement, { offset: { x: 0, y: 0 }, enter: false });
      g.el.classList.add("m-mb-ghost");
      setStyle(g.el, { width: `${from.width}px`, height: `${from.height}px` });
      g.move(from.left, from.top);
      const dx = target.left + target.width / 2 - (from.left + from.width / 2), dy = target.top + target.height / 2 - (from.top + from.height / 2);
      const played = run("move", g.el, { index: n, from, to: target }, () => play(g.el, [{ transform: "translate(0, 0) scale(1)", opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0 }], { duration: 420, delay: n * 30, easing: "in-out", fill: "forwards" }));
      if (played) void played.finished.then(g.close); else g.close();
    }
  };
  const moveTo = (ids: readonly string[], to: string, row: Element | null): void => {
    if (ro() || !ids.length || !isBin(to) || to === untrack(bin) && !untrack(query).trim()) return;
    fly(ids, row);
    update(moveItems(untrack(get), ids, to));
    setSelected(untrack(selected).filter((x) => !ids.includes(x)));
    props.onMove?.([...ids], to);
  };
  const newBin = (): void => {
    const s = untrack(get), parent = isBin(untrack(bin)) ? untrack(bin) : "root";
    const { state, id: bid } = addBin(s, L().newBinName ?? t`New bin ${s.bins.length}`, parent);
    update(state);
    expanded.add(parent);
    openBin(bid);
  };
  const renameBin = (bid: string): void => {
    const b = untrack(get).bins.find((x) => x.id === bid);
    if (!b || ro()) return;
    void prompt({ title: L().renameBin ?? t`Rename bin`, value: b.name }).then((name) => {
      const v = name?.trim();
      if (v) { const s = untrack(get); update({ ...s, bins: s.bins.map((x) => (x.id === bid ? { ...x, name: v } : x)) }); }
    });
  };

  // ------------------------------------------------------------------ tree (bins, then smart collections under a heading)
  const expanded = new Set<string>(["root", SMART, ...untrack(get).bins.map((b) => b.id)]);
  const nodes = computed((): TreeViewNode[] => {
    const s = get();
    const node = (bid: string, depth: number): TreeViewNode => {
      const b = s.bins.find((x) => x.id === bid)!;
      return { id: b.id, label: b.name, meta: formatCount(b.items.length), children: depth > 32 ? [] : childBins(s, b.id).map((c) => node(c.id, depth + 1)) };
    };
    const root = s.bins.find((b) => b.id === "root") ?? s.bins[0];
    const out: TreeViewNode[] = root ? [node(root.id, 0)] : [];
    if (props.smart !== false) {
      out.push({ id: SMART, label: L().smart ?? t`Smart collections`, disabled: true, icon: sparkles,
        children: s.smart.map((c) => ({ id: c.id, label: c.name, icon: sparkles, meta: formatCount(collect(s, c, val(props.media) ?? []).length) })) });
    }
    return out;
  });
  let dragIds: string[] | null = null;
  let over: Element | null = null;
  const hover = (row: Element | null): void => {
    if (over === row) return;
    over?.classList.remove("is-drop-target");
    over = row;
    row?.classList.add("is-drop-target");
  };
  const rowAt = (target: EventTarget | Element | null): Element | null => {
    const row = (target as Element | null)?.closest?.("[data-id]") ?? null;
    return row && treeEl?.contains(row) && isBin(row.getAttribute("data-id") ?? "") ? row : null;
  };
  const tree = props.tree === false ? null : h("aside", {
    class: "m-mb-side", ref: (x: HTMLElement) => { treeEl = x; },
    onDragOver: (e: DragEvent) => {
      const ok = !!(dragIds || Array.from(e.dataTransfer?.types ?? []).includes(ITEMS_MIME));
      const row = ok && !ro() ? rowAt(e.target) : null;
      hover(row);
      if (row) { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = "move"; }
    },
    onDragLeave: (e: DragEvent) => { if (!treeEl?.contains(e.relatedTarget as Node | null)) hover(null); },
    onDrop: (e: DragEvent) => {
      const row = rowAt(e.target);
      hover(null);
      if (!row) return;
      e.preventDefault();
      let ids = dragIds;
      if (!ids) { try { const v: unknown = JSON.parse(e.dataTransfer?.getData(ITEMS_MIME) || "[]"); ids = Array.isArray(v) ? v.map(String) : []; } catch { ids = []; } }
      moveTo(ids, row.getAttribute("data-id") ?? "", row);
    },
    onKeyDown: (e: KeyboardEvent) => {
      const b = untrack(bin);
      if (e.key === "F2" && isBin(b)) { e.preventDefault(); renameBin(b); }
      else if (e.key === "Delete" && isBin(b) && b !== "root" && !ro()) {
        e.preventDefault();
        const parent = untrack(get).bins.find((x) => x.id === b)?.parent ?? "root";
        update(removeBin(untrack(get), b));
        openBin(parent);
      }
    },
  }, () => {
    treeKey();
    return untrack(() => h(TreeView, {
      nodes, selection: "single", selected: [bin()], expanded: [...expanded], label: () => L().bins ?? t`Bins`, height: props.treeHeight ?? 320, rowHeight: 30,
      onExpand: (nid: string, on: boolean) => { if (on) expanded.add(nid); else expanded.delete(nid); },
      onSelect: (ids: string[]) => { const nid = ids[0]; if (nid && nid !== SMART && nid !== untrack(bin)) openBin(nid, true); },
      onActivate: (n: TreeViewNode) => { const c = untrack(get).smart.find((x) => x.id === n.id); if (c) editSmart(c); },
    }));
  });

  // ------------------------------------------------------------------ breadcrumb
  const crumbs = props.breadcrumb === false ? null : h("nav", { class: "m-mb-crumbs", "aria-label": () => L().path ?? t`Bin path` }, () => {
    const s = get(), q = query().trim(), c = smartOf(bin());
    const path: { id: string | null; name: string }[] = c
      ? [{ id: "root", name: s.bins.find((b) => b.id === "root")?.name ?? "" }, { id: null, name: L().smart ?? t`Smart collections` }, { id: c.id, name: c.name }]
      : binPath(s, bin()).map((b) => ({ id: b.id, name: b.name }));
    if (q) path.push({ id: null, name: L().results?.(q) ?? t`Results for “${q}”` });
    return h("ol", null, path.map((x, i) => h("li", { class: "m-mb-crumb" }, i === path.length - 1 || !x.id
      ? h("span", { class: "m-mb-crumb-here", "aria-current": i === path.length - 1 ? "location" : null }, x.name)
      : h(Button, { variant: "ghost", size: "sm", class: "m-mb-crumb-btn", onClick: () => openBin(x.id!) }, x.name))));
  });

  // ------------------------------------------------------------------ label menu (context menu and toolbar button)
  const labelItems = (): MenuItem[] => [
    ...LABEL_COLORS.map((c): MenuItem => ({
      label: colorName(c), icon: h(Swatch, { color: c, size: "xs", shape: "circle", class: "m-mb-menu-swatch" }), radio: true,
      checked: () => { const ids = selected(), m = itemMap(); return ids.length > 0 && ids.every((x) => m.get(x)?.label === c); }, onSelect: () => setLabel(c),
    })),
    "-",
    { label: L().noLabel ?? t`No label`, onSelect: () => setLabel(undefined) },
  ];
  const ctx = signal<HTMLElement | null>(null);
  let ctxPanel: HTMLElement | undefined;
  const ctxMenu = props.labelMenu === false ? null : menuPanel({
    anchor: () => ctx() ?? undefined, open: () => !!ctx(), items: labelItems, label: () => L().label ?? t`Label`, class: "m-mb-menu",
    close: (refocus) => { const a = untrack(ctx); ctx.set(null); if (refocus) a?.focus(); }, ref: (x) => { ctxPanel = x; },
  });
  const openCtx = (el: HTMLElement): void => {
    if (ro() || props.labelMenu === false) return;
    ctx.set(el);
    queueMicrotask(() => menuItems(ctxPanel)[0]?.focus());
  };

  // ------------------------------------------------------------------ toolbar
  const part = (k: "search" | "view" | "newBin" | "newSmart" | "label"): boolean => {
    const o = props.toolbar;
    return o == null || o === true || (Array.isArray(o) && o.includes(k));
  };
  const toolbar = props.toolbar === false ? null : h(Toolbar, { class: "m-mb-toolbar", label: () => L().panel ?? t`Media bins` },
    part("search") && h(SearchBox, { value: query, size: "sm", debounce: 120, class: "m-mb-search", placeholder: () => L().search ?? t`Search names, tags, metadata` }),
    part("view") && h(Segmented, {
      size: "sm" as const, class: "m-mb-view", "aria-label": L().view ?? t`View`, value: live(view), onChange: (v: "grid" | "list" | null) => { if (v) setView(v); },
      options: live(() => [{ value: "grid", label: "", icon: gridIcon, title: L().grid ?? t`Grid` }, { value: "list", label: "", icon: listIcon, title: L().list ?? t`List` }]),
    }),
    part("newBin") && h(IconButton, { icon: folder, size: "sm", class: "m-mb-new-bin", label: () => L().newBin ?? t`New bin`, disabled: ro, onClick: newBin }),
    part("newSmart") && props.smartEditor !== false && h(IconButton, { icon: sparkles, size: "sm", class: "m-mb-new-smart", label: () => L().newSmart ?? t`New smart collection`, disabled: ro, onClick: () => editSmart(null) }),
    part("label") && h(Menu, { icon: tag, size: "sm", variant: "ghost", class: "m-mb-label-btn", label: () => L().label ?? t`Label`, items: labelItems, disabled: () => ro() || !selected().length }));

  // ------------------------------------------------------------------ items (grid cards / list rows)
  let itemsEl: HTMLElement | undefined;
  const itemAttrs = (iid: string, item: () => BinItem, extra: string, index: () => number): Record<string, unknown> => ({
    class: () => cx("m-mb-item", extra, selected().includes(iid) && "is-selected", !item().label && "is-unlabelled"),
    role: "option", "data-id": iid, "aria-selected": () => String(selected().includes(iid)), tabindex: () => (cursor() === iid || (!cursor() && index() === 0) ? "0" : "-1"),
    "aria-label": () => { const it = item(); return [nameOf(it), kindName(it), tc(durOf(it)), it.label ? colorName(it.label) : ""].filter(Boolean).join(", "); },
    "aria-posinset": () => String(index() + 1), "aria-setsize": () => String(shown().length),
    style: () => ({ "--m-mb-c": item().label ? tokenColor(item().label!) : null }),
    draggable: () => (ro() ? null : "true"),
    onClick: (e: MouseEvent) => pick(iid, e),
    onDblClick: () => open(iid),
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); if (!untrack(selected).includes(iid)) pick(iid, {}); openCtx(e.currentTarget as HTMLElement); },
    onDragStart: (e: DragEvent) => {
      if (ro()) { e.preventDefault(); return; }
      if (!untrack(selected).includes(iid)) pick(iid, {});
      const it = item();
      dragIds = targets(iid);
      const dt = e.dataTransfer;
      if (!dt) return;
      dt.effectAllowed = "copyMove";
      dt.setData(CLIP_MIME, JSON.stringify({ kind: it.kind, ref: it.ref, ...(it.in !== undefined ? { in: it.in } : {}), ...(it.out !== undefined ? { out: it.out } : {}) }));
      dt.setData(ITEMS_MIME, JSON.stringify(dragIds));
      dt.setData("text/plain", nameOf(it));
    },
    onDragEnd: () => { dragIds = null; hover(null); },
    ref: (el: HTMLElement) => {
      // touch and pen: the drag behaviour (a long press), so a finger can move items between bins too
      onCleanup(draggable(el, {
        hold: 350, disabled: ro, onPress: (e) => e.pointerType !== "mouse",
        onStart: () => { if (!untrack(selected).includes(iid)) pick(iid, {}); dragIds = targets(iid); el.classList.add("is-dragging"); },
        onMove: (q) => hover(rowAt(document.elementFromPoint?.(q.clientX, q.clientY) ?? null)),
        onEnd: (_q, cancelled) => { el.classList.remove("is-dragging"); const row = over, ids = dragIds ?? []; hover(null); dragIds = null; if (!cancelled && row) moveTo(ids, row.getAttribute("data-id") ?? "", row); },
      }));
      // the stripe glides to a new label colour
      let was = untrack(item).label;
      effect(() => {
        const l = item().label;
        if (l === was) return;
        was = l;
        const stripe = el.querySelector<HTMLElement>(".m-mb-stripe");
        if (stripe) untrack(() => run("label", stripe, { index: index() }, () => play(stripe, [{ transform: "scaleY(0)", opacity: 0.4 }, { transform: "scaleY(1)", opacity: 1 }], { duration: 380, easing: "expo" })));
      });
    },
  });
  const nameCell = (iid: string, item: () => BinItem): unknown => () => (renaming() === iid
    ? untrack(() => h(TextInput, {
      value: nameOf(item()), class: "m-mb-rename", "aria-label": L().rename ?? t`Rename`,
      ref: (x: HTMLInputElement) => queueMicrotask(() => { x.focus(); x.select?.(); }),
      onKeyDown: (e: KeyboardEvent) => {
        e.stopPropagation();
        if (e.key === "Enter") { e.preventDefault(); commitName(iid, (e.target as HTMLInputElement).value); itemsEl?.querySelector<HTMLElement>(".m-mb-item[tabindex='0']")?.focus(); }
        else if (e.key === "Escape") { e.preventDefault(); renaming.set(null); itemsEl?.querySelector<HTMLElement>(".m-mb-item[tabindex='0']")?.focus(); }
      },
      onBlur: (e: FocusEvent) => commitName(iid, (e.target as HTMLInputElement).value),
    }))
    : h(OverflowText, { class: "m-mb-name-text", text: () => nameOf(item()) }));
  const stars = (item: () => BinItem): unknown => (props.rating === false ? null : () => {
    const n = item().rating ?? 0;
    return n > 0 ? h("span", { class: "m-mb-stars", role: "img", "aria-label": L().stars?.(n) ?? t`${n} of 5 stars` },
      [1, 2, 3, 4, 5].map((i) => h("span", { class: cx("m-mb-star", i <= n && "is-on"), "aria-hidden": "true" }, glyph(starFilled)))) : null;
  });
  const enter = (el: HTMLElement, i: number): void => {
    const filtering = !!untrack(query).trim();
    const name = filtering ? "filter" : "items";
    queueMicrotask(() => run(name, el, { index: i }, () => play(el, filtering
      ? [{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }]
      : [{ opacity: 0, transform: "translateY(10px) scale(.97)" }, { opacity: 1, transform: "none" }],
    { duration: filtering ? 220 : 340, delay: Math.min(i, 20) * (filtering ? 14 : 26), easing: "expo" })));
  };
  const card = (item: () => BinItem, index: () => number): Element => {
    const iid = untrack(item).id;
    let thumb: HTMLElement | undefined, timeTag: HTMLElement | undefined;
    const scrub = (e: PointerEvent): void => {
      if (props.scrub === false || !thumb || !timeTag) return;
      const r = thumb.getBoundingClientRect();
      const x = clamp(r.width ? (e.clientX - r.left) / r.width : 0, 0, 1);
      setStyle(thumb, { "--m-mb-x": String(x) });
      thumb.classList.add("is-scrubbing");
      timeTag.textContent = tc((durOf(untrack(item)) ?? 0) * x);
    };
    const el = h("div", itemAttrs(iid, item, "m-mb-card", index),
      h("span", { class: "m-mb-stripe", "aria-hidden": "true" }),
      h("div", { class: "m-mb-thumb", "aria-hidden": "true", ref: (x: HTMLElement) => { thumb = x; }, onPointerMove: scrub, onPointerLeave: () => thumb?.classList.remove("is-scrubbing") },
        () => { const src = mediaOf(item())?.meta?.["thumb"]; return typeof src === "string" && src ? h("img", { src, alt: "", loading: "lazy", decoding: "async", draggable: "false" }) : h("span", { class: "m-mb-thumb-icon" }, kindIcon(item())); },
        h("span", { class: "m-mb-kind" }, () => kindIcon(item())),
        h(Badge, { size: "xs", variant: "solid", class: "m-mb-dur" }, () => tc(durOf(item()))),
        props.scrub === false ? null : h("span", { class: "m-mb-scrub" }, h("span", { class: "m-mb-scrub-time", ref: (x: HTMLElement) => { timeTag = x; } }))),
      h("div", { class: "m-mb-name" }, nameCell(iid, item), stars(item))) as HTMLElement;
    enter(el, untrack(index));
    return el;
  };
  const row = (item: () => BinItem, index: number): Element => {
    const iid = untrack(item).id;
    const meta = (k: string): string => String(item().meta?.[k] ?? "");
    return h("div", itemAttrs(iid, item, "m-mb-row", () => index),
      h("span", { class: "m-mb-stripe", "aria-hidden": "true" }),
      h("span", { class: "m-mb-kind", "aria-hidden": "true" }, () => kindIcon(item())),
      h("span", { class: "m-mb-name" }, nameCell(iid, item)),
      h("span", { class: "m-mb-col m-mb-tc" }, () => tc(durOf(item()))),
      h("span", { class: "m-mb-col m-mb-col-label" }, () => (item().label ? h(Swatch, { color: item().label, size: "xs", shape: "circle", label: colorName(item().label!) }) : null)),
      h("span", { class: "m-mb-col m-mb-tags" }, h(OverflowText, { text: () => (item().tags ?? []).join(", ") })),
      h("span", { class: "m-mb-col" }, () => meta("camera")),
      h("span", { class: "m-mb-col" }, () => meta("scene")));
  };
  const emptyState = (): unknown => h(Empty, { size: "sm", class: "m-mb-empty", title: () => (query().trim() ? L().noMatch?.(query().trim()) ?? t`Nothing matches "${query().trim()}"` : L().empty ?? t`This bin is empty`) });
  const gridView = (): unknown => h("div", { class: "m-mb-grid", role: "listbox", "aria-multiselectable": "true", "aria-label": () => L().items ?? t`Items` },
    h(For<BinItem>, { each: shown, key: "id", fallback: emptyState(), children: card }));
  const listView = (): unknown => [
    h("div", { class: "m-mb-row m-mb-head", "aria-hidden": "true" }, h("span", null), h("span", null), h("span", { class: "m-mb-name" }, () => L().name ?? t`Name`),
      h("span", { class: "m-mb-col m-mb-tc" }, () => L().duration ?? t`Duration`), h("span", { class: "m-mb-col" }, () => L().label ?? t`Label`), h("span", { class: "m-mb-col" }, () => L().tags ?? t`Tags`),
      h("span", { class: "m-mb-col" }, () => L().camera ?? t`Camera`), h("span", { class: "m-mb-col" }, () => L().scene ?? t`Scene`)),
    () => (shown().length ? null : emptyState()),
    h(VirtualList<BinItem>, { items: shown, key: (it: BinItem) => it.id, role: "listbox", label: () => L().items ?? t`Items`, estimate: 36, class: "m-mb-list", render: row }),
  ];
  const keys = (e: KeyboardEvent): void => {
    lastKey = e;
    const tg = e.target as Element;
    const el = tg.closest?.(".m-mb-item") as HTMLElement | null;
    if (!el || tg.closest("input, textarea")) return;
    const iid = el.getAttribute("data-id") ?? "";
    if (e.key === "Enter") { e.preventDefault(); open(iid); }
    else if (e.key === "F2" && !ro()) { e.preventDefault(); renaming.set(iid); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(iid); }
    else if (e.key === " ") { e.preventDefault(); pick(iid, { ctrlKey: true }); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") { e.preventDefault(); setSelected(order()); }
    else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { e.preventDefault(); if (!untrack(selected).includes(iid)) pick(iid, {}); openCtx(el); }
  };
  const items = h("div", {
    class: "m-mb-items", onKeyDown: keys,
    ref: (x: HTMLElement) => {
      itemsEl = x;
      onCleanup(rovingFocus(x, {
        orientation: "both", selector: ".m-mb-item",
        onMove: (el) => {
          const iid = el.getAttribute("data-id") ?? "";
          const k = lastKey;
          if (k?.ctrlKey || k?.metaKey) { cursor.set(iid); return; }
          pick(iid, { shiftKey: !!k?.shiftKey });
        },
      }));
      onCleanup(dropzone(x, { onFiles: (files) => props.onImport?.(files, untrack(bin)), disabled: () => ro() || !props.onImport }));
    },
  }, () => (view() === "list" ? untrack(listView) : untrack(gridView)),
  props.onImport ? h("div", { class: "m-mb-drop", "aria-hidden": "true" }, () => L().drop ?? t`Drop files to import them into this bin`) : null);

  // ------------------------------------------------------------------ info strip (the selected item's metadata, edited in place)
  const kv = (label: string, body: unknown): Element => h("div", { class: "m-mb-kv" }, h("dt", null, label), h("dd", null, body));
  const field = (label: string, value: () => string, commit: (v: string) => void): Element => kv(label, h(TextInput, {
    value: live(value), class: "m-mb-kv-input", "aria-label": label, readonly: live(ro),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter") commit((e.target as HTMLInputElement).value); },
    onBlur: (e: FocusEvent) => commit((e.target as HTMLInputElement).value),
  }));
  const parse = (was: unknown, v: string): string | number | boolean => (typeof was === "number" && v.trim() !== "" && isFinite(Number(v)) ? Number(v) : typeof was === "boolean" ? v.trim() === "true" : v);
  const info = props.info === false ? null : h("dl", { class: "m-mb-info", "aria-label": () => L().infoHint ?? t`Item info` }, () => {
    const ids = selected();
    if (ids.length !== 1) return h("p", { class: "m-mb-info-hint" }, () => (ids.length ? L().selectedCount?.(ids.length) ?? t`${formatCount(ids.length)} items selected` : L().infoHint ?? t`Select an item to see and edit its metadata.`));
    const iid = ids[0]!;
    return untrack(() => {
      const it = itemMap().get(iid);
      if (!it) return null;
      const cur = (): BinItem | undefined => itemMap().get(iid);
      const patch = (x: Parameters<typeof updateItems>[2]): void => update(updateItems(untrack(get), [iid], x));
      return [
        field(L().name ?? t`Name`, () => (cur() ? nameOf(cur()!) : ""), (v) => { if (v.trim() && v !== nameOf(untrack(cur)!)) patch({ name: v.trim() }); }),
        kv(L().kind ?? t`Kind`, h("span", { class: "m-mb-kv-kind" }, kindIcon(it), kindName(it))),
        kv(L().duration ?? t`Duration`, h("span", { class: "m-mb-tc" }, () => tc(cur() ? durOf(cur()!) : undefined))),
        it.kind === "subclip" ? kv(L().inPoint ?? t`In`, h("span", { class: "m-mb-tc" }, tc(it.in))) : null,
        it.kind === "subclip" ? kv(L().outPoint ?? t`Out`, h("span", { class: "m-mb-tc" }, tc(it.out))) : null,
        field(L().tags ?? t`Tags`, () => (cur()?.tags ?? []).join(", "), (v) => { const tags = v.split(",").map((x) => x.trim()).filter(Boolean); if (tags.join() !== (untrack(cur)?.tags ?? []).join()) patch({ tags }); }),
        props.rating === false ? null : kv(L().rating ?? t`Rating`, h("span", { class: "m-mb-rate", role: "group", "aria-label": L().rating ?? t`Rating` },
          [1, 2, 3, 4, 5].map((n) => h(IconButton, {
            icon: starFilled, size: "xs", class: () => cx("m-mb-rate-star", (cur()?.rating ?? 0) >= n && "is-on"), label: () => L().rate?.(n) ?? t`Rate ${n} of 5`,
            pressed: () => (cur()?.rating ?? 0) >= n, disabled: ro, onClick: () => patch({ rating: untrack(cur)?.rating === n ? 0 : n }),
          })))),
        ...Object.keys(it.meta ?? {}).filter((k) => k !== "thumb").map((k) => field(k, () => String(cur()?.meta?.[k] ?? ""), (v) => {
          const was = untrack(cur)?.meta?.[k];
          if (String(was ?? "") !== v) patch({ meta: { [k]: parse(was, v) } });
        })),
      ];
    });
  });

  // ------------------------------------------------------------------ smart-collection editor
  const draft = signal<SmartCollection | null>(null);
  const editSmart = (c: SmartCollection | null): void => {
    if (ro() || props.smartEditor === false) return;
    draft.set(c ? structuredClone(c) : { id: newId("sc"), name: L().newSmartName ?? t`New smart collection`, match: "all", rules: [{ field: "kind", op: "is", value: "media" }] });
  };
  const setDraft = (fn: (c: SmartCollection) => SmartCollection): void => { const c = untrack(draft); if (c) draft.set(fn(c)); };
  const setRule = (i: number, x: Partial<Rule>): void => setDraft((c) => ({ ...c, rules: c.rules.map((r, j) => (j === i ? { ...r, ...x } : r)) }));
  const saveSmart = (): void => {
    const c = untrack(draft);
    if (!c) return;
    const rules = c.rules.map((r) => ({ ...r, value: r.op === ">" || r.op === "<" ? Number(r.value) || 0 : r.value }));
    const s = untrack(get), next = { ...c, name: c.name.trim() || (L().newSmartName ?? t`New smart collection`), rules };
    update({ ...s, smart: s.smart.some((x) => x.id === c.id) ? s.smart.map((x) => (x.id === c.id ? next : x)) : [...s.smart, next] });
    draft.set(null);
    openBin(c.id);
  };
  const ruleShape = computed(() => draft()?.rules.length ?? 0);
  const opName = (op: RuleOp): string => L().opName?.(op) ?? ({ is: t`is`, not: t`is not`, contains: t`contains`, starts: t`starts with`, ">": t`more than`, "<": t`less than`, has: t`has` } as Record<RuleOp, string>)[op];
  const smartDialog = props.smartEditor === false ? null : h(Dialog, {
    open: () => !!draft(), onClose: () => draft.set(null), title: () => L().smartTitle ?? t`Smart collection`, size: "md", class: "m-mb-smart",
    footer: [
      h(Button, { variant: "secondary", class: "m-mb-smart-cancel", onClick: () => draft.set(null) }, () => L().cancel ?? t`Cancel`),
      h(Button, { variant: "primary", class: "m-mb-smart-save", onClick: saveSmart }, () => L().save ?? t`Save`),
    ],
    children: () => (draft() ? untrack(() => [
      h("div", { class: "m-mb-smart-head" },
        h(TextInput, { value: live(() => draft()?.name ?? ""), "aria-label": L().name ?? t`Name`, class: "m-mb-smart-name", onChange: (v: string) => setDraft((c) => ({ ...c, name: v })) }),
        h(Segmented, {
          size: "sm" as const, "aria-label": L().match ?? t`Match`, value: live(() => draft()?.match ?? "all"), onChange: (v: "all" | "any" | null) => { if (v) setDraft((c) => ({ ...c, match: v })); },
          options: live(() => [{ value: "all", label: L().matchAll ?? t`All rules` }, { value: "any", label: L().matchAny ?? t`Any rule` }]),
        })),
      h("div", { class: "m-mb-rules", role: "list" }, () => {
        const n = ruleShape();
        return untrack(() => Array.from({ length: n }, (_, i) => h("div", { class: "m-mb-rule", role: "listitem" },
          h(ChoicePicker, { "aria-label": L().field ?? t`Field`, value: live(() => draft()?.rules[i]?.field ?? "name"), options: (props.fields ?? FIELDS).map((f) => ({ value: f, label: f })), onChange: (v: string | null) => { if (v) setRule(i, { field: v }); } }),
          h(ChoicePicker, { "aria-label": L().op ?? t`Condition`, kind: "combobox" as const, value: live(() => draft()?.rules[i]?.op ?? "is"), options: OPS.map((o) => ({ value: o, label: opName(o) })), onChange: (v: RuleOp | null) => { if (v) setRule(i, { op: v }); } }),
          h(TextInput, { "aria-label": L().value ?? t`Value`, class: "m-mb-rule-value", value: live(() => String(draft()?.rules[i]?.value ?? "")), onChange: (v: string) => setRule(i, { value: v }) }),
          h(IconButton, { icon: trash, size: "sm", variant: "ghost", label: () => L().removeRule ?? t`Remove rule`, onClick: () => setDraft((c) => ({ ...c, rules: c.rules.filter((_, j) => j !== i) })) }))));
      }),
      h(Button, { variant: "ghost", size: "sm", icon: plus, class: "m-mb-add-rule", onClick: () => setDraft((c) => ({ ...c, rules: [...c.rules, { field: "name", op: "contains", value: "" }] })) }, () => L().addRule ?? t`Add rule`),
    ]) : null),
  });

  return h("div", {
    class: () => cx("m-mb", `is-${view()}`, props.tree === false && "is-no-tree", ro() && "is-readonly", val(props.class)), id,
    role: "group", "aria-label": () => props["aria-label"] ?? L().panel ?? t`Media bins`,
  },
  tree,
  h("div", { class: "m-mb-main" }, crumbs, toolbar, items, info),
  ctxMenu, smartDialog);
}
