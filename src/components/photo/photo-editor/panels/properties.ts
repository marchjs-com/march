// The Properties panel: the context of the active layer. Transform (X, Y, W, H, flips) for layers with content; the
// layer mask and the vector mask (density, feather, invert, enable); the adjustment layer's op parameters (AdjustSlider
// per numeric parameter, the CurveEditor for curves, a box for switches, reset); a fill layer's color; a shape's fill,
// stroke and live properties; a text layer's text, size and color; a smart object's source and filters; a group's
// contents. With no active layer: the document. Every edit is one undo step (a drag included) and is announced.
import { computed, untrack } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { cx } from "../../../../core/util.ts";
import { Button } from "../../../actions/button/index.ts";
import { IconButton } from "../../../actions/icon-button/index.ts";
import { SectionLabel } from "../../../typography/section-label/index.ts";
import { NumberInput } from "../../../forms/number-input/index.ts";
import { Checkbox } from "../../../forms/checkbox/index.ts";
import { ColorInput } from "../../../forms/color-input/index.ts";
import { Textarea } from "../../../forms/textarea/index.ts";
import { AdjustSlider } from "../../adjust-slider/index.ts";
import { CurveEditor, identityCurves, type CurvesParams } from "../../curve-editor/index.ts";
import { svgIcon, defineIcon } from "../../../../icons/svg.ts";
import {
  getFilter, defaultParams, walk, isContainer, hasRaster, translateLayer, plainText, setText, editText, setLiveShape, setSmartFilter,
  setSmartFiltersEnabled, pathBounds, BLEND_LABELS,
  type ImageDocument, type Layer, type AdjustmentLayer, type FillLayer, type ShapeLayer, type TextLayer, type SmartLayer, type Rect, type RGBA,
} from "../../../../image/doc/index.ts";
import { layerBounds, mapLayer, chain, translate, scale } from "../../../../image/doc/transform/index.ts";
import { ICONS } from "../icons.ts";
import type { DocEntry, Editor } from "../editor.ts";
import { forActive, liveEdit, scrubField, hex, fromHex } from "./common.ts";
import { KIND_LABELS } from "./layers.ts";
import { ADJUSTMENTS, showPanel } from "./adjustments.ts";

const PRICONS = {
  flipH: defineIcon("pe-pr-flip-h", ["M12 3v18", "M9 7L4 17h5z", "M15 7l5 10h-5z"]),
  flipV: defineIcon("pe-pr-flip-v", ["M3 12h18", "M7 9L17 4v5z", "M7 15l10 5v-5z"]),
  reset: defineIcon("pe-pr-reset", ["M4 12a8 8 0 1 0 2.5-5.8", "M4 4v4h4"]),
};

/** Bounds a layer's transform fields show (the union of its children for groups). */
export function boundsOf(doc: ImageDocument, l: Layer): Rect | null {
  if (!isContainer(l)) return l.kind === "adjustment" ? null : layerBounds(doc, l);
  let r: Rect | null = null;
  for (const [x] of walk(l.children)) {
    const b = isContainer(x) || x.kind === "adjustment" ? null : layerBounds(doc, x);
    if (!b) continue;
    r = r ? { x: Math.min(r.x, b.x), y: Math.min(r.y, b.y), w: Math.max(r.x + r.w, b.x + b.w) - Math.min(r.x, b.x), h: Math.max(r.y + r.h, b.y + b.h) - Math.min(r.y, b.y) } : { ...b };
  }
  return r;
}

/** Move a layer so its bounds start at (x, y). Call inside a change. */
export function placeLayer(doc: ImageDocument, l: Layer, x: number, y: number): void {
  const b = boundsOf(doc, l);
  if (b) translateLayer(l, x - b.x, y - b.y);
}

/** Scale a layer (and its children) about its bounds' corner, or flip it about its center. Call inside a change. */
export function resizeLayer(doc: ImageDocument, l: Layer, w: number, hgt: number): void {
  const b = boundsOf(doc, l);
  if (!b || w <= 0 || hgt <= 0 || (w === b.w && hgt === b.h)) return;
  const m = chain(translate(b.x, b.y), scale(w / b.w, hgt / b.h), translate(-b.x, -b.y));
  for (const [x] of walk([l])) mapLayer(doc, x, m);
}
export function flipLayer(doc: ImageDocument, l: Layer, axis: "h" | "v"): void {
  const b = boundsOf(doc, l);
  if (!b) return;
  const cx_ = b.x + b.w / 2, cy = b.y + b.h / 2;
  const m = chain(translate(cx_, cy), axis === "h" ? scale(-1, 1) : scale(1, -1), translate(-cx_, -cy));
  for (const [x] of walk([l])) mapLayer(doc, x, m);
}

