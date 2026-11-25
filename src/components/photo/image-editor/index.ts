// ImageEditor (march/photo): a photo editor built from the photo parts. Folder: src/components/photo/image-editor/.
//   <ImageEditor src={file} variant="quick" aspect={1} onDone={(blob, edit) => upload(blob)} />
// variant "quick" is the profile / post flow: crop → filter → adjust → Done, one step at a time on a phone-like card.
// The edit is non-destructive (an op list: crop, the look at its strength, the adjustments) with undo / redo (Ctrl+Z,
// Ctrl+Shift+Z), the original under a press-and-hold, the predicted file size on Done. Panels swap with a short slide
// on the motion engine (`motion={false}` or reduced motion: no slide).
import "./image-editor.css";
import { signal, computed, effect, untrack, batch } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, uid, debounce, type ClassProp, type MaybeFn, type Handler } from "../../../core/util.ts";
import { locale } from "../../../core/i18n.ts";
import { glyph } from "../../../ui/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { live } from "../../../forms/util.ts";
import { undoHistory } from "../../../managers/undo/history.ts";
import { Button } from "../../actions/button/index.ts";
import { UndoRedo } from "../../actions/undo-redo/index.ts";
import { Chip } from "../../actions/chip/index.ts";
import { ImageView, type ImageViewApi } from "../image-view/index.ts";
import { CropBox, cropParams, FULL_CROP, type CropRect } from "../crop-box/index.ts";
import { FilterStrip } from "../filter-strip/index.ts";
import { AdjustSlider } from "../adjust-slider/index.ts";
import { ToolRail, type ToolRailItem } from "../tool-rail/index.ts";
import { LOOKS, look as lookOps, type Look } from "../../../image/looks.ts";
import { crop as cropOp } from "../../../image/ops/crop.ts";
import { exposure, EXPOSURE } from "../../../image/ops/exposure.ts";
import { contrast, CONTRAST } from "../../../image/ops/contrast.ts";
import { highlights, HIGHLIGHTS } from "../../../image/ops/highlights.ts";
import { shadows, SHADOWS } from "../../../image/ops/shadows.ts";
import { temperature, TEMPERATURE } from "../../../image/ops/temperature.ts";
import { saturation, SATURATION } from "../../../image/ops/saturation.ts";
import { vibrance, VIBRANCE } from "../../../image/ops/vibrance.ts";
import { clarity, CLARITY } from "../../../image/ops/clarity.ts";
import { predictSize, type ExportOptions } from "../../../image/export.ts";
import type { ImageOp } from "../../../image/op.ts";
import type { Raster } from "../../../image/raster.ts";
import type { ImageInput } from "../../../image/io.ts";
import { crop as cropIcon } from "../../../icons/glyphs/crop.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import { sliders } from "../../../icons/glyphs/sliders.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A step of the editor. */
export type EditorTool = "crop" | "filter" | "adjust";
/** An adjustment the "adjust" step offers. */
export interface EditorAdjustment { id: string; label: string; def: { readonly params?: unknown }; make: (v: number) => ImageOp; key: string }

/** What the editor holds (also what onDone hands back with the ops). */
export interface ImageEditorState {
  crop: CropRect;
  look: string | null;
  /** 0–100. */
  strength: number;
  /** Adjustment id → value. */
  adjust: Record<string, number>;
}

/** The built-in adjustments of the quick editor (labels translated at render). */
export const QUICK_ADJUSTMENTS: readonly EditorAdjustment[] = [
  { id: "exposure", label: "Exposure", def: EXPOSURE, make: (v) => exposure(v), key: "amount" },
  { id: "contrast", label: "Contrast", def: CONTRAST, make: (v) => contrast(v), key: "amount" },
  { id: "highlights", label: "Highlights", def: HIGHLIGHTS, make: (v) => highlights(v), key: "amount" },
  { id: "shadows", label: "Shadows", def: SHADOWS, make: (v) => shadows(v), key: "amount" },
  { id: "warmth", label: "Warmth", def: TEMPERATURE, make: (v) => temperature(v), key: "amount" },
  { id: "saturation", label: "Saturation", def: SATURATION, make: (v) => saturation(v), key: "amount" },
  { id: "vibrance", label: "Vibrance", def: VIBRANCE, make: (v) => vibrance(v), key: "amount" },
  { id: "clarity", label: "Clarity", def: CLARITY, make: (v) => clarity(v), key: "amount" },
];

