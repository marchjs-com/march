// Layer › Layer Style: blending options and the ten effects (drop / inner shadow, outer / inner glow, bevel & emboss,
// satin, color / gradient / pattern overlay, stroke). The side list switches effects on and opens their settings; every
// change is drawn live on the canvas through a preview transaction, OK keeps it as one history step, Cancel leaves none.
import { signal, untrack, type Signal } from "../../../../core/reactive.ts";
import { h } from "../../../../dom/h.ts";
import { t } from "../../../../core/i18n.ts";
import { TabList } from "../../../navigation/tabs/index.ts";
import { Checkbox } from "../../../forms/checkbox/index.ts";
import { GradientEditor, gradientCss, parseGradient } from "../../../composite/gradient-editor/index.ts";
import { parse as parseColor } from "../../../composite/color-picker/color.ts";
import { FX_DEFAULTS, builtinPatterns, type LayerStyle, type Gradient, type Pattern, type RGBA, type BlendMode } from "../../../../image/doc/index.ts";
import type { Editor } from "../editor.ts";
import type { DialogRequest, DialogContext } from "./index.ts";
import { dialog, preview, livePreview, previewToggle, lens, pct, row, num, numRow, sliderRow, pickRow, colorRow, check, seg, section, blendOptions, hex, nothing, type Opt } from "./kit.ts";

export type FxKey = "dropShadow" | "innerShadow" | "outerGlow" | "innerGlow" | "bevel" | "satin" | "colorOverlay" | "gradientOverlay" | "patternOverlay" | "stroke";
type Page = "blending" | FxKey;
export const FX_KEYS: FxKey[] = ["bevel", "stroke", "innerShadow", "innerGlow", "satin", "colorOverlay", "gradientOverlay", "patternOverlay", "outerGlow", "dropShadow"];
const LISTS = new Set<FxKey>(["dropShadow", "innerShadow", "colorOverlay", "gradientOverlay", "stroke"]);

export const fxLabel = (k: Page): string => ({
  blending: t`Blending Options`, dropShadow: t`Drop Shadow`, innerShadow: t`Inner Shadow`, outerGlow: t`Outer Glow`, innerGlow: t`Inner Glow`,
  bevel: t`Bevel & Emboss`, satin: t`Satin`, colorOverlay: t`Color Overlay`, gradientOverlay: t`Gradient Overlay`, patternOverlay: t`Pattern Overlay`, stroke: t`Stroke`,
}[k]);

type Fx = Record<string, unknown> & { enabled: boolean };

/** A new effect of a kind (the engine's defaults; gradient and pattern overlays from the editor's colors). */
export function newFx(ed: Editor, k: FxKey): Fx {
  if (k === "gradientOverlay") return { enabled: true, blend: "normal", opacity: 1, value: twoStop(ed.fg.peek(), ed.bg.peek(), 90) };
  if (k === "patternOverlay") return { enabled: true, blend: "normal", opacity: 1, value: { pattern: patterns(ed)[0]!, scale: 1 } };
  return FX_DEFAULTS[k]() as unknown as Fx;
}
const twoStop = (a: RGBA, b: RGBA, angle: number): Gradient => withAngle({ type: "linear", stops: [{ at: 0, color: a }, { at: 1, color: b }], from: [0, 0.5], to: [1, 0.5], relative: true }, angle);
/** Start and end (relative to the layer) of a gradient running at `angle` degrees through the center. */
function withAngle(g: Gradient, angle: number): Gradient {
  const r = (angle * Math.PI) / 180, dx = Math.cos(r) / 2, dy = -Math.sin(r) / 2;
  return { ...g, relative: true, from: [0.5 - dx, 0.5 - dy], to: [0.5 + dx, 0.5 + dy] };
}
const angleOf = (g: Gradient): number => Math.round((Math.atan2(-(g.to[1] - g.from[1]), g.to[0] - g.from[0]) * 180) / Math.PI);

