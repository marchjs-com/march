// The Brushes panel: the brush engine's presets (built-in library, your own, imported .abr sets) by category, each
// with a stroke the engine itself paints as its preview; a click makes it the brush of the active painting tool (or
// the Brush tool). Below: the tip settings (size, hardness, spacing, angle, roundness) and the dynamics (shape,
// scatter, transfer, color, the stroke switches), each changing the active tool's brush at once, with a live stroke
// preview. "New preset" keeps the current settings; "Import" reads .abr files through the core's parser.
import { signal, computed, untrack, effect } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { Button } from "../../../actions/button/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { Segmented } from "../../../forms/segmented/index.ts";
import { SearchBox } from "../../../forms/search-box/index.ts";
import { Select } from "../../../forms/select/index.ts";
import { Toggle } from "../../../forms/toggle/index.ts";
import { Disclosure } from "../../../layout/disclosure/index.ts";
import { ContextMenu } from "../../../overlays/context-menu/index.ts";
import { Empty } from "../../../feedback/empty/index.ts";
import {
  ImageDocument, BrushStroke, PaintSurface, BUILTIN_BRUSHES, findBrush, roundBrush, clonePreset,
  type BrushPreset, type BrushControl,
} from "../../../../image/doc/index.ts";
import { parseAbr } from "../../../../image/doc/brush/abr.ts";
import { svgIcon } from "../../../../icons/svg.ts";
import { ICONS } from "../icons.ts";
import type { Editor } from "../editor.ts";
import { CICONS, kept, pop, gridKeys, shortId, renameField, paintCanvas, inkOf, onIdleFrame, toolsWith, sliderField } from "./creative-common.ts";

const BUILTIN = new Set(BUILTIN_BRUSHES.map((b) => b.id));

/**
 * A stroke painted by the brush engine with this preset (an S-curve with a pressure taper) into w × h straight
 * RGBA. The preview's own small document: never the user's, no history.
 */
export function strokePreview(p: BrushPreset, w: number, hh: number, size?: number): Float32Array {
  const doc = new ImageDocument({ width: w, height: hh, background: "transparent" });
  const l = doc.newPixelLayer("Preview");
  doc.layers.push(l);
  const s = Math.max(1, Math.min(size ?? p.size, hh * 0.62));
  const stroke = new BrushStroke(new PaintSurface(doc, l), { preset: p, size: s, seed: 7, fg: [0, 0, 0, 1], bg: [0.5, 0.5, 0.5, 1], smoothing: 0, opacity: 1, flow: 1 });
  const pad = s / 2 + 2, n = 40, amp = Math.max(0, hh / 2 - pad) * 0.7;
  const at = (i: number) => {
    const k = i / n;
    return { x: pad + (w - 2 * pad) * k, y: hh / 2 - Math.sin(k * Math.PI * 2) * amp, pressure: 0.25 + 0.75 * Math.sin(k * Math.PI), pointerType: "pen" as const };
  };
  stroke.begin(at(0));
  for (let i = 1; i <= n; i++) stroke.move(at(i));
  stroke.end();
  return l.raster.read(0, 0, w, hh);
}

/** Read an .abr file into presets (category: the file name). Throws on files the parser does not support. */
export function abrPresets(bytes: Uint8Array, file: string): BrushPreset[] {
  const cat = file.replace(/\.abr$/i, "");
  return parseAbr(bytes, file).map((p) => ({ ...p, category: cat }));
}

const CONTROLS: BrushControl[] = ["off", "fade", "pressure", "tilt", "rotation", "wheel", "direction", "initial-direction"];
const CONTROL_LABEL: Record<BrushControl, string> = { off: "Off", fade: "Fade", pressure: "Pen pressure", tilt: "Pen tilt", rotation: "Rotation", wheel: "Stylus wheel", direction: "Direction", "initial-direction": "Initial direction" };