export default function PropertiesPanel(ed: Editor): Element {
  return forActive(ed, "m-pe-properties", t`Properties`, (e) => propertiesOf(ed, e));
}

function propertiesOf(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  // redraw the sections only when the layer or its parts change, not on every edit (a drag stays alive)
  const key = computed(() => { e.srev(); const l = doc.active; return l ? `${l.id}:${l.kind}:${l.mask ? 1 : 0}:${l.vectorMask ? 1 : 0}:${l.kind === "fill" ? l.paint.type : ""}` : ""; });
  return () => { key(); return untrack(() => { const l = doc.active; return l ? layerProps(ed, e, l.id) : docProps(ed, e); }); };
}

// ——— helpers ———

const field = (label: string, control: unknown, cls = ""): Element => h("label", { class: `m-pe-prfield ${cls}` }, h("span", { class: "m-pe-prlabel" }, label), control);
const section = (title: string, ...body: unknown[]): Element => h("section", { class: "m-pe-prsec", "aria-label": title }, h(SectionLabel, { label: title, size: "sm" }), ...body);

function layerProps(ed: Editor, e: DocEntry, id: string): unknown {
  const doc = e.doc;
  const L = (): Layer | null => { e.rev(); return doc.find(id); };
  const l0 = doc.find(id)!;
  const head = h("div", { class: "m-pe-prhead" },
    h("span", { class: "m-pe-prkind", "aria-hidden": "true" }, svgIcon(l0.kind === "adjustment" ? ICONS.adjust : l0.kind === "text" ? ICONS.type : l0.kind === "shape" ? ICONS.shape : l0.kind === "smart" ? ICONS.smart : l0.kind === "fill" ? ICONS.fill : isContainer(l0) ? ICONS.folder : ICONS.layers, "m-svg")),
    h("span", { class: "m-pe-prname" }, () => L()?.name ?? ""),
    h("span", { class: "m-pe-prtype" }, t(KIND_LABELS[l0.kind])),
  );
  const out: unknown[] = [head];
  if (l0.kind !== "adjustment") out.push(transformSection(ed, e, id));
  if (l0.kind === "adjustment") out.push(adjustSection(ed, e, id));
  if (l0.kind === "fill") out.push(fillSection(ed, e, id));
  if (l0.kind === "shape") out.push(shapeSection(ed, e, id));
  if (l0.kind === "text") out.push(textSection(ed, e, id));
  if (l0.kind === "smart") out.push(smartSection(ed, e, id));
  if (isContainer(l0)) out.push(section(t`Group`, h("p", { class: "m-pe-prnote" }, () => { const l = L(); return l && isContainer(l) ? t`${l.children.length} layers · ${t(l.blend === "pass-through" ? "Pass Through" : BLEND_LABELS[l.blend])}` : ""; })));
  if (l0.mask || l0.vectorMask) out.push(maskSection(ed, e, id));
  else out.push(h("div", { class: "m-pe-prrow" }, h(Button, { size: "sm", variant: "secondary", onClick: () => { ed.run(doc.selection ? "layer.mask.selection" : "layer.mask.reveal"); ed.announce(t`Mask added to ${doc.find(id)?.name ?? ""}`); } }, t`Add Layer Mask`)));
  return out;
}

// ——— transform ———

function transformSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const B = (): Rect | null => { e.rev(); const l = doc.find(id); return l ? boundsOf(doc, l) : null; };
  const locked = (): boolean => { e.rev(); const l = doc.find(id); return !l || l.locks.position || !B(); };
  const num = (label: string, get: (b: Rect) => number, set: (d: ImageDocument, l: Layer, b: Rect, v: number) => void, step: string): Element => field(label, h(NumberInput, {
    size: "sm", class: "m-pe-num", "aria-label": label, step: 1, suffix: "px",
    get disabled() { return locked(); },
    get value() { const b = B(); return b ? get(b) : null; },
    setValue: (v: number | null) => {
      const b = untrack(B);
      if (v == null || !b || Math.round(v) === get(b)) return;
      ed.change(step, (d) => { const l = d.find(id); if (l) set(d, l, b, Math.round(v)); });
      ed.announce(t`${label}: ${Math.round(v)} px`);
    },
  }));
  const flip = (axis: "h" | "v"): void => { ed.change(axis === "h" ? "Flip Horizontal" : "Flip Vertical", (d) => { const l = d.find(id); if (l) flipLayer(d, l, axis); }); ed.announce(axis === "h" ? t`Flipped horizontally` : t`Flipped vertically`); };
  return section(t`Transform`,
    h("div", { class: "m-pe-prgrid" },
      num(t`X`, (b) => b.x, (d, l, _b, v) => placeLayer(d, l, v, untrack(B)!.y), "Move"),
      num(t`Y`, (b) => b.y, (d, l, _b, v) => placeLayer(d, l, untrack(B)!.x, v), "Move"),
      num(t`W`, (b) => b.w, (d, l, b, v) => resizeLayer(d, l, Math.max(1, v), b.h), "Free Transform"),
      num(t`H`, (b) => b.h, (d, l, b, v) => resizeLayer(d, l, b.w, Math.max(1, v)), "Free Transform"),
    ),
    h("div", { class: "m-pe-prrow" },
      h(IconButton, { icon: PRICONS.flipH, size: "sm", variant: "ghost", label: t`Flip horizontal`, disabled: locked, onClick: () => flip("h") }),
      h(IconButton, { icon: PRICONS.flipV, size: "sm", variant: "ghost", label: t`Flip vertical`, disabled: locked, onClick: () => flip("v") }),
    ),
  );
}

// ——— masks ———

function maskSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const L = (): Layer | null => { e.rev(); return doc.find(id); };
  const l0 = doc.find(id)!;
  const parts: unknown[] = [];
  for (const which of ["mask", "vectorMask"] as const) {
    if (!l0[which]) continue;
    const label = which === "mask" ? t`Layer Mask` : t`Vector Mask`;
    const get = (): { density: number; feather: number; enabled: boolean } | undefined => L()?.[which];
    const setM = (d: ImageDocument, patch: Record<string, unknown>): void => { const l = d.find(id); const m = l?.[which]; if (l && m) (l as unknown as Record<string, unknown>)[which] = { ...m, ...patch }; };
    parts.push(h("div", { class: "m-pe-prmask", role: "group", "aria-label": label },
      h("div", { class: "m-pe-prsub" }, label),
      scrubField(ed, { label: t`Density`, step: "Mask Density", min: 0, max: 1, scale: 100, suffix: "%", get: () => get()?.density ?? 1, set: (d, v) => setM(d, { density: v }) }),
      scrubField(ed, { label: t`Feather`, step: "Mask Feather", min: 0, max: 250, step_: 0.1, suffix: "px", get: () => get()?.feather ?? 0, set: (d, v) => setM(d, { feather: v }) }),
      h("div", { class: "m-pe-prrow" },
        h(Checkbox, { label: t`Enabled`, get value() { return !!get()?.enabled; }, setValue: (v: boolean) => { ed.change(v ? "Enable Layer Mask" : "Disable Layer Mask", (d) => setM(d, { enabled: v })); ed.announce(v ? t`Mask enabled` : t`Mask disabled`); } }),
        which === "mask" ? h(Button, { size: "sm", variant: "ghost", onClick: () => { ed.change("Invert Mask", (d) => { const m = d.find(id)?.mask; if (m) setM(d, { invert: !m.invert }); }); ed.announce(t`Mask inverted`); } }, t`Invert`) : null,
        which === "mask" ? h(Button, { size: "sm", variant: "ghost", onClick: () => ed.run("select.mask") }, t`Select and Mask…`) : null,
        h(IconButton, { icon: ICONS.trash, size: "sm", variant: "ghost", label: t`Delete ${label}`, onClick: () => { ed.change(which === "mask" ? "Delete Layer Mask" : "Delete Vector Mask", (d) => { const l = d.find(id); if (l) delete (l as unknown as Record<string, unknown>)[which]; }); ed.announce(t`${label} deleted`); } }),
      ),
    ));
  }
  return section(t`Masks`, ...parts);
}