/** Patterns: the editor's own (Edit › Define Pattern) then the built-in ones. */
export function patterns(ed: Editor): Pattern[] {
  const own = (ed.shared.patterns as Pattern[] | undefined) ?? [];
  return [...own, ...builtinPatterns().filter((b) => !own.some((p) => p.id === b.id))];
}

const getFx = (s: LayerStyle, k: FxKey): Fx | undefined => (LISTS.has(k) ? (s[k] as Fx[] | undefined)?.[0] : (s[k] as Fx | undefined));
function ensureFx(ed: Editor, s: LayerStyle, k: FxKey): Fx {
  const cur = getFx(s, k);
  if (cur) return cur;
  const f = newFx(ed, k);
  (s as unknown as Record<string, unknown>)[k] = LISTS.has(k) ? [f] : f;
  return f;
}
const at = (o: Record<string, unknown>, path: string[]): unknown => path.reduce<unknown>((x, p) => (x as Record<string, unknown> | undefined)?.[p], o);
function put(o: Record<string, unknown>, path: string[], v: unknown): void {
  let x = o;
  for (const p of path.slice(0, -1)) x = (x[p] ??= {}) as Record<string, unknown>;
  x[path[path.length - 1]!] = v;
}

/** gradientCss / parseGradient of the GradientEditor ↔ the document's gradient (colors as 0–1 RGBA). */
export function toCss(g: Gradient): string {
  return gradientCss({ type: g.type === "radial" ? "radial" : "linear", angle: (90 - angleOf(g) + 360) % 360, stops: g.stops.map((s) => ({ at: s.at * 100, color: hex(s.color) })) });
}
export function fromCss(css: string, prev: Gradient): Gradient | null {
  const p = parseGradient(css);
  if (!p) return null;
  const stops = p.stops.map((s) => { const c = parseColor(s.color); return { at: s.at / 100, color: (c ? [c.r / 255, c.g / 255, c.b / 255, c.a] : [0, 0, 0, 1]) as RGBA }; });
  return withAngle({ ...prev, type: p.type === "radial" ? "radial" : "linear", stops }, p.type === "linear" ? (90 - p.angle + 360) % 360 : angleOf(prev));
}