/** The panel state: the library (mirrored into ed.shared.brushPresets, where the tools look presets up) and the brush of the active painting tool. */
export function brushState(ed: Editor) {
  const lib = kept<BrushPreset[]>(ed, "brushes.lib", () => (ed.shared.brushPresets as BrushPreset[] | undefined) ?? BUILTIN_BRUSHES);
  const save = (next: BrushPreset[]): void => { lib.set(next); ed.shared.brushPresets = next; };
  /** The tool the settings change: the active one when it paints with a brush, else the Brush tool. */
  const tool = (): string => { const id = ed.tool(); return toolsWith("brush").includes(id) ? id : "brush"; };
  const opts = (): Record<string, unknown> => { ed.toolOptions(); return ed.options(tool()); };
  /** The active brush (an edited copy lives in the tool's options as an object). */
  const preset = (): BrushPreset => {
    const b = opts().brush;
    return (typeof b === "object" && b ? b as BrushPreset : findBrush(typeof b === "string" ? b : "soft-round", lib())) ?? roundBrush(30, 1);
  };
  const size = (): number => { const v = opts().size; return typeof v === "number" ? v : preset().size; };
  const hardness = (): number | null => {
    const p = preset();
    if (p.tip.type !== "round") return null;
    const v = opts().hardness;
    return typeof v === "number" ? v : Math.round(p.tip.hardness * 100);
  };
  const api = {
    lib, tool, opts, preset, size, hardness,
    builtin: (id: string): boolean => BUILTIN.has(id),
    /** Make a preset the active tool's brush (its size and hardness come along). */
    pick(p: BrushPreset): void {
      const id = untrack(tool);
      ed.setOption("brush", p.id, id);
      ed.setOption("size", p.size, id);
      if (p.tip.type === "round") ed.setOption("hardness", Math.round(p.tip.hardness * 100), id);
    },
    /** Change the active brush (a copy kept in the tool options; the library preset stays). */
    edit(fn: (p: BrushPreset) => void): void {
      const next = clonePreset(untrack(preset));
      fn(next);
      ed.setOption("brush", next, untrack(tool));
    },
    setSize(v: number): void { ed.setOption("size", Math.max(1, Math.round(v)), untrack(tool)); },
    setHardness(v: number): void { ed.setOption("hardness", Math.max(0, Math.min(100, Math.round(v))), untrack(tool)); },
    /** A new library preset from the current settings. */
    keep(name: string): BrushPreset {
      const p = clonePreset(untrack(preset));
      p.id = shortId("br");
      p.name = name;
      p.category = "My Brushes";
      p.size = untrack(size);
      const hd = untrack(hardness);
      if (p.tip.type === "round" && hd != null) p.tip = { ...p.tip, hardness: hd / 100 };
      save([...untrack(lib), p]);
      ed.setOption("brush", p.id, untrack(tool));
      return p;
    },
    add(list: BrushPreset[]): void { save([...untrack(lib), ...list]); },
    remove(id: string): BrushPreset | null {
      const p = untrack(lib).find((x) => x.id === id);
      if (!p || BUILTIN.has(id)) return null;
      save(untrack(lib).filter((x) => x.id !== id));
      return p;
    },
    rename(id: string, name: string): void { save(untrack(lib).map((x) => (x.id === id ? { ...x, name } : x))); },
  };
  return api;
}

/** Previews are cached per preset object and size (the engine paints each once). */
const previews = new WeakMap<BrushPreset, Map<string, Float32Array>>();
function cachedPreview(p: BrushPreset, w: number, hh: number, size?: number): Float32Array {
  let m = previews.get(p);
  if (!m) previews.set(p, (m = new Map()));
  const k = `${w}x${hh}:${size ?? ""}`;
  let px = m.get(k);
  if (!px) m.set(k, (px = strokePreview(p, w, hh, size)));
  return px;
}

/** Draw a preset's stroke into a canvas on a coming frame, in the canvas's text color. */
function drawStroke(canvas: HTMLCanvasElement, p: BrushPreset, w: number, hh: number, size?: number): void {
  onIdleFrame(canvas, () => { if (canvas.isConnected !== false) paintCanvas(canvas, cachedPreview(p, w, hh, size), w, hh, false, inkOf(canvas)); });
}

