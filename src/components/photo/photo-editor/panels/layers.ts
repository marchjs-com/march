// The Layers panel: filter row, blend mode / opacity / fill, locks, the layer tree (groups and artboards fold open,
// live thumbnails, layer and vector mask thumbnails, clipping, links, effects listed under their layer, color tags,
// kind badges), inline rename, multi-select, drag to reorder (in and out of groups) with a FLIP of the rows, keyboard
// (↑ ↓ select, Ctrl+↑ ↓ move, ← → fold, Space visibility, F2 / Enter rename, Delete), a context menu and the bottom bar.
// Every change is one undo step and is announced.
import { signal, untrack, effect, onCleanup } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { For } from "../../../../dom/for.ts";
import { t } from "../../../../core/i18n.ts";
import { cx, setStyle, onVisible } from "../../../../core/util.ts";
import { flip } from "../../../../motion/flip.ts";
import { play } from "../../../../motion/play.ts";
import { pointerDrag } from "../../../../behaviors/drag/drag.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Chevron } from "../../../actions/chevron/index.ts";
import { svgIcon, defineIcon, type IconDef } from "../../../../icons/svg.ts";
import { Menu, type MenuItem } from "../../../actions/menu/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import { Select } from "../../../forms/select/index.ts";
import { TextInput } from "../../../forms/text-input/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import {
  BLEND_GROUPS, BLEND_LABELS, COLOR_TAGS, FX_DEFAULTS, activeEffects, hasRaster, isContainer, newId, select,
  type BlendMode, type ColorTag, type ImageDocument, type Layer, type LayerKind, type LayerStyle,
} from "../../../../image/doc/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, layerSig, layerThumb, maskThumb, paintPixels, paintPath, fitSize, soon, canvasEl, scrubField, moving, cssColor, chip } from "./common.ts";
import { addAdjustment, ADJUSTMENTS, adjustmentAvailable } from "./adjustments.ts";

// ——— vocabulary ———

export const KIND_LABELS: Record<LayerKind, string> = {
  pixel: "Pixel layer", text: "Text layer", shape: "Shape layer", fill: "Fill layer", adjustment: "Adjustment layer",
  group: "Group", smart: "Smart object", artboard: "Artboard",
};
const KIND_ICON: Partial<Record<LayerKind, IconDef>> = {
  text: ICONS.type, shape: ICONS.shape, smart: ICONS.smart, fill: ICONS.fill, adjustment: ICONS.adjust, group: ICONS.folder, artboard: ICONS.artboardTool,
};
/** The bent arrow of a clipped layer. */
const CLIP_ICON = defineIcon("pe-clip", ["M7 4v8a4 4 0 0 0 4 4h7", "M15 13l3 3-3 3"]);
export const FX_LABELS: Record<string, string> = {
  dropShadow: "Drop Shadow", innerShadow: "Inner Shadow", outerGlow: "Outer Glow", innerGlow: "Inner Glow", bevel: "Bevel & Emboss",
  satin: "Satin", colorOverlay: "Color Overlay", gradientOverlay: "Gradient Overlay", patternOverlay: "Pattern Overlay", stroke: "Stroke",
};
const FX_KEYS = Object.keys(FX_LABELS) as (keyof LayerStyle)[];
const TAG_COLORS: Record<ColorTag, string> = { none: "transparent", red: "var(--m-danger)", orange: "var(--m-brand-orange, var(--m-cat-1))", yellow: "var(--m-brand-gold, var(--m-warn))", green: "var(--m-success)", blue: "var(--m-brand-blue, var(--m-info))", violet: "var(--m-brand-purple, var(--m-cat-4))", gray: "var(--m-text-2)" };
export const TAG_LABELS: Record<ColorTag, string> = { none: "No Color", red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", violet: "Violet", gray: "Gray" };

export type FilterBy = "kind" | "name" | "effect" | "mode" | "attribute" | "color";
export interface LayerFilter { on: boolean; by: FilterBy; value: string }
const ATTRS: Record<string, string> = { visible: "Visible", hidden: "Hidden", locked: "Locked", empty: "Empty", clipped: "Clipping mask", mask: "Layer mask", "vector-mask": "Vector mask", effects: "Effects", linked: "Linked" };

/** Does a layer pass the filter? */
export function matches(d: ImageDocument, l: Layer, f: LayerFilter): boolean {
  if (!f.on || (!f.value && f.by !== "name")) return true;
  const v = f.value;
  switch (f.by) {
    case "kind": return l.kind === v;
    case "name": return !v || l.name.toLowerCase().includes(v.toLowerCase());
    case "effect": return activeEffects(l.styles).includes(v);
    case "mode": return l.blend === v;
    case "color": return l.color === v;
    case "attribute":
      switch (v) {
        case "visible": return d.visibleInTree(l.id);
        case "hidden": return !l.visible;
        case "locked": return l.locks.pixels || l.locks.position || l.locks.transparency || l.locks.artboard;
        case "empty": return hasRaster(l) && !l.raster.bounds();
        case "clipped": return l.clip;
        case "mask": return !!l.mask;
        case "vector-mask": return !!l.vectorMask;
        case "effects": return activeEffects(l.styles).length > 0;
        case "linked": return !!l.data?.link;
      }
  }
  return true;
}

export interface Row { key: string; id: string; depth: number; fx?: string | undefined }

/** The rows shown, top of the stack first: folded containers hide their children; effects follow their layer. */
export function layerRows(d: ImageDocument, f: LayerFilter, openFx: ReadonlySet<string>): Row[] {
  const out: Row[] = [];
  const visit = (list: Layer[], depth: number): boolean => {
    let any = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const l = list[i]!, at = out.length;
      let inner = false;
      out.push({ key: l.id, id: l.id, depth });
      const fx = l.styles ? FX_KEYS.filter((k) => l.styles![k] != null && k !== "scale" && k !== "enabled") : [];
      if (fx.length && openFx.has(l.id)) {
        out.push({ key: `${l.id}:fx`, id: l.id, depth: depth + 1, fx: "" });
        for (const k of fx) out.push({ key: `${l.id}:fx:${k}`, id: l.id, depth: depth + 1, fx: k });
      }
      if (isContainer(l) && (!l.collapsed || f.on)) inner = visit(l.children, depth + 1);
      if (!matches(d, l, f) && !inner) out.length = at;
      else any = true;
    }
    return any;
  };
  visit(d.layers, 0);
  return out;
}

