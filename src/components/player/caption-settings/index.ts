// CaptionSettings (march/player): the viewer's caption look (font, size, text color, box color and opacity, edge,
// position) with a live preview over a picture. It edits the saved settings of march/captions/style that CaptionOverlay
// and VideoPlayer read (one storage key), so a change shows on every overlay of the page at once. Built from
// ChoicePicker, Segmented, Slider, Swatch, Field and Button.
import "./caption-settings.css";
import { computed, untrack, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, rest, type MaybeFn, type ClassProp, type Handler } from "../../../ui/util.ts";
import { Field } from "../../../forms/field.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Slider } from "../../forms/slider/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { Button } from "../../actions/button/index.ts";
import { captionPrefs, cleanPrefs, captionVars, edgeShadow, CAPTION_DEFAULTS, CAPTION_FONTS, type CaptionPrefs, type CaptionEdge } from "../../../captions/style.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** A control of the panel. @tr Paneldeki bir denetim. */
export type CaptionSettingsControl = "font" | "size" | "color" | "background" | "opacity" | "edge" | "position";

export interface CaptionSettingsProps {
  /** Storage key shared with the overlays (default "m-captions"); false: a local, unsaved value. @tr Altyazılarla paylaşılan kayıt anahtarı (varsayılan "m-captions"); false: kaydedilmeyen yerel değer. */
  storageKey?: string | false | undefined;
  /** Your own settings signal instead of the saved one. @tr Kayıtlı yerine kendi ayar sinyaliniz. */
  value?: Signal<CaptionPrefs> | undefined;
  /** Called with the whole settings after every change. @tr Her değişiklikten sonra bütün ayarlarla çağrılır. */
  onChange?: Handler<[prefs: CaptionPrefs]> | undefined;
  /** The controls shown, in order (default all). @tr Gösterilen denetimler, sırayla (varsayılan hepsi). */
  controls?: readonly CaptionSettingsControl[] | undefined;
  /** The live preview: true (default), false, or its sample text. @tr Canlı önizleme: true (varsayılan), false ya da örnek metni. */
  preview?: MaybeFn<boolean | string | undefined>;
  /** Text colors offered (default white, yellow, cyan, green, pink, black). @tr Sunulan metin renkleri. */
  colors?: readonly string[] | undefined;
  /** Box colors offered (default black, slate, white, navy). @tr Sunulan kutu renkleri. */
  backgrounds?: readonly string[] | undefined;
  /** Fonts offered: names of CAPTION_FONTS or `{ value, label }` (value: a font family). @tr Sunulan yazı tipleri. */
  fonts?: readonly (string | { value: string; label: string })[] | undefined;
  /** The reset button: true (default), false, or its text. @tr Sıfırlama düğmesi: true (varsayılan), false ya da metni. */
  reset?: unknown;
  /** Own texts: font, size, color, background, opacity, edge, position, top, bottom, reset, sample, and edge / font names. @tr Kendi metinleriniz. */
  labels?: Partial<Record<string, string>> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

const COLORS = ["#ffffff", "#fff35c", "#62e3ff", "#7dff9a", "#ff8ad8", "#111111"];
const BACKS = ["#000000", "#1e293b", "#ffffff", "#0b2e6b"];
const ALL: CaptionSettingsControl[] = ["font", "size", "color", "background", "opacity", "edge", "position"];
const EDGES: CaptionEdge[] = ["none", "outline", "shadow", "raised", "depressed"];
const OWN = ["storageKey", "value", "onChange", "controls", "preview", "colors", "backgrounds", "fonts", "reset", "labels", "class"];

export { captionPrefs, cleanPrefs, captionVars, edgeShadow, CAPTION_DEFAULTS, CAPTION_FONTS, type CaptionPrefs, type CaptionEdge } from "../../../captions/style.ts";

/** `<CaptionSettings />` (edits the saved look every CaptionOverlay reads), `<CaptionSettings controls={["size", "edge"]} preview="Merhaba" />`. */
export function CaptionSettings(props: CaptionSettingsProps): Element {
  const s = props.value ?? captionPrefs(props.storageKey ?? "m-captions");
  const get = computed(() => cleanPrefs(s()));
  const set = (patch: Partial<CaptionPrefs>): void => { const next = cleanPrefs({ ...cleanPrefs(untrack(s)), ...patch }); s.set(next); props.onChange?.(next); };
  const L = (k: string, def: () => string): (() => string) => () => props.labels?.[k] ?? def();
  const names: Record<string, () => string> = {
    sans: () => t`Sans`, serif: () => t`Serif`, mono: () => t`Mono`, rounded: () => t`Rounded`, casual: () => t`Casual`,
    none: () => t`None`, outline: () => t`Outline`, shadow: () => t`Shadow`, raised: () => t`Raised`, depressed: () => t`Depressed`,
  };
  const nameOf = (k: string): string => props.labels?.[k] ?? names[k]?.() ?? k;

  const fontOptions = (): { value: string; label: string; preview: () => unknown }[] => (props.fonts ?? Object.keys(CAPTION_FONTS)).map((f) => {
    const o = typeof f === "string" ? { value: f, label: nameOf(f) } : f;
    return { ...o, preview: () => h("span", { class: "m-capset-aa", style: { fontFamily: CAPTION_FONTS[o.value] ?? o.value } }, "Aa") };
  });
  const edgeOptions = (): { value: string; label: string; preview: () => unknown }[] => EDGES.map((e) => ({
    value: e, label: nameOf(e), preview: () => h("span", { class: "m-capset-aa is-edge", style: { textShadow: edgeShadow(e, "#ffffff") } }, "Aa"),
  }));
  const swatches = (list: readonly string[], key: "color" | "background", label: () => string): unknown =>
    h("div", { class: "m-capset-swatches", role: "group", "aria-label": label },
      ...list.map((c) => h(Swatch, { color: c, label: props.labels?.[c] ?? c, size: "sm", selected: () => get()[key].toLowerCase() === c.toLowerCase(), onClick: () => set({ [key]: c }) })));

  const control = (c: CaptionSettingsControl): unknown => {
    switch (c) {
      case "font": return h(Field, { label: L("font", () => t`Font`), group: true, compact: true },
        h(ChoicePicker, { kind: "grid" as const, options: fontOptions, get value() { return get().font; }, onChange: (v: unknown) => set({ font: String(v) }) }));
      case "size": return h(Field, { label: L("size", () => t`Size`), compact: true },
        h(Slider, { min: 50, max: 250, step: 10, get value() { return Math.round(get().size * 100); }, onChange: (v: number) => set({ size: v / 100 }), format: (v: number) => `${v}%`, valueText: (v: number) => `${v}%` }));
      case "color": return h(Field, { label: L("color", () => t`Text color`), group: true, compact: true }, swatches(props.colors ?? COLORS, "color", L("color", () => t`Text color`)));
      case "background": return h(Field, { label: L("background", () => t`Box color`), group: true, compact: true }, swatches(props.backgrounds ?? BACKS, "background", L("background", () => t`Box color`)));
      case "opacity": return h(Field, { label: L("opacity", () => t`Box opacity`), compact: true },
        h(Slider, { min: 0, max: 100, step: 5, get value() { return Math.round(get().opacity * 100); }, onChange: (v: number) => set({ opacity: v / 100 }), format: (v: number) => `${v}%`, valueText: (v: number) => `${v}%` }));
      case "edge": return h(Field, { label: L("edge", () => t`Edge`), group: true, compact: true },
        h(ChoicePicker, { kind: "grid" as const, options: edgeOptions, get value() { return get().edge as string; }, onChange: (v: unknown) => set({ edge: v as CaptionEdge }) }));
      case "position": return h(Field, { label: L("position", () => t`Position`), group: true, compact: true },
        h(Segmented, { size: "sm" as const, options: () => [{ value: "bottom", label: L("bottom", () => t`Bottom`)() }, { value: "top", label: L("top", () => t`Top`)() }], get value() { return get().position as string; }, onChange: (v: unknown) => set({ position: v === "top" ? "top" : "bottom" }) }));
      default: return null;
    }
  };

  const preview = (): unknown => {
    const pv = val(props.preview);
    if (pv === false) return null;
    const text = typeof pv === "string" ? pv : L("sample", () => t`This is how captions will look.`)();
    return h("div", { class: "m-capset-preview", "aria-hidden": "true" },
      h("div", { class: () => cx("m-capset-stage", `is-${get().position}`), style: () => captionVars(get()) },
        h("div", { class: "m-cap-cue" }, h("span", { class: "m-cap-box" }, h("span", { class: "m-cap-text" }, text)))));
  };
  const resetBtn = (): unknown => {
    const r = props.reset;
    if (r === false) return null;
    return h(Button, { variant: "ghost", size: "sm", class: "m-capset-reset", onClick: () => set({ ...CAPTION_DEFAULTS }) }, typeof r === "string" ? r : L("reset", () => t`Reset`));
  };

  return h("div", { ...rest(props, OWN), class: () => cx("m-capset", val(props.class)), role: "group", "aria-label": L("title", () => t`Caption style`) },
    preview,
    h("div", { class: "m-capset-controls" }, ...(props.controls ?? ALL).map(control)),
    resetBtn) as HTMLElement;
}