/** The op list for an editor state (crop first, then the look at its strength, then the adjustments). */
export function editorOps(s: ImageEditorState, size: { width: number; height: number } | null, adjustments: readonly EditorAdjustment[] = QUICK_ADJUSTMENTS, looks: readonly Look[] = LOOKS, shape: "rect" | "circle" = "rect"): ImageOp[] {
  const out: ImageOp[] = [];
  const c = s.crop;
  if (size && (c.x !== 0 || c.y !== 0 || c.w !== 1 || c.h !== 1 || c.angle !== 0 || shape === "circle")) out.push(cropOp(cropParams(c, size.width, size.height, shape)));
  if (s.look && s.strength > 0) {
    const l = looks.find((x) => x.id === s.look);
    if (l) out.push(...(looks === LOOKS ? lookOps(l.id, s.strength / 100) : l.ops.map((o) => ({ ...o, mix: (o.mix ?? 1) * (s.strength / 100) }))));
  }
  for (const a of adjustments) { const v = s.adjust[a.id]; if (v) out.push(a.make(v)); }
  return out;
}

/** "240 KB" in the page's language (FORMAT bytes). */
export const formatFileSize = (n: number, loc?: string): string => {
  const [v, unit] = n >= 1048576 ? [n / 1048576, "megabyte"] : [Math.max(1, Math.round(n / 1024)), "kilobyte"];
  return new Intl.NumberFormat(loc, { style: "unit", unit, unitDisplay: "short", maximumFractionDigits: v < 10 && unit === "megabyte" ? 1 : 0 }).format(v as number);
};

const EMPTY: ImageEditorState = { crop: FULL_CROP, look: null, strength: 100, adjust: {} };