/** Stack order of ids, bottom first. */
const stackOrder = (d: ImageDocument, ids: string[]): string[] => { const all = d.all().map((l) => l.id); return [...ids].sort((a, b) => all.indexOf(a) - all.indexOf(b)); };

/** Move layers above / below / into a target layer (keeps their order; skips the background and impossible moves). */
export function moveLayers(d: ImageDocument, ids: string[], target: string, where: "above" | "below" | "into"): void {
  const movable = stackOrder(d, ids).filter((id) => id !== target && !(d.find(id) && d.isBackground(d.find(id)!)));
  if (where === "into") { for (const id of movable) { const tl = d.find(target); if (tl && isContainer(tl)) d.move(id, target, tl.children.length); } return; }
  const list = where === "above" ? [...movable].reverse() : movable;
  for (const id of list) {
    const loc = d.locate(target);
    if (!loc) return;
    if (where === "below" && loc.parent === null && loc.index === 0 && d.isBackground(loc.list[0]!)) return;
    d.move(id, loc.parent?.id ?? null, where === "above" ? loc.index + 1 : loc.index);
  }
}

// ——— the panel ———

export default function LayersPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-layers", t`Layers`, (e) => layersOf(ed, e));
}

function layersOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const filter = signal<LayerFilter>({ on: false, by: "kind", value: "" });
  const renaming = signal<string | null>(null);
  const openFx = signal<Set<string>>(new Set());
  /** Paint target: the layer or its mask (mirrors ed.shared.target for the highlight). */
  const target = signal<"layer" | "mask">((ed.shared.target as "layer" | "mask" | undefined) ?? "layer");
  const showMask = signal<string | null>(null);
  const S = (): number => e.srev();
  const active = (): Layer | null => { S(); return doc.active; };
  const sel = (): string[] => { S(); return doc.selected.length ? doc.selected : doc.activeId ? [doc.activeId] : []; };
  const rows = (): Row[] => { S(); return layerRows(doc, filter(), openFx()); };
  let tree!: HTMLElement;

  /** Selection is view state (no history step): change it in place and tell everyone. */
  const choose = (id: string, add = false, range = false): void => {
    doc.setActive(id, add, range);
    setTarget("layer");
    doc.invalidate(null, true);
  };
  const setTarget = (v: "layer" | "mask"): void => { ed.shared.target = v; target.set(v); };
  const name = (id: string): string => doc.find(id)?.name ?? "";
  const focusRow = (id: string | null): void => { if (id) queueMicrotask(() => (tree?.querySelector(`[data-id="${id}"]`) as HTMLElement | null)?.focus()); };
  /** A structural change with the rows gliding to their new places. */
  const reorder = (label: string, fn: (d: ImageDocument) => void): void => {
    const run = (): void => { ed.change(label, fn); };
    if (moving(ed) && tree) flip([...tree.querySelectorAll(".m-pe-lrow")], run, { duration: 220 }); else run();
  };

  // ——— header: filter, blend, opacity, locks, fill ———
  const KINDS: LayerKind[] = ["pixel", "adjustment", "text", "shape", "smart", "fill", "group", "artboard"];
  const filterValue = (): unknown => {
    const f = filter();
    const setV = (v: unknown): void => { filter.set({ ...untrack(filter), value: String(v ?? ""), on: true }); };
    const sel_ = (opts: { value: string; label: string }[]): unknown => h(Select, { size: "sm", class: "m-pe-lfilter-value", "aria-label": t`Filter value`, placeholder: t`Any`, options: opts, get value() { return filter().value || null; }, setValue: setV });
    switch (f.by) {
      case "name": return untrack(() => h(SearchBox, { size: "sm", class: "m-pe-lfilter-value", label: t`Filter by name`, placeholder: t`Name`, get value() { return filter().value; }, setValue: setV }));
      case "kind": return untrack(() => sel_(KINDS.map((k) => ({ value: k, label: t(KIND_LABELS[k]) }))));
      case "effect": return untrack(() => sel_(FX_KEYS.map((k) => ({ value: k, label: t(FX_LABELS[k]!) }))));
      case "mode": return untrack(() => sel_(BLEND_GROUPS.flat().map((m) => ({ value: m, label: t(BLEND_LABELS[m]) }))));
      case "attribute": return untrack(() => sel_(Object.entries(ATTRS).map(([value, label]) => ({ value, label: t(label) }))));
      case "color": return untrack(() => sel_(COLOR_TAGS.map((c) => ({ value: c, label: t(TAG_LABELS[c]) }))));
    }
  };
  const filterRow = h("div", { class: "m-pe-lfilter", role: "group", "aria-label": t`Filter layers` },
    h(Select, {
      size: "sm" as const, placeholder: false as const, "aria-label": t`Filter by`, class: "m-pe-lfilter-by",
      options: () => [["kind", t`Kind`], ["name", t`Name`], ["effect", t`Effect`], ["mode", t`Mode`], ["attribute", t`Attribute`], ["color", t`Color`]].map(([value, label]) => ({ value, label })),
      get value() { return filter().by; }, setValue: (v: unknown) => { filter.set({ on: untrack(filter).on, by: (v as FilterBy | null) ?? "kind", value: "" }); },
    }),
    () => { filter().by; return filterValue(); },
    h(IconButton, { icon: ICONS.eye, size: "sm", variant: "ghost", class: "m-pe-lfilter-on", label: t`Filtering on`, pressed: () => filter().on, onClick: () => { const f = untrack(filter); filter.set({ ...f, on: !f.on }); ed.announce(f.on ? t`Filter off` : t`Filter on`); } }),
  );

  const blendOptions = (): { value: string; label: string; disabled?: boolean }[] => {
    const l = active();
    const out: { value: string; label: string; disabled?: boolean }[] = [];
    if (l && isContainer(l)) out.push({ value: "pass-through", label: t`Pass Through` });
    BLEND_GROUPS.forEach((g, i) => {
      if (i || out.length) out.push({ value: `—${i}`, label: "──────────", disabled: true });
      for (const m of g) out.push({ value: m, label: t(BLEND_LABELS[m]) });
    });
    return out;
  };
  const forSel = (d: ImageDocument, fn: (l: Layer) => void): void => { for (const id of d.selected.length ? d.selected : d.activeId ? [d.activeId] : []) { const l = d.find(id); if (l) fn(l); } };
  const noLayer = (): boolean => !active();
  const blend = h(Select, {
    size: "sm" as const, placeholder: false as const, class: "m-pe-lblend", "aria-label": t`Blend mode`, options: blendOptions, get disabled() { return noLayer(); },
    get value() { return active()?.blend ?? "normal"; },
    setValue: (v: unknown) => { if (typeof v !== "string" || v.startsWith("—")) return; ed.change("Blending Change", (d) => forSel(d, (l) => { l.blend = v as BlendMode; })); ed.announce(t`Blend mode: ${t(BLEND_LABELS[v as BlendMode] ?? "Pass Through")}`); },
  });
  const opacity = scrubField(ed, { label: t`Opacity`, step: "Opacity Change", min: 0, max: 1, scale: 100, step_: 0.01, suffix: "%", get: () => active()?.opacity ?? 1, set: (d, v) => forSel(d, (l) => { l.opacity = v; }), disabled: noLayer });
  const fill = scrubField(ed, { label: t`Fill`, step: "Fill Opacity Change", min: 0, max: 1, scale: 100, step_: 0.01, suffix: "%", get: () => active()?.fill ?? 1, set: (d, v) => forSel(d, (l) => { l.fill = v; }), disabled: noLayer });

  type LockKey = "transparency" | "pixels" | "position" | "artboard";
  const LOCKS: [LockKey | "all", string, unknown][] = [
    ["transparency", "Lock transparent pixels", ICONS.lockTransparency], ["pixels", "Lock image pixels", ICONS.lockPixels],
    ["position", "Lock position", ICONS.lockPosition], ["artboard", "Prevent auto-nesting in artboards", ICONS.artboardTool], ["all", "Lock all", ICONS.lockAll],
  ];
  const isLocked = (k: LockKey | "all"): boolean => { const l = active(); if (!l) return false; return k === "all" ? l.locks.transparency && l.locks.pixels && l.locks.position && l.locks.artboard : l.locks[k]; };
  const locks = h("div", { class: "m-pe-llocks", role: "group", "aria-label": t`Lock` },
    h("span", { class: "m-pe-lbl" }, t`Lock`),
    ...LOCKS.map(([k, label, icon]) => h(IconButton, {
      icon, size: "sm", variant: "ghost", label: t(label), pressed: () => isLocked(k), disabled: noLayer,
      onClick: () => {
        const on = !isLocked(k);
        ed.change(on ? "Lock" : "Unlock", (d) => forSel(d, (l) => { l.locks = k === "all" ? { transparency: on, pixels: on, position: on, artboard: on } : { ...l.locks, [k]: on }; }));
        ed.announce(on ? t`${t(label)}: on` : t`${t(label)}: off`);
      },
    })),
  );

  // ——— visibility (click, Alt+click solo, drag down the column) ———
  let eyeDrag: { on: boolean; done: Set<string> } | null = null;
  const setVisible = (d: ImageDocument, id: string, on: boolean): void => { const l = d.find(id); if (l) l.visible = on; };
  const solo = (id: string): void => {
    const others = doc.all().filter((l) => l.id !== id && !isAncestor(doc, l.id, id));
    const anyOn = others.some((l) => l.visible);
    ed.change(anyOn ? "Show Only This Layer" : "Show All Layers", (d) => { for (const l of others) setVisible(d, l.id, !anyOn); setVisible(d, id, true); });
    ed.announce(anyOn ? t`Only ${name(id)} visible` : t`All layers visible`);
  };
  const toggleEye = (id: string): void => {
    const l = doc.find(id);
    if (!l) return;
    ed.change(l.visible ? "Hide Layer" : "Show Layer", (d) => setVisible(d, id, !l.visible));
    ed.announce(doc.find(id)?.visible ? t`${name(id)} shown` : t`${name(id)} hidden`);
  };
  const eyeDown = (id: string, ev: PointerEvent): void => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    if (ev.altKey) { solo(id); return; }
    const l = doc.find(id);
    if (!l) return;
    eyeDrag = { on: !l.visible, done: new Set([id]) };
    doc.begin(eyeDrag.on ? "Show Layer" : "Hide Layer");
    setVisible(doc, id, eyeDrag.on);
    doc.invalidate(null, true, true);
    const up = (): void => { globalThis.removeEventListener("pointerup", up); if (eyeDrag) { eyeDrag = null; doc.commit(); } };
    globalThis.addEventListener("pointerup", up);
  };
  const eyeOver = (id: string): void => {
    if (!eyeDrag || eyeDrag.done.has(id)) return;
    eyeDrag.done.add(id);
    setVisible(doc, id, eyeDrag.on);
    doc.invalidate(null, true, true);
  };

  // ——— masks ———
  const maskClick = (id: string, which: "mask" | "vector", ev: MouseEvent): void => {
    ev.stopPropagation();
    const l = doc.find(id);
    const m = which === "mask" ? l?.mask : l?.vectorMask;
    if (!l || !m) return;
    if (ev.shiftKey) {
      ed.change(m.enabled ? "Disable Layer Mask" : "Enable Layer Mask", (d) => { const x = d.find(id); const mm = which === "mask" ? x?.mask : x?.vectorMask; if (mm) mm.enabled = !mm.enabled; });
      ed.announce(m.enabled ? t`Mask enabled` : t`Mask disabled`);
      return;
    }
    if (ev.altKey && which === "mask") {
      const on = untrack(showMask) !== id ? id : null;
      showMask.set(on); ed.shared.showMask = on;
      doc.invalidate(null, false, true);
      ed.announce(on ? t`Showing the mask of ${l.name}` : t`Showing the image`);
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && which === "mask") {
      ed.change("Load Selection", (d) => { const x = d.find(id); if (x?.mask) select.combine(d, x.mask.mask.clone(), ev.shiftKey ? "add" : "new"); });
      ed.announce(t`Mask loaded as selection`);
      return;
    }
    if (doc.activeId !== id) choose(id);
    setTarget("mask");
    ed.announce(t`Painting on the mask of ${l.name}`);
  };
  const thumbClick = (id: string, ev: MouseEvent): void => {
    if (ev.ctrlKey || ev.metaKey) {
      ev.stopPropagation();
      ed.change("Load Selection", (d) => select.combine(d, select.layerAlphaMask(d, id), ev.shiftKey ? "add" : ev.altKey ? "subtract" : "new"));
      ed.announce(t`Layer transparency loaded as selection`);
      return;
    }
    if (doc.activeId === id && untrack(target) === "mask") { ev.stopPropagation(); setTarget("layer"); ed.announce(t`Painting on the layer`); }
  };

  // ——— rename ———
  const commitRename = (id: string, v: string): void => {
    renaming.set(null);
    const n = v.trim();
    if (n && n !== name(id)) { ed.change("Rename Layer", (d) => { const l = d.find(id); if (l) l.name = n; }); ed.announce(t`Renamed to ${n}`); }
    focusRow(id);
  };

  // ——— effects ———
  const toggleFx = (id: string, key: string): void => {
    ed.change(key ? "Toggle Effect" : "Toggle Effects", (d) => {
      const s = d.find(id)?.styles;
      if (!s) return;
      if (!key) { s.enabled = !s.enabled; return; }
      const v = s[key as keyof LayerStyle] as unknown;
      if (Array.isArray(v)) { const on = !v.some((x: { enabled: boolean }) => x.enabled); for (const x of v as { enabled: boolean }[]) x.enabled = on; }
      else if (v && typeof v === "object") (v as { enabled: boolean }).enabled = !(v as { enabled: boolean }).enabled;
    });
  };
  const fxOn = (id: string, key: string): boolean => {
    const s = doc.find(id)?.styles;
    if (!s) return false;
    if (!key) return s.enabled;
    const v = s[key as keyof LayerStyle] as unknown;
    return Array.isArray(v) ? v.some((x: { enabled: boolean }) => x.enabled) : !!(v as { enabled?: boolean } | undefined)?.enabled;
  };
  const addFx = (key: keyof typeof FX_DEFAULTS): void => {
    const id = doc.activeId;
    if (!id) return;
    ed.change("Add Layer Style", (d) => {
      const l = d.find(id);
      if (!l) return;
      const s: LayerStyle = l.styles ?? { enabled: true };
      const fx = FX_DEFAULTS[key]();
      if (key === "dropShadow" || key === "innerShadow" || key === "colorOverlay" || key === "stroke") (s as unknown as Record<string, unknown>)[key] = [...((s[key] as unknown[] | undefined) ?? []), fx];
      else (s as unknown as Record<string, unknown>)[key] = fx;
      s.enabled = true;
      l.styles = s;
    });
    openFx.set(new Set([...untrack(openFx), id]));
    ed.announce(t`${t(FX_LABELS[key]!)} added`);
    ed.run("layer.style", key);
  };

  // ——— the rows ———
  const thumbBox = (): [number, number] => fitSize(doc.width, doc.height, 64);

  const layerThumbEl = (id: string): Element => {
    const [tw, th] = thumbBox();
    const c = canvasEl(tw, th, "m-pe-lthumb-img");
    let sig = "", seen = false;
    const draw = (): void => { const l = doc.find(id); if (l) paintPixels(c, layerThumb(doc, l, tw, th), tw, th); };
    const refresh = (): void => { const l = doc.find(id); if (!l || !seen) return; const s = layerSig(l); if (s !== sig) { sig = s; soon(c, draw); } };
    onVisible(c, () => { seen = true; sig = ""; refresh(); });
    effect(() => { e.rev(); refresh(); });
    return c;
  };
  const maskThumbEl = (id: string): Element => {
    const [tw, th] = thumbBox();
    const c = canvasEl(tw, th, "m-pe-lthumb-img");
    let ver = -1;
    effect(() => { e.rev(); const m = doc.find(id)?.mask; if (m && m.mask.version !== ver) { ver = m.mask.version; const inv = !!m.invert; soon(c, () => { const mm = doc.find(id)?.mask; if (mm) paintPixels(c, maskThumb(mm.mask, tw, th, inv), tw, th, false); }); } });
    return c;
  };
  const vmaskThumbEl = (id: string): Element => {
    const [tw, th] = thumbBox();
    const c = canvasEl(tw, th, "m-pe-lthumb-img");
    effect(() => { S(); const v = doc.find(id)?.vectorMask; if (v) soon(c, () => paintPath(c, v.path, doc.width, doc.height, tw, th, "mask")); });
    return c;
  };
  const kindThumb = (l: Layer): unknown => {
    if (l.kind === "adjustment" || isContainer(l)) return h("span", { class: "m-pe-lthumb-icon", "aria-hidden": "true" }, svgIcon(KIND_ICON[l.kind]!, "m-svg"));
    if (l.kind === "fill" && l.paint.type === "solid") return chip(cssColor(l.paint.color), "m-pe-lthumb-solid");
    return null;
  };

  const layerRow = (r: () => Row): Element => {
    const id = untrack(r).id;
    const L = (): Layer | null => { S(); return doc.find(id); };
    const isSel = (): boolean => sel().includes(id);
    const el = h("div", {
      class: () => cx("m-pe-lrow", isSel() && "is-selected", doc.activeId === id && "is-active", !L()?.visible && "is-hidden", L()?.clip && "is-clipped"),
      role: "treeitem", "data-id": id,
      "aria-level": () => String(r().depth + 1), "aria-selected": () => String(isSel()),
      "aria-expanded": () => { const l = L(); return l && isContainer(l) ? String(!l.collapsed) : null; },
      "aria-label": () => { const l = L(); return l ? `${l.name}, ${t(KIND_LABELS[l.kind])}${l.visible ? "" : `, ${t`hidden`}`}` : ""; },
      tabindex: () => (doc.activeId === id ? "0" : "-1"),
      onClick: (ev: MouseEvent) => { if ((ev.target as Element).closest?.("input")) return; choose(id, ev.ctrlKey || ev.metaKey, ev.shiftKey); },
      onPointerdown: (ev: PointerEvent) => startDrag(id, ev),
    },
      h("span", { class: "m-pe-leye-cell" }, h(IconButton, {
        icon: ICONS.eye, size: "sm", variant: "ghost", class: () => cx("m-pe-eye", !L()?.visible && "is-off"), label: t`Visibility`, pressed: () => !!L()?.visible, tabindex: "-1",
        onPointerdown: (ev: PointerEvent) => { ev.stopPropagation(); eyeDown(id, ev); },
        onPointerenter: () => eyeOver(id),
        onClick: (ev: MouseEvent) => { ev.stopPropagation(); if (!ev.detail) { if (ev.altKey) solo(id); else toggleEye(id); } },
      })),
      h("span", { class: "m-pe-lindent", ref: (x: HTMLElement) => effect(() => setStyle(x, { "--m-pe-depth": r().depth })) }),
      () => (L()?.clip ? h("span", { class: "m-pe-lclip", title: t`Clipped to the layer below`, "aria-hidden": "true" }, svgIcon(CLIP_ICON, "m-svg")) : null),
      () => {
        const l = L();
        if (!l || !isContainer(l)) return h("span", { class: "m-pe-lchev-space" });
        return untrack(() => h(IconButton, {
          icon: h(Chevron, { size: "sm", open: () => !(L() as { collapsed?: boolean } | null)?.collapsed, motion: () => (moving(ed) ? "smooth" : false) }), size: "sm", variant: "ghost", class: "m-pe-lchev", tabindex: "-1",
          "aria-expanded": () => String(!(L() as { collapsed?: boolean } | null)?.collapsed),
          label: () => ((L() as { collapsed?: boolean } | null)?.collapsed ? t`Expand ${name(id)}` : t`Collapse ${name(id)}`),
          onClick: (ev: MouseEvent) => { ev.stopPropagation(); fold(id); },
        }));
      },
      () => {
        const l = L();
        if (!l) return null;
        const k = kindThumb(l);
        return untrack(() => h("span", { class: () => cx("m-pe-lthumb", doc.activeId === id && target() === "layer" && L()?.mask && "is-target"), onClick: (ev: MouseEvent) => thumbClick(id, ev), title: t`Ctrl+click: load as selection` },
          k ?? layerThumbEl(id)));
      },
      () => {
        const l = L();
        if (!l || (!l.mask && !l.vectorMask)) return null;
        return untrack(() => [
          h(IconButton, {
            icon: ICONS.link, size: "sm", variant: "ghost", class: "m-pe-llink", tabindex: "-1",
            label: () => (L()?.mask?.linked ?? L()?.vectorMask?.linked ? t`Unlink mask` : t`Link mask`), pressed: () => !!(L()?.mask?.linked ?? L()?.vectorMask?.linked),
            onClick: (ev: MouseEvent) => { ev.stopPropagation(); ed.change("Link Mask", (d) => { const x = d.find(id); if (x?.mask) x.mask.linked = !x.mask.linked; if (x?.vectorMask) x.vectorMask.linked = !x.vectorMask.linked; }); },
          }),
          () => (L()?.mask ? untrack(() => h("span", {
            class: () => cx("m-pe-lthumb m-pe-lmask", doc.activeId === id && target() === "mask" && "is-target", !L()?.mask?.enabled && "is-disabled", showMask() === id && "is-solo"),
            role: "button", tabindex: "-1", "aria-label": t`Layer mask`, title: t`Click: paint on the mask · Shift: disable · Alt: view alone`,
            onClick: (ev: MouseEvent) => maskClick(id, "mask", ev),
          }, maskThumbEl(id))) : null),
          () => (L()?.vectorMask ? untrack(() => h("span", {
            class: () => cx("m-pe-lthumb m-pe-lvmask", !L()?.vectorMask?.enabled && "is-disabled"), role: "button", tabindex: "-1", "aria-label": t`Vector mask`,
            onClick: (ev: MouseEvent) => maskClick(id, "vector", ev),
          }, vmaskThumbEl(id))) : null),
        ]);
      },
      () => (renaming() === id
        ? untrack(() => h(TextInput, {
          size: "sm", class: "m-pe-lrename", "aria-label": t`Layer name`, value: name(id),
          ref: (x: HTMLInputElement) => queueMicrotask(() => { x.focus?.(); x.select?.(); }),
          onKeyDown: (ev: KeyboardEvent) => { ev.stopPropagation(); if (ev.key === "Enter") commitRename(id, (ev.target as HTMLInputElement).value); else if (ev.key === "Escape") { renaming.set(null); focusRow(id); } },
          onBlur: (ev: FocusEvent) => { if (untrack(renaming) === id) commitRename(id, (ev.target as HTMLInputElement).value); },
        }))
        : h("span", { class: "m-pe-lname", onDblclick: (ev: MouseEvent) => { ev.stopPropagation(); renaming.set(id); } }, () => L()?.name ?? "")),
      () => { const l = L(); const icon = l && !isContainer(l) && l.kind !== "pixel" && l.kind !== "adjustment" ? KIND_ICON[l.kind] : null; return icon ? untrack(() => h("span", { class: `m-pe-lkind is-${l!.kind}`, title: t(KIND_LABELS[l!.kind]), "aria-hidden": "true" }, l!.kind === "text" ? "T" : svgIcon(icon, "m-svg"))) : null; },
      () => (L()?.data?.link ? h("span", { class: "m-pe-llinked", title: t`Linked`, "aria-hidden": "true" }, svgIcon(ICONS.link, "m-svg")) : null),
      () => { const c = L()?.color; return c && c !== "none" ? chip(TAG_COLORS[c], "m-pe-ltag") : null; },
      () => { const l = L(); return l && (l.locks.pixels || l.locks.position || l.locks.transparency || l.locks.artboard) ? h("span", { class: "m-pe-llock", title: t`Locked`, "aria-hidden": "true" }, svgIcon(ICONS.lockAll, "m-svg")) : null; },
      () => {
        const l = L();
        if (!l?.styles || !FX_KEYS.some((k) => l.styles![k] != null)) return null;
        return untrack(() => h(IconButton, {
          icon: ICONS.fx, size: "sm", variant: "ghost", class: () => cx("m-pe-lfx", openFx().has(id) && "is-open"), tabindex: "-1",
          label: () => (openFx().has(id) ? t`Hide effects` : t`Show effects`), pressed: () => openFx().has(id),
          onClick: (ev: MouseEvent) => { ev.stopPropagation(); const s = new Set(untrack(openFx)); if (s.has(id)) s.delete(id); else s.add(id); openFx.set(s); },
        }));
      },
    ) as HTMLElement;
    return el;
  };

  const fxRow = (r: () => Row): Element => {
    const { id, fx } = untrack(r);
    const key = fx ?? "";
    return h("div", {
      class: () => cx("m-pe-lrow m-pe-lfxrow", !fxOn(id, key) && "is-hidden", !key && "is-head"), role: "treeitem", "data-fx": key, "aria-level": () => String(r().depth + 1),
      "aria-label": () => (key ? t(FX_LABELS[key]!) : t`Effects`), tabindex: "-1",
      onDblclick: () => { if (doc.activeId !== id) choose(id); ed.run("layer.style", key || undefined); },
    },
      h("span", { class: "m-pe-leye-cell" }, h(IconButton, { icon: ICONS.eye, size: "sm", variant: "ghost", class: "m-pe-eye", tabindex: "-1", label: () => (key ? t(FX_LABELS[key]!) : t`Effects`), pressed: () => { S(); return fxOn(id, key); }, onClick: (ev: MouseEvent) => { ev.stopPropagation(); toggleFx(id, key); } })),
      h("span", { class: "m-pe-lindent", ref: (x: HTMLElement) => setStyle(x, { "--m-pe-depth": untrack(r).depth + 1 }) }),
      h("span", { class: "m-pe-lname" }, key ? t(FX_LABELS[key]!) : t`Effects`),
    );
  };

  const fold = (id: string, open?: boolean): void => {
    const l = doc.find(id);
    if (!l || !isContainer(l)) return;
    const next = open ?? l.collapsed;
    if (next !== l.collapsed) return;
    const run = (): void => { l.collapsed = !next; doc.invalidate(null, true); };
    if (moving(ed) && tree) flip([...tree.querySelectorAll(".m-pe-lrow")], run, { duration: 200 }); else run();
    ed.announce(next ? t`${l.name} expanded` : t`${l.name} collapsed`);
  };

  // ——— drag to reorder ———
  let drop: { el: HTMLElement; id: string; where: "above" | "below" | "into" } | null = null;
  const clearDrop = (): void => { drop?.el.classList.remove("is-drop-above", "is-drop-below", "is-drop-into"); drop = null; };
  const startDrag = (id: string, ev: PointerEvent): void => {
    if (ev.button !== 0 || (ev.target as Element).closest?.("button, input, .m-pe-lthumb, .m-pe-eye")) return;
    const ids = sel().includes(id) ? sel() : [id];
    pointerDrag(ev, {
      scroll: tree,
      onStart: () => { tree.classList.add("is-dragging"); },
      onMove: (p) => {
        clearDrop();
        for (const row of tree.querySelectorAll<HTMLElement>(".m-pe-lrow[data-id]")) {
          const b = row.getBoundingClientRect();
          if (p.clientY < b.top || p.clientY >= b.bottom) continue;
          const rid = row.dataset.id!, l = doc.find(rid), f = (p.clientY - b.top) / Math.max(1, b.height);
          if (ids.includes(rid)) return;
          const where = l && isContainer(l) && f > 0.3 && f < 0.7 ? "into" : f < 0.5 ? "above" : "below";
          drop = { el: row, id: rid, where };
          row.classList.add(`is-drop-${where}`);
          return;
        }
      },
      onEnd: (_p, cancelled) => {
        tree.classList.remove("is-dragging");
        const d = drop;
        clearDrop();
        if (cancelled || !d) return;
        reorder("Move Layers", (x) => moveLayers(x, ids, d.id, d.where));
        ed.announce(t`Moved ${ids.length === 1 ? name(ids[0]!) : t`${ids.length} layers`} ${d.where === "into" ? t`into ${name(d.id)}` : d.where === "above" ? t`above ${name(d.id)}` : t`below ${name(d.id)}`}`);
      },
    });
  };

  // ——— keyboard ———
  const keydown = (ev: KeyboardEvent): void => {
    if ((ev.target as Element).closest?.("input, select, textarea")) return;
    const id = doc.activeId;
    const list = rows().filter((r) => r.fx === undefined);
    const i = list.findIndex((r) => r.id === id);
    const mod = ev.ctrlKey || ev.metaKey;
    const go = (j: number): void => { const r = list[Math.max(0, Math.min(list.length - 1, j))]; if (r) { choose(r.id, false, ev.shiftKey); focusRow(r.id); } };
    let handled = true;
    switch (ev.key) {
      case "ArrowUp": case "ArrowDown": {
        const up = ev.key === "ArrowUp";
        if (mod && id) { reorder(up ? "Bring Forward" : "Send Backward", (d) => d.arrange(id, up ? "up" : "down")); ed.announce(up ? t`${name(id)} moved up` : t`${name(id)} moved down`); focusRow(id); }
        else go(i < 0 ? 0 : i + (up ? -1 : 1));
        break;
      }
      case "Home": go(0); break;
      case "End": go(list.length - 1); break;
      case "ArrowRight": case "ArrowLeft": if (id) fold(id, ev.key === "ArrowRight"); break;
      case " ": if (id) { if (ev.altKey) solo(id); else toggleEye(id); } break;
      case "F2": case "Enter": if (id) renaming.set(id); break;
      case "Delete": case "Backspace": if (id) { const n = sel().length; reorder("Delete Layer", (d) => d.remove(sel())); ed.announce(n > 1 ? t`${n} layers deleted` : t`${name(id) || t`Layer`} deleted`); focusRow(doc.activeId); } break;
      default: handled = false;
    }
    if (handled) { ev.preventDefault(); ev.stopPropagation(); }
  };

  // ——— context menu ———
  const tagItems = (): MenuItem[] => COLOR_TAGS.map((c) => ({ label: t(TAG_LABELS[c]), checked: () => active()?.color === c, radio: true, onSelect: () => { ed.change("Color Tag", (d) => forSel(d, (l) => { l.color = c; })); ed.announce(t`Color tag: ${t(TAG_LABELS[c])}`); } }));
  const cmd = (label: string, id: string, extra: Partial<{ danger: boolean }> = {}): MenuItem => ({ label: t(label), disabled: () => !ed.can(id), onSelect: () => ed.run(id), ...extra });
  const contextItems = (el: Element): readonly MenuItem[] => {
    const row = el.closest?.("[data-id]") as HTMLElement | null;
    const rid = row?.dataset.id;
    if (rid && !untrack(sel).includes(rid)) choose(rid);
    const l = doc.active;
    return [
      cmd("Duplicate Layer…", "layer.duplicate"), cmd("Delete Layer", "layer.delete", { danger: true }), "-",
      cmd("Group Layers", "layer.group"), cmd("Ungroup Layers", "layer.ungroup"),
      cmd("Convert to Smart Object", "layer.smart.convert"), cmd("Rasterize Layer", "layer.rasterize"), "-",
      { label: l?.clip ? t`Release Clipping Mask` : t`Create Clipping Mask`, disabled: () => !l, onSelect: () => ed.run("layer.clip") },
      cmd("Merge Down", "layer.mergeDown"), "-",
      cmd("Copy Layer Style", "layer.style.copy"), cmd("Paste Layer Style", "layer.style.paste"), cmd("Clear Layer Style", "layer.style.clear"), "-",
      ...tagItems(), "-",
      ...BLEND_GROUPS.flat().map((m): MenuItem => ({ label: t(BLEND_LABELS[m]), radio: true, checked: () => active()?.blend === m, onSelect: () => ed.change("Blending Change", (d) => forSel(d, (x) => { x.blend = m; })) })),
    ];
  };

  // ——— bottom bar ———
  const linkLayers = (): void => {
    const ids = sel();
    if (ids.length < 2 && !doc.find(ids[0] ?? "")?.data?.link) return;
    const all = ids.every((i) => doc.find(i)?.data?.link);
    const lid = newId("k");
    ed.change(all ? "Unlink Layers" : "Link Layers", (d) => { for (const i of ids) { const l = d.find(i); if (!l) continue; const data = { ...(l.data ?? {}) }; if (all) delete data.link; else data.link = lid; l.data = data; } });
    ed.announce(all ? t`Layers unlinked` : t`Layers linked`);
  };
  const addMask = (): void => {
    const l = doc.active;
    if (!l) return;
    if (!l.mask) ed.run(doc.selection ? "layer.mask.selection" : "layer.mask.reveal");
    else if (!l.vectorMask) ed.run("layer.vmask.reveal");
    ed.announce(t`Mask added to ${l.name}`);
  };
  const newGroup = (): void => { reorder("New Group", (d) => { d.add(d.newGroup(d.nextName("Group"))); }); ed.announce(t`Group added`); };
  const newLayer = (): void => { reorder("New Layer", (d) => { d.add(d.newPixelLayer(d.nextName())); }); ed.announce(t`${doc.active?.name ?? ""} added`); };
  const delLayers = (): void => { const n = sel().length; if (!n) return; reorder("Delete Layer", (d) => d.remove(sel())); ed.announce(n > 1 ? t`${n} layers deleted` : t`Layer deleted`); };
  const fxItems = (): MenuItem[] => [
    { label: t`Blending Options…`, onSelect: () => ed.run("layer.style", "blending"), disabled: noLayer }, "-",
    ...(Object.keys(FX_DEFAULTS) as (keyof typeof FX_DEFAULTS)[]).map((k): MenuItem => ({ label: t`${t(FX_LABELS[k]!)}…`, disabled: noLayer, onSelect: () => addFx(k) })),
  ];
  const adjustItems = (): MenuItem[] => {
    ed.commandsRev();
    const cmds = [...ed.commands.values()].filter((c) => c.menu?.startsWith("Image/Adjustments") && !c.hidden);
    return [
      { label: t`Solid Color…`, onSelect: () => ed.run("layer.newFill.solid") },
      { label: t`Gradient…`, onSelect: () => ed.run("layer.newFill.gradient") },
      { label: t`Pattern…`, onSelect: () => ed.run("layer.newFill.pattern") }, "-",
      ...(cmds.length
        ? cmds.map((c): MenuItem => ({ label: t(c.label), onSelect: () => ed.run(c.id) }))
        : ADJUSTMENTS.map((a): MenuItem => ({ label: t`${t(a.label)}…`, disabled: () => !adjustmentAvailable(a), onSelect: () => { void addAdjustment(ed, a); } }))),
    ];
  };
  const bar = h("div", { class: "m-pe-pbar", role: "toolbar", "aria-label": t`Layer actions` },
    h(IconButton, { icon: ICONS.link, size: "sm", variant: "ghost", label: t`Link layers`, onClick: linkLayers, disabled: () => sel().length < 2 && !active()?.data?.link }),
    h(Menu, { icon: ICONS.fx, size: "sm", variant: "ghost", label: t`Add a layer style`, items: fxItems, placement: "top-start" }),
    h(IconButton, { icon: ICONS.mask, size: "sm", variant: "ghost", label: t`Add mask`, onClick: addMask, disabled: () => { const l = active(); return !l || (!!l.mask && !!l.vectorMask); } }),
    h(Menu, { icon: ICONS.adjust, size: "sm", variant: "ghost", label: t`New fill or adjustment layer`, items: adjustItems, placement: "top-start" }),
    h(IconButton, { icon: ICONS.folder, size: "sm", variant: "ghost", label: t`New group`, onClick: newGroup }),
    h(IconButton, { icon: ICONS.newLayer, size: "sm", variant: "ghost", label: t`New layer`, onClick: newLayer }),
    h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete layer`, onClick: delLayers, disabled: () => !sel().length }),
  );

  tree = h("div", {
    class: "m-pe-ltree", role: "tree", "aria-label": t`Layers`, "aria-multiselectable": "true", onKeydown: keydown,
  }, h(For, { each: rows, key: "key", children: (r: () => Row) => (untrack(r).fx === undefined ? layerRow(r) : fxRow(r)) })) as HTMLElement;

  // a new row slides in (motion engine), the newest active row scrolls into view
  let known = new Set(untrack(rows).map((r) => r.key));
  effect(() => {
    const now = rows();
    const fresh = now.filter((r) => !known.has(r.key));
    known = new Set(now.map((r) => r.key));
    if (!fresh.length || !moving(ed)) return;
    queueMicrotask(() => { for (const r of fresh) { const x = tree.querySelector(r.fx === undefined ? `[data-id="${r.id}"]` : `[data-fx="${r.fx}"]`); if (x) play(x, { opacity: [0, 1], transform: ["translateX(-6px)", "none"] }, { duration: 180, easing: "out", fill: "none" }); } });
  });
  onCleanup(() => { if (untrack(showMask)) { ed.shared.showMask = null; doc.invalidate(null, false, true); } });

  return [
    filterRow,
    h("div", { class: "m-pe-lrow1" }, blend, opacity),
    h("div", { class: "m-pe-lrow2" }, locks, fill),
    h(ContextMenu, { label: t`Layer`, items: contextItems, when: (x: Element) => !!x.closest?.(".m-pe-lrow[data-id]"), class: "m-pe-lscroll", children: tree }),
    bar,
  ];
}

function isAncestor(d: ImageDocument, maybeParent: string, id: string): boolean {
  let p = d.locate(id)?.parent ?? null;
  while (p) { if (p.id === maybeParent) return true; p = d.locate(p.id)?.parent ?? null; }
  return false;
}

/** CSS color of a color tag (other panels draw tags too). */
export const tagColor = (c: ColorTag): string => TAG_COLORS[c];
