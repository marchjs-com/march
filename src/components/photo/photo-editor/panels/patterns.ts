// The Patterns panel: the editor's patterns (ed.shared.patterns: the built-in ones plus the ones you define) as a grid
// of tiled thumbnails. A click makes it the pattern of every tool that paints one (Paint Bucket's pattern fill,
// Pattern Stamp, the Healing Brush's pattern source); "Define from selection" turns the selected pixels of the
// visible image (or the whole canvas) into a new pattern; rename (F2) and delete (Delete, the bin, the menu).
import { signal, computed, untrack, effect } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { Swatch } from "../../../forms/swatch/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import { builtinPatterns, renderPattern, renderRegion, type ImageDocument, type Pattern } from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { Editor } from "../editor.ts";
import { CICONS, kept, pop, gridKeys, columnsOf, shortId, renameField, paintCanvas, onIdleFrame, toolsWith } from "./creative-common.ts";

/** Largest side of a pattern made from a selection. */
export const MAX_PATTERN = 1024;
const BUILTIN = new Set(builtinPatterns().map((p) => p.id));

/**
 * A pattern from the visible image inside the selection (or the whole canvas): straight RGBA, the selection's soft
 * edge as alpha. Null when there is nothing to take or it is larger than MAX_PATTERN on a side.
 */
export function patternFromSelection(doc: ImageDocument, name: string): Pattern | null {
  const r = doc.selection ? doc.selection.bounds() : doc.bounds;
  if (!r || r.w < 1 || r.h < 1 || r.w > MAX_PATTERN || r.h > MAX_PATTERN) return null;
  const px = renderRegion(doc, r), sel = doc.selection;
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
    const i = (y * r.w + x) * 4;
    let a = px[i + 3]!;
    if (a > 0) { px[i] = px[i]! / a; px[i + 1] = px[i + 1]! / a; px[i + 2] = px[i + 2]! / a; }
    if (sel) a *= sel.get(r.x + x, r.y + y) / 255;
    px[i + 3] = a;
  }
  return { id: shortId("pat"), name, width: r.w, height: r.h, pixels: px };
}

/** The panel state: the pattern list (mirrored into ed.shared.patterns, where the tools read it) and the pick. */
export function patternState(ed: Editor) {
  const list = kept<Pattern[]>(ed, "patterns.list", () => (ed.shared.patterns as Pattern[] | undefined) ?? builtinPatterns());
  const picked = kept<string>(ed, "patterns.picked", () => String(ed.options("pattern-stamp").pattern ?? "checker"));
  const save = (next: Pattern[]): void => { list.set(next); ed.shared.patterns = next; };
  return {
    list, picked,
    builtin: (id: string): boolean => BUILTIN.has(id),
    pick(id: string): void {
      picked.set(id);
      for (const tool of toolsWith("pattern")) ed.setOption("pattern", id, tool);
    },
    add(p: Pattern): void { save([...untrack(list), p]); },
    remove(id: string): Pattern | null {
      const p = untrack(list).find((x) => x.id === id);
      if (!p || BUILTIN.has(id)) return null;
      save(untrack(list).filter((x) => x.id !== id));
      return p;
    },
    rename(id: string, name: string): void { save(untrack(list).map((x) => (x.id === id ? { ...x, name } : x))); },
  };
}

const THUMB = { sm: 32, lg: 56 } as const;