export interface ImageEditorProps {
  /** The photo: a File / Blob, a URL (CORS-readable), an image / canvas / bitmap or a Raster. @tr Fotoğraf: File / Blob, bir URL (CORS ile okunabilir), bir görsel / tuval / bitmap ya da bir Raster. */
  src: MaybeFn<ImageInput | Raster | null | undefined>;
  /** "quick" (default: crop, filter, adjust, done). Other variants (full, mobile, story, annotator, avatar) arrive in later releases. @tr "quick" (varsayılan: kırp, filtre, ayarla, bitti). Diğer türler (full, mobile, story, annotator, avatar) sonraki sürümlerde gelir. */
  variant?: "quick" | undefined;
  /** The steps, in order (default crop, filter, adjust). @tr Adımlar, sırayla (varsayılan crop, filter, adjust). */
  tools?: readonly EditorTool[] | undefined;
  /** The step shown first (default the first of `tools`). @tr İlk gösterilen adım (varsayılan `tools`'un ilki). */
  start?: EditorTool | undefined;
  /** Fixed crop aspect (width / height, e.g. 1 for a profile photo); omitted: the presets choose. @tr Sabit kırpma oranı (genişlik / yükseklik, ör. profil fotoğrafı için 1); verilmezse hazır oranlar seçer. */
  aspect?: number | null | undefined;
  /** "rect" (default) or "circle" (avatars: the result is round, transparent outside). @tr "rect" (varsayılan) ya da "circle" (avatarlar: sonuç yuvarlak, dışı saydam). */
  shape?: "rect" | "circle" | undefined;
  /** The looks offered (default the 13 built-in looks). @tr Sunulan görünümler (varsayılan 13 yerleşik görünüm). */
  looks?: readonly Look[] | undefined;
  /** The adjustments offered (default exposure, contrast, highlights, shadows, warmth, saturation, vibrance, clarity). @tr Sunulan ayarlar (varsayılan pozlama, kontrast, parlak alanlar, gölgeler, sıcaklık, doygunluk, canlılık, netlik). */
  adjustments?: readonly EditorAdjustment[] | undefined;
  /** The file Done makes: type, quality, width, maxBytes (default JPEG 0.9, 1600 px wide at most). @tr Bitti'nin ürettiği dosya: tür, kalite, genişlik, maxBytes (varsayılan JPEG 0.9, en çok 1600 px genişlik). */
  output?: ExportOptions | undefined;
  /** The predicted file size beside Done (default true). @tr Bitti'nin yanında tahmini dosya boyutu (varsayılan true). */
  size?: boolean | undefined;
  /** A starting state (crop, look, strength, adjustments): reopening an edit. @tr Başlangıç durumu (kırpma, görünüm, güç, ayarlar): bir düzenlemeyi yeniden açmak. */
  initial?: Partial<ImageEditorState> | undefined;
  /** Called with the encoded result, the op list and the state when Done is pressed. @tr Bitti'ye basılınca kodlanmış sonuç, işlem listesi ve durumla çağrılır. */
  onDone?: Handler<[blob: Blob, ops: ImageOp[], state: ImageEditorState]> | undefined;
  /** Called when Cancel is pressed (the Cancel button shows only with this). @tr İptal'e basılınca çağrılır (İptal düğmesi yalnız bununla görünür). */
  onCancel?: Handler<[]> | undefined;
  /** Called on every change of the edit. @tr Düzenlemenin her değişikliğinde çağrılır. */
  onChange?: Handler<[ops: ImageOp[], state: ImageEditorState]> | undefined;
  /** `false` turns the editor's animations off (panel slides, and the parts' own motion). @tr `false` düzenleyicinin animasyonlarını kapatır (panel kaymaları ve parçaların kendi hareketleri). */
  motion?: MaybeFn<boolean | undefined>;
  /** Description of the photo. @tr Fotoğrafın açıklaması. */
  alt?: MaybeFn<string | undefined>;
  /** Own texts; each falls back to the built-in one. `adjust` renames adjustments by id. @tr Kendi metinlerin; her biri yerleşik olana döner. `adjust` ayarları kimliğe göre yeniden adlandırır. */
  labels?: {
    editor?: string; title?: string; done?: string; cancel?: string; crop?: string; filter?: string; adjust?: string; tools?: string; size?: string; working?: string;
    adjustments?: Readonly<Record<string, string>>;
  } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

/** `<ImageEditor src={file} aspect={1} onDone={(blob) => save(blob)} />` */
export function ImageEditor(props: ImageEditorProps): Element {
  const id = uid("m-ied");
  const L = (): NonNullable<ImageEditorProps["labels"]> => props.labels ?? {};
  const tools = (): readonly EditorTool[] => props.tools?.length ? props.tools : ["crop", "filter", "adjust"];
  const adjustments = (): readonly EditorAdjustment[] => props.adjustments ?? QUICK_ADJUSTMENTS;
  const looks = (): readonly Look[] => props.looks ?? LOOKS;
  const shape = (): "rect" | "circle" => props.shape ?? "rect";
  const motionOff = (): boolean => still(props.motion);

  const state = signal<ImageEditorState>({ ...EMPTY, ...props.initial, adjust: { ...props.initial?.adjust } });
  const history = undoHistory({ mergeMs: 1500 });
  /** Change the state as one undo step (merge: drags of one control collapse into one step). */
  const change = (patch: Partial<ImageEditorState>, label: string, merge?: string): void => {
    const prev = state.peek(), next = { ...prev, ...patch };
    history.run(label, () => state.set(next), () => state.set(prev), merge);
  };
  // a start step the editor does not offer falls back to the first one
  const tool = signal<EditorTool>(props.start && untrack(tools).includes(props.start) ? props.start : untrack(tools)[0] ?? "crop");
  const adjusting = signal<string>(untrack(adjustments)[0]?.id ?? "exposure");
  const dragging = signal(false);
  const preview = signal<Look | null>(null);
  const busy = signal(false);
  const base = signal<Raster | null>(null);
  let view: ImageViewApi | null = null;

  const size = computed(() => { const b = base(); return b ? { width: b.width, height: b.height } : null; });
  const ops = computed(() => editorOps(state(), size(), adjustments(), looks(), shape()));
  // what the view shows: while cropping, the whole photo (CropBox frames it); a hovered look shows live
  const shown = computed(() => {
    const s = state(), p = preview();
    const view: ImageEditorState = tool() === "crop" ? { ...s, crop: FULL_CROP } : s;
    return editorOps(p ? { ...view, look: p.id, strength: 100 } : view, size(), adjustments(), p ? [...looks(), p] : looks(), tool() === "crop" ? "rect" : shape());
  });
  // onChange: every change after the start (not the first run)
  let started = false;
  effect(() => { const o = ops(), s = state(); if (started) untrack(() => props.onChange?.(o, s)); started = true; });

  // predicted file size (re-measured a moment after the edit settles)
  const bytes = signal<number | null>(null);
  const measureSize = debounce(() => { const r = view?.render(false); if (r) void predictSize(r, out()).then((n) => bytes.set(n)).catch(() => bytes.set(null)); }, 450);
  effect(() => { ops(); if (props.size !== false && !dragging()) untrack(measureSize); });
  const out = (): ExportOptions => ({ type: "image/jpeg", quality: 0.9, ...props.output, ...(props.output?.width || props.output?.height ? {} : { width: Math.min(1600, base.peek()?.width ?? 1600) }) });

  const done = async (): Promise<void> => {
    if (!view || busy.peek()) return;
    busy.set(true);
    try {
      const o = out();
      const blob = await view.toBlob(shape() === "circle" && (!o.type || o.type === "image/jpeg") ? { ...o, type: "image/png" } : o);
      if (blob) props.onDone?.(blob, ops.peek(), state.peek());
    } finally { busy.set(false); }
  };

  // ---------------------------------------------------------------- panels
  const panel = h("div", { class: "m-ied-panel", id: `${id}-panel`, role: "tabpanel", "aria-labelledby": () => `${id}-${tool()}` }) as HTMLElement;
  const adjustment = (): EditorAdjustment => adjustments().find((a) => a.id === adjusting()) ?? adjustments()[0]!;
  const adjustLabel = (a: EditorAdjustment): string => L().adjustments?.[a.id] ?? t(a.label);

  const filterPanel = (): unknown => h(FilterStrip, {
    looks, source: () => base(), value: live(() => state().look), strength: () => state().strength, motion: () => !motionOff(),
    onChange: (v: string | null) => change({ look: v, strength: v === state.peek().look ? state.peek().strength : 100 }, "look"),
    onStrength: (v: number) => change({ strength: v }, "strength", "strength"),
    onPreview: (l: Look | null) => preview.set(l), "aria-label": L().filter ?? t`Filter`,
  });
  const adjustPanel = (): unknown => h("div", { class: "m-ied-adjust" },
    h("div", { class: "m-ied-chips", role: "group", "aria-label": () => L().adjust ?? t`Adjust` },
      () => adjustments().map((a) => h(Chip, {
        selected: () => adjusting() === a.id, onClick: () => adjusting.set(a.id), size: "sm",
        class: () => cx("m-ied-chip", (state().adjust[a.id] ?? 0) !== 0 && "is-set"),
      }, () => adjustLabel(a)))),
    () => {
      const a = adjustment(), spec = (a.def.params as Record<string, { min: number; max: number; step?: number; default: number; unit?: string }> | undefined)?.[a.key];
      return h(AdjustSlider, {
        label: adjustLabel(a), min: spec?.min ?? -100, max: spec?.max ?? 100, step: spec?.step ?? 1, default: spec?.default ?? 0, centered: true, unit: spec?.unit,
        gradient: a.id === "warmth" ? "temperature" : a.id === "saturation" || a.id === "vibrance" ? "saturation" : undefined,
        value: live(() => state().adjust[a.id] ?? 0), motion: () => !motionOff(),
        onChange: (v: number) => { dragging.set(true); change({ adjust: { ...state.peek().adjust, [a.id]: v } }, adjustLabel(a), `adj:${a.id}`); },
        onCommit: () => dragging.set(false),
      });
    });

  // the stage: the view, framed by CropBox while cropping
  const viewEl = h(ImageView, {
    src: props.src, ops: () => shown(), alt: props.alt, dragging: () => dragging(), motion: () => !motionOff(), badges: false,
    api: (a: ImageViewApi) => { view = a; },
    onRender: () => { const o = view?.original() ?? null; if (o !== base.peek()) base.set(o); },
  });
  const stage = h("div", { class: "m-ied-stage" }, () => tool() === "crop"
    ? h(CropBox, {
        value: live(() => state().crop), aspect: props.aspect, shape: () => shape(), source: () => base(), motion: () => !motionOff(),
        onChange: (v: CropRect) => change({ crop: v }, t`Crop`, "crop"),
      }, viewEl)
    : viewEl);

  // panel swaps slide in from the side the new step is on
  let lastIndex = untrack(tools).indexOf(untrack(tool));
  effect(() => {
    const tl = tool(), i = tools().indexOf(tl);
    untrack(() => {
      panel.replaceChildren(h("div", { class: "m-ied-pane" }, tl === "filter" ? filterPanel() : tl === "adjust" ? adjustPanel() : null) as Node);
      if (!motionOff() && lastIndex >= 0 && i !== lastIndex) play(panel.firstElementChild!, { opacity: [0, 1], transform: [`translateX(${i > lastIndex ? 24 : -24}px)`, "translateX(0px)"] }, { duration: 260, easing: "out" });
      lastIndex = i;
    });
  });

  const icons: Record<EditorTool, unknown> = { crop: glyph(cropIcon), filter: glyph(sparkles), adjust: glyph(sliders) };
  const names: Record<EditorTool, () => string> = { crop: () => L().crop ?? t`Crop`, filter: () => L().filter ?? t`Filter`, adjust: () => L().adjust ?? t`Adjust` };
  const railTools = computed<ToolRailItem[]>(() => tools().map((tl) => ({ id: tl, label: names[tl], icon: icons[tl] as ToolRailItem["icon"] })));

  const onKeyDown = (e: KeyboardEvent): void => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "z" || k === "y") { e.preventDefault(); void ((k === "z" && !e.shiftKey) ? history.undo() : history.redo()); }
  };

  return h("section", {
    class: () => cx("m-ied", `m-ied-${props.variant ?? "quick"}`, busy() && "is-busy", val(props.class)), "aria-label": () => L().editor ?? t`Photo editor`, onKeyDown,
  },
    h("header", { class: "m-ied-bar" },
      props.onCancel ? h(Button, { variant: "ghost", size: "sm", onClick: () => props.onCancel?.() }, () => L().cancel ?? t`Cancel`) : h("span", { class: "m-ied-spacer" }),
      h("h2", { class: "m-ied-title" }, () => L().title ?? names[tool()]()),
      h(UndoRedo, { history, size: "sm", class: "m-ied-undo" }),
      h("div", { class: "m-ied-done" },
        props.size === false ? null : h("span", { class: "m-ied-size", "aria-live": "polite" }, () => { const n = bytes(); return n == null ? "" : `${L().size ?? t`about`} ${formatFileSize(n, locale())}`; }),
        h(Button, { variant: "primary", size: "sm", loading: () => busy(), onClick: () => { void done(); } }, () => (busy() ? L().working ?? t`Saving…` : L().done ?? t`Done`)))),
    stage,
    panel,
    tools().length > 1 ? h(ToolRail, {
      tools: railTools, value: () => tool(), onChange: (v: string) => batch(() => { preview.set(null); tool.set(v as EditorTool); }),
      orientation: "horizontal", labelMode: "show", size: "sm", label: () => L().tools ?? t`Editing steps`, shortcuts: false, motion: () => !motionOff(), class: "m-ied-rail",
    }) : null);
}