// ——— adjustment layers ———

function adjustSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const A = (): AdjustmentLayer | null => { e.rev(); const l = doc.find(id); return l?.kind === "adjustment" ? l : null; };
  const a0 = doc.find(id) as AdjustmentLayer;
  const op = a0.adjust.id, info = getFilter(op), def = ADJUSTMENTS.find((x) => x.id === op);
  const title = t(def?.label ?? op);
  const edit = liveEdit(ed, `${def?.label ?? op} Adjustment`);
  const param = (k: string): unknown => A()?.adjust.params[k];
  const setP = (d: ImageDocument, k: string, v: unknown): void => { const l = d.find(id); if (l?.kind === "adjustment") l.adjust = { ...l.adjust, params: { ...l.adjust.params, [k]: v } }; };
  const body: unknown[] = [];
  if (!info) body.push(h("p", { class: "m-pe-prnote" }, t`${title}: not available`));
  else if (op === "curves") {
    body.push(h(CurveEditor, {
      class: "m-pe-prcurves", motion: !!ed.prefs().motion,
      get value() { return (A()?.adjust.params as unknown as CurvesParams | undefined) ?? identityCurves(); },
      setValue: (v: CurvesParams) => edit.live((d) => { const l = d.find(id); if (l?.kind === "adjustment") l.adjust = { ...l.adjust, params: { ...(v as unknown as Record<string, unknown>) } }; }),
      onCommit: () => { edit.done(); ed.announce(t`Curves changed`); },
    }));
  } else {
    for (const [k, spec] of Object.entries(info.params)) {
      const label = k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1").toLowerCase();
      body.push(h(AdjustSlider, {
        label: t(label), min: spec.min, max: spec.max, step: spec.step ?? (spec.max - spec.min > 20 ? 1 : 0.01), default: spec.default, centered: spec.centered, unit: spec.unit,
        motion: !!ed.prefs().motion,
        get value() { const v = param(k); return typeof v === "number" ? v : spec.default; },
        setValue: (v: number) => edit.live((d) => setP(d, k, v)),
        onCommit: (v: number) => { edit.done(); ed.announce(t`${t(label)}: ${Math.round(v * 100) / 100}`); },
      }));
    }
    for (const [k, v] of Object.entries(info.defaults)) {
      if (typeof v !== "boolean") continue;
      const label = k.charAt(0).toUpperCase() + k.slice(1).replace(/([A-Z])/g, " $1").toLowerCase();
      body.push(h(Checkbox, { label: t(label), get value() { return !!(param(k) ?? v); }, setValue: (x: boolean) => edit.once((d) => setP(d, k, x)) }));
    }
  }
  body.push(h("div", { class: "m-pe-prrow" },
    h(Button, {
      size: "sm", variant: "ghost", icon: PRICONS.reset,
      onClick: () => { edit.once((d) => { const l = d.find(id); if (l?.kind === "adjustment") l.adjust = { ...l.adjust, params: op === "curves" ? { ...(identityCurves() as unknown as Record<string, unknown>) } : defaultParams(op) }; }); ed.announce(t`${title} reset`); },
    }, t`Reset`),
    h(Checkbox, { label: t`Clip to layer below`, get value() { return !!A()?.clip; }, setValue: (v: boolean) => { ed.change(v ? "Create Clipping Mask" : "Release Clipping Mask", (d) => { const l = d.find(id); if (l) l.clip = v; }); } }),
  ));
  return section(title, ...body);
}

// ——— fill, shape, text, smart ———

const rgbaOf = (s: string, a = 1): RGBA => fromHex(s, a);

function fillSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const F = (): FillLayer | null => { e.rev(); const l = doc.find(id); return l?.kind === "fill" ? l : null; };
  const p0 = (doc.find(id) as FillLayer).paint;
  if (p0.type !== "solid") {
    return section(t`Fill`, h("p", { class: "m-pe-prnote" }, p0.type === "gradient" ? t`Gradient fill` : t`Pattern fill`),
      h(Button, { size: "sm", variant: "secondary", onClick: () => showPanel(ed, p0.type === "gradient" ? "gradients" : "patterns") }, p0.type === "gradient" ? t`Gradients…` : t`Patterns…`));
  }
  return section(t`Fill`, field(t`Color`, h(ColorInput, {
    "aria-label": t`Fill color`,
    get value() { const p = F()?.paint; return p?.type === "solid" ? hex(p.color) : "#000000"; },
    setValue: (v: string) => { ed.change("Fill Color", (d) => { const l = d.find(id); if (l?.kind === "fill") l.paint = { type: "solid", color: rgbaOf(v) }; }); ed.announce(t`Fill color ${v}`); },
  })));
}

function shapeSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const S = (): ShapeLayer | null => { e.rev(); const l = doc.find(id); return l?.kind === "shape" ? l : null; };
  const l0 = doc.find(id) as ShapeLayer;
  const editShape = (label: string, fn: (l: ShapeLayer) => void): void => { ed.change(label, (d) => { const l = d.find(id); if (l?.kind === "shape") fn(l); }); };
  const parts: unknown[] = [
    field(t`Fill`, h(ColorInput, {
      "aria-label": t`Shape fill`,
      get value() { const p = S()?.fillPaint; return p?.type === "solid" ? hex(p.color) : ""; },
      setValue: (v: string) => editShape("Shape Fill", (l) => { l.fillPaint = v ? { type: "solid", color: rgbaOf(v) } : null; }),
    })),
    field(t`Stroke`, h(ColorInput, {
      "aria-label": t`Shape stroke`,
      get value() { const s = S()?.stroke; return s?.paint.type === "solid" ? hex(s.paint.color) : ""; },
      setValue: (v: string) => editShape("Shape Stroke", (l) => { l.stroke = v ? { ...(l.stroke ?? { width: 3, align: "inside", cap: "butt", join: "miter" }), paint: { type: "solid", color: rgbaOf(v) } } : null; }),
    })),
    scrubField(ed, { label: t`Stroke width`, step: "Shape Stroke", min: 0, max: 200, step_: 0.5, suffix: "px", get: () => S()?.stroke?.width ?? 0, disabled: () => !S()?.stroke, set: (d, v) => { const l = d.find(id); if (l?.kind === "shape" && l.stroke) l.stroke = { ...l.stroke, width: v }; } }),
  ];
  const live = l0.live;
  if (live?.type === "rect") parts.push(scrubField(ed, { label: t`Corner radius`, step: "Live Shape Properties", min: 0, max: Math.max(1, Math.min(live.w, live.h) / 2), step_: 1, suffix: "px", get: () => { const v = S()?.live; return v?.type === "rect" ? v.radius[0] : 0; }, set: (d, v) => setLiveShape(d, id, { radius: [v, v, v, v] }) }));
  if (live?.type === "polygon") {
    parts.push(scrubField(ed, { label: t`Sides`, step: "Live Shape Properties", min: 3, max: 64, step_: 1, get: () => { const v = S()?.live; return v?.type === "polygon" ? v.sides : 3; }, set: (d, v) => setLiveShape(d, id, { sides: Math.round(v) }) }));
    parts.push(scrubField(ed, { label: t`Star indent`, step: "Live Shape Properties", min: 0, max: 0.99, scale: 100, suffix: "%", get: () => { const v = S()?.live; return v?.type === "polygon" ? v.star ?? 0 : 0; }, set: (d, v) => setLiveShape(d, id, { star: v }) }));
  }
  if (!live) parts.push(h("p", { class: "m-pe-prnote" }, () => { const b = S() ? pathBounds(S()!.path) : null; return b ? t`Path ${Math.round(b.w)} × ${Math.round(b.h)} px` : ""; }));
  return section(t`Shape`, ...parts);
}

function textSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const T = (): TextLayer | null => { e.rev(); const l = doc.find(id); return l?.kind === "text" ? l : null; };
  let draft: string | null = null;
  const commit = (): void => { const l = untrack(T), v = draft; draft = null; if (l && v != null && v !== plainText(l.text)) { setText(doc, id, v); ed.announce(t`Text changed`); } };
  return section(t`Type`,
    field(t`Text`, h(Textarea, {
      class: "m-pe-prtext", rows: 3, autosize: true, "aria-label": t`Text`,
      get value() { const l = T(); return l ? plainText(l.text) : ""; },
      setValue: (v: string) => { draft = v; },
      onBlur: commit,
    }), "is-wide"),
    scrubField(ed, { label: t`Size`, step: "Font Size", min: 1, max: 1296, step_: 0.5, suffix: "pt", get: () => T()?.text.char.size ?? 12, set: (d, v) => { const l = d.find(id); if (l?.kind === "text") editText(d, id, (x) => { x.char = { ...x.char, size: v }; for (const p of x.paragraphs) for (const r of p.runs) if (r.style.size != null) r.style = { ...r.style, size: v }; }); } }),
    field(t`Color`, h(ColorInput, {
      "aria-label": t`Text color`,
      get value() { const l = T(); return l ? hex(l.text.char.color) : "#000000"; },
      setValue: (v: string) => { editText(doc, id, (x) => { const c = rgbaOf(v); x.char = { ...x.char, color: c }; for (const p of x.paragraphs) for (const r of p.runs) if (r.style.color) r.style = { ...r.style, color: c }; }, "Text Color"); ed.announce(t`Text color ${v}`); },
    })),
    h("div", { class: "m-pe-prrow" },
      h(Button, { size: "sm", variant: "secondary", onClick: () => showPanel(ed, "character") }, t`Character…`),
      h(Button, { size: "sm", variant: "secondary", onClick: () => showPanel(ed, "paragraph") }, t`Paragraph…`),
    ),
  );
}

function smartSection(ed: Editor, e: DocEntry, id: string): Element {
  const doc = e.doc;
  const M = (): SmartLayer | null => { e.rev(); const l = doc.find(id); return l?.kind === "smart" ? l : null; };
  return section(t`Smart Object`,
    h("p", { class: "m-pe-prnote" }, () => { const l = M(); return l ? t`${l.source.name ?? t`Embedded`} · ${l.source.width} × ${l.source.height} px${l.source.linked ? ` · ${t`linked`}` : ""}` : ""; }),
    () => {
      const l = M();
      if (!l?.filters.length) return null;
      return h("div", { class: "m-pe-prfilters", role: "group", "aria-label": t`Smart Filters` },
        h(Checkbox, { label: t`Smart Filters`, get value() { return !!M()?.filtersEnabled; }, setValue: (v: boolean) => setSmartFiltersEnabled(doc, id, v) }),
        ...l.filters.map((f, i) => h(Checkbox, { class: "m-pe-prfilter", label: t(ADJUSTMENTS.find((a) => a.id === f.id)?.label ?? f.id), get value() { return !!M()?.filters[i]?.enabled; }, setValue: (v: boolean) => setSmartFilter(doc, id, i, { enabled: v }) })),
      );
    },
    h("div", { class: "m-pe-prrow" }, h(Button, { size: "sm", variant: "secondary", onClick: () => ed.run("layer.smart.edit") }, t`Edit Contents`)),
  );
}

// ——— no active layer: the document ———

function docProps(ed: Editor, e: DocEntry): unknown {
  const doc = e.doc;
  const R = (): number => e.rev();
  void ed;
  return [
    h("div", { class: "m-pe-prhead" }, h("span", { class: "m-pe-prname" }, () => { R(); return doc.name; }), h("span", { class: "m-pe-prtype" }, t`Document`)),
    section(t`Canvas`, h("dl", { class: cx("m-pe-prdl") },
      h("dt", {}, t`Size`), h("dd", {}, () => { R(); return `${doc.width} × ${doc.height} px`; }),
      h("dt", {}, t`Resolution`), h("dd", {}, () => { R(); return `${doc.dpi} ppi`; }),
      h("dt", {}, t`Mode`), h("dd", {}, () => { R(); return `${doc.mode.toUpperCase()} · ${doc.depth} ${t`bit`}`; }),
      h("dt", {}, t`Profile`), h("dd", {}, () => { R(); return doc.profile; }),
      h("dt", {}, t`Layers`), h("dd", {}, () => { R(); return String(doc.all().length); }),
    )),
    h("div", { class: "m-pe-prrow" },
      h(Button, { size: "sm", variant: "secondary", onClick: () => ed.run("image.size") }, t`Image Size…`),
      h(Button, { size: "sm", variant: "secondary", onClick: () => ed.run("image.canvas") }, t`Canvas Size…`),
    ),
  ];
}

/** Has a layer content the transform fields can move? (tests, other panels) */
export const transformable = (doc: ImageDocument, l: Layer): boolean => !l.locks.position && (hasRaster(l) || l.kind === "fill" || isContainer(l)) && !!boundsOf(doc, l);