export default function BrushesPanel(ed: Editor): Element {
  const st = brushState(ed);
  const query = signal("");
  const layout = kept<"list" | "grid">(ed, "brushes.layout", () => "list");
  const opened = kept<Record<string, boolean>>(ed, "brushes.open", () => ({ General: true }));
  const renaming = signal<{ id: string; name: string } | null>(null);
  const busy = signal(false);
  const nameOf = (p: BrushPreset): string => t(p.name);
  const selectedId = computed(() => st.preset().id);

  const pick = (p: BrushPreset, el?: Element | null): void => { st.pick(p); pop(ed, el); ed.announce(t`Brush ${nameOf(p)}, ${p.size} pixels`); };
  const remove = (id: string): void => {
    if (st.builtin(id)) { ed.announce(t`Built-in brushes stay`); return; }
    const p = st.remove(id);
    if (p) ed.announce(t`Brush ${nameOf(p)} deleted`);
  };
  const startRename = (id: string): void => { const p = untrack(st.lib).find((x) => x.id === id); if (p) renaming.set({ id, name: nameOf(p) }); };
  const keep = (): void => {
    const p = st.keep(t`Brush ${untrack(st.lib).filter((x) => !st.builtin(x.id)).length + 1}`);
    opened.set({ ...untrack(opened), "My Brushes": true });
    ed.announce(t`New brush preset ${p.name}`);
    startRename(p.id);
  };
  const importAbr = async (): Promise<void> => {
    const { pickFiles } = await import("../dialogs/files.ts");
    const files = await pickFiles(".abr", true);
    if (!files.length) return;
    busy.set(true);
    let n = 0;
    for (const f of files) {
      try {
        const list = abrPresets(new Uint8Array(await f.arrayBuffer()), f.name);
        st.add(list);
        n += list.length;
        const cat = list[0]?.category;
        if (cat) opened.set({ ...untrack(opened), [cat]: true });
      } catch { ed.announce(t`Could not read ${f.name}`); }
    }
    busy.set(false);
    if (n) ed.announce(t`${n} brushes imported`);
  };

  const matches = (p: BrushPreset): boolean => { const q = query().trim().toLowerCase(); return !q || nameOf(p).toLowerCase().includes(q) || p.name.toLowerCase().includes(q); };
  const categories = computed(() => {
    const m = new Map<string, BrushPreset[]>();
    for (const p of st.lib()) if (matches(p)) { const c = p.category ?? "General"; let a = m.get(c); if (!a) m.set(c, (a = [])); a.push(p); }
    return [...m];
  });

  const tile = (p: BrushPreset, first: boolean): unknown => {
    const grid = untrack(layout) === "grid", w = grid ? 64 : 120, hh = grid ? 40 : 28;
    const canvas = h("canvas", { class: "m-pe-br-canvas", width: String(w), height: String(hh), "aria-hidden": "true" }) as HTMLCanvasElement;
    drawStroke(canvas, p, w, hh);
    return h(Button, {
      class: () => cx("m-pe-br-item", selectedId() === p.id && "is-selected"), size: "sm", variant: "ghost",
      pressed: () => selectedId() === p.id, "aria-label": () => t`${nameOf(p)}, ${p.size} pixels`, "m:tip": () => nameOf(p),
      tabindex: first ? "0" : "-1", "data-id": p.id,
      onClick: (e: MouseEvent) => pick(p, e.currentTarget as Element),
      onDblClick: () => startRename(p.id),
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(p.id); }
        else if (e.key === "F2") { e.preventDefault(); startRename(p.id); }
      },
    },
    canvas,
    grid ? null : h("span", { class: "m-pe-br-name" }, nameOf(p)),
    h("span", { class: "m-pe-br-size" }, String(p.size)));
  };

  const groups = (): unknown => {
    const cats = categories();
    if (!cats.length) return h(Empty, { size: "sm", title: query() ? t`No match` : t`No brushes` });
    const lay = layout();
    return untrack(() => cats.map(([cat, list]) => {
      let box: HTMLElement | undefined;
      return h(Disclosure, {
        class: "m-pe-c-folder",
        open: () => !!opened()[cat] || !!query(),
        onToggle: (open: boolean) => { if (open !== !!untrack(opened)[cat]) opened.set({ ...untrack(opened), [cat]: open }); },
        title: h("span", { class: "m-pe-c-folder-title" },
          h("span", { class: "m-pe-c-folder-icon", "aria-hidden": "true" }, svgIcon(ICONS.folder)),
          h("span", { class: "m-pe-c-folder-name" }, t(cat)),
          h("span", { class: "m-pe-c-count" }, String(list.length))),
        children: () => h("div", {
          class: cx("m-pe-br-list", `is-${lay}`), role: "group", "aria-label": t(cat), ref: (x: HTMLElement) => { box = x; },
          onKeyDown: (e: KeyboardEvent) => gridKeys(e, box, ".m-pe-br-item", lay === "list" ? 1 : 0),
        }, list.map((p, k) => tile(p, k === 0))),
      });
    }));
  };

  const ctxItems = (target: Element): readonly import("../../../actions/menu/index.ts").MenuItem[] => {
    const id = target.closest?.("[data-id]")?.getAttribute("data-id");
    const p = id ? untrack(st.lib).find((x) => x.id === id) : null;
    if (!p) return [];
    return [
      { label: t`Use brush`, onSelect: () => pick(p) },
      "-",
      { label: t`Rename brush…`, onSelect: () => startRename(p.id) },
      { label: t`Delete brush`, danger: true, disabled: st.builtin(p.id), onSelect: () => remove(p.id) },
    ];
  };

  // ——— settings of the active brush ———
  const big = h("canvas", { class: "m-pe-br-preview", width: "240", height: "56", "aria-hidden": "true" }) as HTMLCanvasElement;
  effect(() => { const p = st.preset(), s = st.size(), hd = st.hardness(); drawStroke(big, hd != null && p.tip.type === "round" ? { ...p, tip: { ...p.tip, hardness: hd / 100 } } : p, 240, 56, s); });

  const num = (label: string, get: (p: BrushPreset) => number, set: (p: BrushPreset, v: number) => void, min: number, max: number, unit = "", step = 1): Element => sliderField({
    label, min, max, step, unit,
    value: () => get(st.preset()),
    live: (v) => st.edit((p) => set(p, v)),
    commit: (v) => { st.edit((p) => set(p, v)); ed.announce(`${label} ${Math.round(v)}${unit}`); },
  });
  const control = (label: string, get: (p: BrushPreset) => BrushControl | undefined, set: (p: BrushPreset, c: BrushControl) => void): Element =>
    h("div", { class: "m-pe-c-sfield" },
      h("span", { class: "m-pe-c-sfield-label", "aria-hidden": "true" }, label),
      h(Select<BrushControl>, {
        size: "sm", "aria-label": label, options: CONTROLS.map((c) => ({ value: c, label: t(CONTROL_LABEL[c]) })),
        get value() { return get(st.preset()) ?? "off"; },
        setValue: (v: BrushControl | null) => { if (v) st.edit((p) => set(p, v)); },
      }));
  const flag = (label: string, get: (p: BrushPreset) => boolean, set: (p: BrushPreset, on: boolean) => void): unknown =>
    h(Toggle, { class: "m-pe-c-flag", label, get value() { return get(st.preset()); }, setValue: (v: boolean | null) => st.edit((p) => set(p, !!v)) });
  const pctOf = (v: number | undefined): number => Math.round((v ?? 0) * 100);

  const settings = h("div", { class: "m-pe-br-settings", role: "group", "aria-label": t`Brush settings` },
    h("div", { class: "m-pe-br-current" }, big, h("span", { class: "m-pe-br-current-name" }, () => nameOf(st.preset()))),
    sliderField({ label: t`Size`, min: 1, max: 1000, unit: " px", value: () => st.size(), live: (v) => st.setSize(v), commit: (v) => { st.setSize(v); ed.announce(t`Size ${Math.round(v)} pixels`); } }),
    () => (st.hardness() == null ? null : untrack(() => sliderField({ label: t`Hardness`, min: 0, max: 100, unit: "%", value: () => st.hardness() ?? 100, live: (v) => st.setHardness(v), commit: (v) => { st.setHardness(v); ed.announce(t`Hardness ${Math.round(v)}%`); } }))),
    num(t`Spacing`, (p) => pctOf(p.spacing ?? 0.25), (p, v) => { p.spacing = v / 100; }, 1, 1000, "%"),
    num(t`Angle`, (p) => p.angle ?? 0, (p, v) => { p.angle = v; }, -180, 180, "°"),
    num(t`Roundness`, (p) => pctOf(p.roundness ?? 1), (p, v) => { p.roundness = Math.max(0.01, v / 100); }, 1, 100, "%"),
    h(Disclosure, {
      class: "m-pe-br-dyn", title: t`Shape dynamics`,
      children: () => h("div", { class: "m-pe-br-dyn-body" },
        num(t`Size jitter`, (p) => pctOf(p.shape?.sizeJitter), (p, v) => { p.shape = { ...p.shape, sizeJitter: v / 100 }; }, 0, 100, "%"),
        control(t`Size control`, (p) => p.shape?.sizeControl, (p, c) => { p.shape = { ...p.shape, sizeControl: c }; }),
        num(t`Minimum diameter`, (p) => pctOf(p.shape?.minDiameter), (p, v) => { p.shape = { ...p.shape, minDiameter: v / 100 }; }, 0, 100, "%"),
        num(t`Angle jitter`, (p) => pctOf(p.shape?.angleJitter), (p, v) => { p.shape = { ...p.shape, angleJitter: v / 100 }; }, 0, 100, "%"),
        control(t`Angle control`, (p) => p.shape?.angleControl, (p, c) => { p.shape = { ...p.shape, angleControl: c }; }),
        num(t`Roundness jitter`, (p) => pctOf(p.shape?.roundnessJitter), (p, v) => { p.shape = { ...p.shape, roundnessJitter: v / 100 }; }, 0, 100, "%")),
    }),
    h(Disclosure, {
      class: "m-pe-br-dyn", title: t`Scattering`,
      children: () => h("div", { class: "m-pe-br-dyn-body" },
        num(t`Scatter`, (p) => pctOf(p.scatter?.amount), (p, v) => { p.scatter = { ...p.scatter, amount: v / 100 }; }, 0, 1000, "%"),
        num(t`Count`, (p) => p.scatter?.count ?? 1, (p, v) => { p.scatter = { amount: p.scatter?.amount ?? 0, ...p.scatter, count: Math.round(v) }; }, 1, 16),
        flag(t`Both axes`, (p) => !!p.scatter?.bothAxes, (p, on) => { p.scatter = { amount: p.scatter?.amount ?? 0, ...p.scatter, bothAxes: on }; })),
    }),
    h(Disclosure, {
      class: "m-pe-br-dyn", title: t`Transfer`,
      children: () => h("div", { class: "m-pe-br-dyn-body" },
        num(t`Opacity jitter`, (p) => pctOf(p.transfer?.opacityJitter), (p, v) => { p.transfer = { ...p.transfer, opacityJitter: v / 100 }; }, 0, 100, "%"),
        control(t`Opacity control`, (p) => p.transfer?.opacityControl, (p, c) => { p.transfer = { ...p.transfer, opacityControl: c }; }),
        num(t`Flow jitter`, (p) => pctOf(p.transfer?.flowJitter), (p, v) => { p.transfer = { ...p.transfer, flowJitter: v / 100 }; }, 0, 100, "%"),
        control(t`Flow control`, (p) => p.transfer?.flowControl, (p, c) => { p.transfer = { ...p.transfer, flowControl: c }; })),
    }),
    h(Disclosure, {
      class: "m-pe-br-dyn", title: t`Color dynamics`,
      children: () => h("div", { class: "m-pe-br-dyn-body" },
        num(t`Foreground / background jitter`, (p) => pctOf(p.color?.fgBgJitter), (p, v) => { p.color = { ...p.color, fgBgJitter: v / 100 }; }, 0, 100, "%"),
        num(t`Hue jitter`, (p) => pctOf(p.color?.hueJitter), (p, v) => { p.color = { ...p.color, hueJitter: v / 100 }; }, 0, 100, "%"),
        num(t`Saturation jitter`, (p) => pctOf(p.color?.saturationJitter), (p, v) => { p.color = { ...p.color, saturationJitter: v / 100 }; }, 0, 100, "%"),
        num(t`Brightness jitter`, (p) => pctOf(p.color?.brightnessJitter), (p, v) => { p.color = { ...p.color, brightnessJitter: v / 100 }; }, 0, 100, "%"),
        flag(t`Apply per tip`, (p) => !!p.color?.perTip, (p, on) => { p.color = { ...p.color, perTip: on }; })),
    }),
    h("div", { class: "m-pe-br-flags", role: "group", "aria-label": t`Stroke options` },
      flag(t`Wet edges`, (p) => !!p.wetEdges, (p, on) => { p.wetEdges = on; }),
      flag(t`Airbrush`, (p) => !!p.airbrush, (p, on) => { p.airbrush = on; }),
      flag(t`Build-up`, (p) => p.buildUp !== false, (p, on) => { p.buildUp = on; }),
      flag(t`Noise`, (p) => !!p.noise, (p, on) => { p.noise = on; })),
    num(t`Smoothing`, (p) => pctOf(p.smoothing), (p, v) => { p.smoothing = v / 100; }, 0, 100, "%"));

  return h("div", { class: "m-pe-creative m-pe-brushes", role: "region", "aria-label": t`Brushes` },
    h("div", { class: "m-pe-c-toolbar" },
      h(SearchBox, { size: "sm", class: "m-pe-c-search", label: t`Search brushes`, placeholder: t`Name`, value: query, setValue: (v: string) => query.set(v) }),
      h(Segmented<"list" | "grid">, { size: "sm", "aria-label": t`Layout`, options: [{ value: "list", icon: CICONS.list, title: t`List`, label: "" }, { value: "grid", icon: CICONS.grid, title: t`Grid`, label: "" }], get value() { return layout(); }, setValue: (v: "list" | "grid" | null) => { if (v) layout.set(v); } })),
    h("p", { class: "m-pe-c-note" }, () => t`Settings change the ${t(ed.tools().find((x) => x.id === st.tool())?.label ?? "Brush")} tool`),
    () => { const r = renaming(); return r ? untrack(() => renameField(t`Brush name`, r.name, (name) => { renaming.set(null); if (name) { st.rename(r.id, name); ed.announce(t`Renamed to ${name}`); } })) : null; },
    h(ContextMenu, { class: "m-pe-c-body m-pe-br-body", label: t`Brush`, items: ctxItems, when: (el: Element) => !!el.closest?.("[data-id]") }, groups),
    settings,
    h("div", { class: "m-pe-c-footer" },
      h(Button, { size: "sm", variant: "ghost", icon: CICONS.upload, loading: () => busy(), onClick: () => { void importAbr(); } }, t`Import .abr`),
      h("span", { class: "m-pe-c-footer-text" }),
      h(IconButton, { icon: CICONS.rename, size: "sm", variant: "ghost", label: t`Rename brush`, disabled: () => st.builtin(selectedId()), onClick: () => startRename(untrack(selectedId)) }),
      h(IconButton, { icon: CICONS.plus, size: "sm", variant: "ghost", label: t`New brush preset from the current settings`, onClick: keep }),
      h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete brush`, disabled: () => st.builtin(selectedId()), onClick: () => remove(untrack(selectedId)) })));
}