export default function layerStyle(ed: Editor, req: DialogRequest, _ctx: DialogContext): Promise<unknown> | undefined {
  const doc = ed.doc, layer = doc?.active;
  if (!doc || !layer) { nothing(ed, t`Layer Style`); return undefined; }
  const id = layer.id;
  const st = signal<LayerStyle>(structuredClone(layer.styles ?? { enabled: true }));
  const blend0 = layer.blend === "pass-through" ? "normal" : layer.blend, blend = signal<BlendMode>(blend0), opacity = signal(layer.opacity), fill = signal(layer.fill);
  const globalLight = signal({ ...doc.globalLight });
  const page = signal<Page>((req.data as Page | undefined) ?? (FX_KEYS.find((k) => getFx(untrack(st), k)?.enabled) ?? "blending"));
  const on = signal(true);

  const update = (fn: (s: LayerStyle) => void): void => { const n = structuredClone(untrack(st)); fn(n); n.enabled = true; st.set(n); };
  /** A signal on one field of an effect (dots for nested fields: "highlight.color"). */
  const f = <T>(k: FxKey, field: string, def?: T): Signal<T> => {
    const path = field.split(".");
    return lens(() => (at(getFx(st(), k) ?? newFx(ed, k), path) as T | undefined) ?? (def as T), (v) => update((s) => put(ensureFx(ed, s, k), path, v)));
  };
  const enabled = (k: FxKey): Signal<boolean> => lens(() => !!getFx(st(), k)?.enabled, (v) => { update((s) => { ensureFx(ed, s, k).enabled = v; }); ed.announce(v ? t`${fxLabel(k)} on` : t`${fxLabel(k)} off`); });
  // global light: the shared angle / altitude of effects that use it
  const angle = (k: FxKey): Signal<number> => {
    const own = f<number>(k, "angle", 120), uses = f<boolean>(k, "globalLight", false);
    return lens(() => (uses() ? globalLight().angle : own()), (v) => { if (untrack(uses)) globalLight.set({ ...untrack(globalLight), angle: v }); else own.set(v); });
  };

  const p = preview(doc, "Layer Style", () => {
    const l = doc.find(id);
    if (!l) return;
    l.styles = structuredClone(untrack(st));
    if (untrack(blend) !== blend0) l.blend = untrack(blend);
    l.opacity = untrack(opacity); l.fill = untrack(fill);
    doc.globalLight = { ...untrack(globalLight) };
  });
  const live = livePreview(p, () => on(), () => [st(), blend(), opacity(), fill(), globalLight()]);

  const opts = <T extends string>(o: [T, string][]): Opt<T>[] => o.map(([value, label]) => ({ value, label }));
  const blendRow = (k: FxKey, field = "blend"): unknown => pickRow(t`Blend mode`, f<BlendMode>(k, field), blendOptions);
  const opacityRow = (k: FxKey, field = "opacity"): unknown => sliderRow(t`Opacity`, pct(f<number>(k, field)), { min: 0, max: 100, suffix: "%" });
  const sizeRow = (k: FxKey, label: string, field: string, max = 250): unknown => sliderRow(label, f<number>(k, field, 0), { min: 0, max, suffix: "px" });
  const lightRows = (k: FxKey): unknown[] => [
    row(t`Angle`, () => h("div", { class: "m-pe-ls-angle" }, num(angle(k), { min: -180, max: 360, suffix: "°", label: t`Angle` }), check(f<boolean>(k, "globalLight", false), t`Use Global Light`))),
  ];

  const shadowPage = (k: "dropShadow" | "innerShadow"): unknown[] => [
    section(t`Structure`, blendRow(k), colorRow(t`Color`, f<RGBA>(k, "color")), opacityRow(k), ...lightRows(k),
      sizeRow(k, t`Distance`, "distance", 300), sliderRow(k === "dropShadow" ? t`Spread` : t`Choke`, f<number>(k, "spread", 0), { min: 0, max: 100, suffix: "%" }), sizeRow(k, t`Size`, "size")),
    section(t`Quality`, sliderRow(t`Noise`, pct(f<number>(k, "noise", 0)), { min: 0, max: 100, suffix: "%" }),
      k === "dropShadow" ? row(t`Knockout`, () => check(f<boolean>(k, "knockout", true), t`Layer knocks out drop shadow`)) : null),
  ];
  const glowPage = (k: "outerGlow" | "innerGlow"): unknown[] => [
    section(t`Structure`, blendRow(k), opacityRow(k), sliderRow(t`Noise`, pct(f<number>(k, "noise", 0)), { min: 0, max: 100, suffix: "%" }),
      colorRow(t`Color`, lens(() => f<RGBA | null>(k, "color")() ?? [1, 1, 0.75, 1], (v) => f<RGBA | null>(k, "color").set(v)))),
    section(t`Elements`, pickRow(t`Technique`, f<"softer" | "precise">(k, "technique"), opts([["softer", t`Softer`], ["precise", t`Precise`]])),
      k === "innerGlow" ? row(t`Source`, () => seg(f<"edge" | "center">(k, "source", "edge"), opts([["center", t`Center`], ["edge", t`Edge`]]), t`Source`)) : null,
      sliderRow(k === "outerGlow" ? t`Spread` : t`Choke`, f<number>(k, "spread", 0), { min: 0, max: 100, suffix: "%" }), sizeRow(k, t`Size`, "size")),
    section(t`Quality`, sliderRow(t`Range`, f<number>(k, "range", 50), { min: 1, max: 100, suffix: "%" }), sliderRow(t`Jitter`, f<number>(k, "jitter", 0), { min: 0, max: 100, suffix: "%" })),
  ];
  const pages: Record<Page, () => unknown> = {
    blending: () => [
      section(t`General Blending`, pickRow(t`Blend mode`, blend, blendOptions), sliderRow(t`Opacity`, pct(opacity), { min: 0, max: 100, suffix: "%" })),
      section(t`Advanced Blending`, sliderRow(t`Fill opacity`, pct(fill), { min: 0, max: 100, suffix: "%" }),
        numRow(t`Global light angle`, lens(() => globalLight().angle, (v) => globalLight.set({ ...untrack(globalLight), angle: v })), { min: -180, max: 360, suffix: "°" }),
        numRow(t`Global light altitude`, lens(() => globalLight().altitude, (v) => globalLight.set({ ...untrack(globalLight), altitude: v })), { min: 0, max: 90, suffix: "°" })),
    ],
    dropShadow: () => shadowPage("dropShadow"),
    innerShadow: () => shadowPage("innerShadow"),
    outerGlow: () => glowPage("outerGlow"),
    innerGlow: () => glowPage("innerGlow"),
    bevel: () => [
      section(t`Structure`,
        pickRow(t`Style`, f<string>("bevel", "style"), opts([["outer", t`Outer Bevel`], ["inner", t`Inner Bevel`], ["emboss", t`Emboss`], ["pillow", t`Pillow Emboss`], ["stroke", t`Stroke Emboss`]])),
        pickRow(t`Technique`, f<string>("bevel", "technique"), opts([["smooth", t`Smooth`], ["chisel-hard", t`Chisel Hard`], ["chisel-soft", t`Chisel Soft`]])),
        sliderRow(t`Depth`, pct(f<number>("bevel", "depth")), { min: 1, max: 1000, suffix: "%" }),
        row(t`Direction`, () => seg(f<"up" | "down">("bevel", "direction"), opts([["up", t`Up`], ["down", t`Down`]]), t`Direction`)),
        sizeRow("bevel", t`Size`, "size"), sizeRow("bevel", t`Soften`, "soften", 16)),
      section(t`Shading`, ...lightRows("bevel"),
        numRow(t`Altitude`, f<number>("bevel", "altitude"), { min: 0, max: 90, suffix: "°" }),
        pickRow(t`Highlight mode`, f<BlendMode>("bevel", "highlight.blend"), blendOptions), colorRow(t`Highlight color`, f<RGBA>("bevel", "highlight.color")),
        sliderRow(t`Highlight opacity`, pct(f<number>("bevel", "highlight.opacity")), { min: 0, max: 100, suffix: "%" }),
        pickRow(t`Shadow mode`, f<BlendMode>("bevel", "shadow.blend"), blendOptions), colorRow(t`Shadow color`, f<RGBA>("bevel", "shadow.color")),
        sliderRow(t`Shadow opacity`, pct(f<number>("bevel", "shadow.opacity")), { min: 0, max: 100, suffix: "%" })),
    ],
    satin: () => [section(t`Structure`, blendRow("satin"), colorRow(t`Color`, f<RGBA>("satin", "color")), opacityRow("satin"),
      numRow(t`Angle`, f<number>("satin", "angle"), { min: -180, max: 360, suffix: "°" }), sizeRow("satin", t`Distance`, "distance"), sizeRow("satin", t`Size`, "size"),
      row(t`Invert`, () => check(f<boolean>("satin", "invert"), t`Invert`)))],
    colorOverlay: () => [section(t`Color`, blendRow("colorOverlay"), colorRow(t`Color`, f<RGBA>("colorOverlay", "value")), opacityRow("colorOverlay"))],
    gradientOverlay: () => {
      const g = f<Gradient>("gradientOverlay", "value");
      return [section(t`Gradient`, blendRow("gradientOverlay"), opacityRow("gradientOverlay"),
        row(t`Gradient`, () => h(GradientEditor, {
          class: "m-pe-ls-grad", types: ["linear", "radial"], presets: false, output: false, angles: false, hint: false,
          get value() { return toCss(g()); }, setValue: (css: string) => { const n = fromCss(css, untrack(g)); if (n) g.set(n); },
        })),
        pickRow(t`Style`, lens(() => g().type, (v) => g.set({ ...untrack(g), type: v })), opts<Gradient["type"]>([["linear", t`Linear`], ["radial", t`Radial`], ["angle", t`Angle`], ["reflected", t`Reflected`], ["diamond", t`Diamond`]])),
        numRow(t`Angle`, lens(() => angleOf(g()), (v) => g.set(withAngle(untrack(g), v))), { min: -180, max: 360, suffix: "°" }),
        row(t`Reverse`, () => check(lens(() => !!g().stops[0] && g().stops[0]!.at > 0.5, (v) => { const c = untrack(g); if (v !== (c.stops[0]!.at > 0.5)) g.set({ ...c, stops: c.stops.map((s) => ({ ...s, at: 1 - s.at })).reverse() }); }), t`Reverse`)))];
    },
    patternOverlay: () => {
      const v = f<{ pattern: Pattern; scale: number }>("patternOverlay", "value");
      const all = patterns(ed);
      return [section(t`Pattern`, blendRow("patternOverlay"), opacityRow("patternOverlay"),
        pickRow(t`Pattern`, lens(() => v().pattern.id, (pid) => { const pt = all.find((x) => x.id === pid); if (pt) v.set({ ...untrack(v), pattern: pt }); }), all.map((x) => ({ value: x.id, label: t(x.name ?? x.id) }))),
        sliderRow(t`Scale`, lens(() => Math.round(v().scale * 100), (s) => v.set({ ...untrack(v), scale: s / 100 })), { min: 1, max: 1000, suffix: "%" }))];
    },
    stroke: () => {
      const fl = f<{ type: string; color?: RGBA }>("stroke", "fill");
      return [section(t`Structure`, sizeRow("stroke", t`Size`, "size", 250),
        pickRow(t`Position`, f<string>("stroke", "position"), opts([["outside", t`Outside`], ["inside", t`Inside`], ["center", t`Center`]])),
        blendRow("stroke"), opacityRow("stroke")),
      section(t`Fill Type`,
        pickRow(t`Fill type`, lens(() => fl().type, (ty) => fl.set(ty === "gradient" ? { type: "gradient", gradient: twoStop(untrack(ed.fg), untrack(ed.bg), 90) } as never : ty === "pattern" ? { type: "pattern", pattern: patterns(ed)[0]!, scale: 1 } as never : { type: "color", color: untrack(ed.fg) })),
          opts([["color", t`Color`], ["gradient", t`Gradient`], ["pattern", t`Pattern`]])),
        () => (fl().type === "color" ? colorRow(t`Color`, lens(() => fl().color ?? [0, 0, 0, 1], (c) => fl.set({ type: "color", color: c }))) : null))];
    },
  };

  return dialog(ed, {
    title: t`Layer Style`, size: "lg", class: "m-pe-layerstyle",
    onOk: () => { live.onOk(); ed.announce(t`Layer style applied`); return true; },
    live,
    extra: () => previewToggle(on),
    body: () => h("div", { class: "m-pe-ls" },
      h(TabList, {
        class: "m-pe-ls-nav", orientation: "vertical", label: t`Effects`,
        tabs: (["blending", ...FX_KEYS] as Page[]).map((k) => ({ id: k, label: fxLabel(k) })),
        value: () => page(), onSelect: (k: string) => { page.set(k as Page); if (k !== "blending" && !getFx(untrack(st), k as FxKey)?.enabled) enabled(k as FxKey).set(true); },
        wrap: (button: Element, tab: { id: string }) => h("div", { class: "m-pe-ls-navrow" },
          tab.id === "blending" ? h("span", { class: "m-pe-ls-navpad", "aria-hidden": "true" }) : h(Checkbox, {
            "aria-label": t`${fxLabel(tab.id as FxKey)} enabled`, "data-fx": tab.id,
            get value() { return enabled(tab.id as FxKey)(); }, setValue: (v: boolean | null) => enabled(tab.id as FxKey).set(!!v),
          }), button),
      }),
      h("div", { class: "m-pe-ls-page", role: "tabpanel", "aria-label": () => fxLabel(page()), "data-page": () => page() }, () => { const k = page(); return untrack(pages[k]); })),
  });
}