export default function PatternsPanel(ed: Editor): Element {
  const st = patternState(ed);
  const query = signal("");
  const size = kept<"sm" | "lg">(ed, "patterns.size", () => "lg");
  const renaming = signal<{ id: string; name: string } | null>(null);
  const nameOf = (p: Pattern): string => t(p.name ?? p.id);
  const shown = computed(() => { const q = query().trim().toLowerCase(); return st.list().filter((p) => !q || nameOf(p).toLowerCase().includes(q) || (p.name ?? "").toLowerCase().includes(q)); });
  let grid: HTMLElement | undefined;

  const pick = (p: Pattern, el?: Element | null): void => { st.pick(p.id); pop(ed, el); ed.announce(t`Pattern ${nameOf(p)}`); };
  const remove = (id: string): void => {
    if (st.builtin(id)) { ed.announce(t`Built-in patterns stay`); return; }
    const p = st.remove(id);
    if (p) { ed.announce(t`Pattern ${nameOf(p)} deleted`); if (untrack(st.picked) === id) st.pick("checker"); }
  };
  const startRename = (id: string): void => { const p = untrack(st.list).find((x) => x.id === id); if (p) renaming.set({ id, name: nameOf(p) }); };
  const define = (): void => {
    const d = ed.doc;
    if (!d) { ed.announce(t`Open a document first`); return; }
    const p = patternFromSelection(d, t`Pattern ${untrack(st.list).length + 1}`);
    if (!p) { ed.announce(t`Select an area up to ${MAX_PATTERN} pixels on a side`); return; }
    st.add(p);
    st.pick(p.id);
    ed.announce(t`Pattern defined: ${p.width} × ${p.height} pixels`);
    queueMicrotask(() => pop(ed, grid?.querySelector(`[data-id="${p.id}"]`)));
  };

  const tile = (p: Pattern, first: boolean): unknown => {
    const canvas = h("canvas", { class: "m-pe-pat-canvas", width: "1", height: "1", "aria-hidden": "true" }) as HTMLCanvasElement;
    // drawn on a coming frame at the tile size (patterns tile from their origin)
    effect(() => {
      const n = THUMB[size()];
      onIdleFrame(canvas, () => {
        const out = new Float32Array(n * n * 4), scale = Math.min(1, (n * 1.5) / Math.max(p.width, p.height));
        renderPattern(p, scale, { x: 0, y: 0, w: n, h: n }, out);
        paintCanvas(canvas, out, n, n);
      });
    });
    return h(Swatch, {
      class: "m-pe-pat-tile", size: () => (size() === "lg" ? "lg" : "md"), shape: "square",
      label: () => `${nameOf(p)} · ${p.width} × ${p.height}`, "m:tip": () => `${nameOf(p)} · ${p.width} × ${p.height}`,
      tabindex: first ? "0" : "-1", "data-id": p.id,
      selected: () => st.picked() === p.id,
      onClick: (e: MouseEvent) => pick(p, e.currentTarget as Element),
      onDblClick: () => startRename(p.id),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(p.id); }
        else if (e.key === "F2") { e.preventDefault(); startRename(p.id); }
      },
    }, canvas);
  };

  const ctxItems = (target: Element): readonly import("../../../actions/menu/index.ts").MenuItem[] => {
    const id = target.closest?.("[data-id]")?.getAttribute("data-id");
    const p = id ? untrack(st.list).find((x) => x.id === id) : null;
    if (!p) return [];
    return [
      { label: t`Use pattern`, onSelect: () => pick(p) },
      "-",
      { label: t`Rename pattern…`, onSelect: () => startRename(p.id) },
      { label: t`Delete pattern`, danger: true, disabled: st.builtin(p.id), onSelect: () => remove(p.id) },
    ];
  };

  return h("div", { class: "m-pe-creative m-pe-patterns", role: "region", "aria-label": t`Patterns` },
    h("div", { class: "m-pe-c-toolbar" },
      h(SearchBox, { size: "sm", class: "m-pe-c-search", label: t`Search patterns`, placeholder: t`Name`, value: query, setValue: (v: string) => query.set(v) }),
      h(Segmented<"sm" | "lg">, { size: "sm", "aria-label": t`Thumbnail size`, options: [{ value: "sm", icon: CICONS.small, title: t`Small`, label: "" }, { value: "lg", icon: CICONS.big, title: t`Large`, label: "" }], get value() { return size(); }, setValue: (v: "sm" | "lg" | null) => { if (v) size.set(v); } })),
    () => { const r = renaming(); return r ? untrack(() => renameField(t`Pattern name`, r.name, (name) => { renaming.set(null); if (name) { st.rename(r.id, name); ed.announce(t`Renamed to ${name}`); } })) : null; },
    h(ContextMenu, { class: "m-pe-c-body", label: t`Pattern`, items: ctxItems, when: (el: Element) => !!el.closest?.("[data-id]") },
      () => (shown().length
        ? untrack(() => h("div", {
          class: () => cx("m-pe-c-tiles m-pe-pat-grid", `is-${size()}`), role: "group", "aria-label": t`Patterns`, ref: (x: HTMLElement) => { grid = x; },
          onKeyDown: (e: KeyboardEvent) => gridKeys(e, grid, ".m-pe-pat-tile", columnsOf(grid)),
        }, () => { size(); return shown().map((p, k) => untrack(() => tile(p, k === 0))); }))
        : h(Empty, { size: "sm", title: () => (query() ? t`No match` : t`No patterns`) }))),
    h("div", { class: "m-pe-c-footer" },
      h("span", { class: "m-pe-c-footer-text" }, () => { const p = st.list().find((x) => x.id === st.picked()); return p ? t`Current: ${nameOf(p)}` : ""; }),
      h(IconButton, { icon: CICONS.rename, size: "sm", variant: "ghost", label: t`Rename pattern`, onClick: () => startRename(untrack(st.picked)) }),
      h(IconButton, { icon: CICONS.selection, size: "sm", variant: "ghost", label: t`Define pattern from the selection`, disabled: () => !ed.active(), onClick: define }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete pattern`, disabled: () => st.builtin(st.picked()), onClick: () => remove(untrack(st.picked)) })));
}
