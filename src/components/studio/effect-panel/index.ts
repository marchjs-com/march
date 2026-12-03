// EffectPanel (march/studio): the controls of one audio effect or video filter, built from its definition: a slider per
// number (value and unit beside it), a ChoicePicker per choice, a Toggle per switch, a ColorInput per colour, two
// sliders per point. Double click (or the reset button) puts a control back to its default with a glide; the rows rise
// in when the panel opens. Every text, part and motion is yours to replace or turn off.
//   <EffectPanel kind="audio" bind:value={$step} />          $step = compressor({ threshold: -20 })
//
// Semantic pseudocode (map vocabulary):
//   READ prop value, kind, only, custom, layout, reset, labels, motion, class
//   WRITE value
//   LOCK IF readonly|disabled
//   DERIVE def (fxDef(kind, type)), rows (params with a control)
//   COMPOSE Slider, ChoicePicker, Toggle, ColorInput, TextInput, Button
//   ON dblclick (row) → reset to default
//   ANIMATE rows rise in (play, stagger), reset glide (animateValue)
//   RESPECT reduced-motion / motion off (still)
//   FORMAT number (unit)
//   TRANSLATE text
import "./effect-panel.css";
import { computed, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { For } from "../../../dom/for.ts";
import { t, messages } from "../../../core/i18n.ts";
import { cx, val, type ClassProp, type MaybeFn } from "../../../core/util.ts";
import { model, live, type ControlProps } from "../../../forms/util.ts";
import { locked } from "../../../ui/behave.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { Slider } from "../../forms/slider/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { ColorInput } from "../../forms/color-input/index.ts";
import { Button } from "../../actions/button/index.ts";
import { TextInput } from "../../forms/text-input/index.ts";
import { fxDef, controlOf, formatParam, humanize, withParam, isDefault, type FxKind, type FxStep, type FxParam, type FxDef } from "./defs.ts";
import tr from "./tr.ts";

messages("tr", tr);
export * from "./defs.ts";

/** What a custom control gets. @tr Özel bir denetimin aldığı. */
export interface ParamControl { key: string; spec: FxParam | undefined; value: () => unknown; set: (v: unknown) => void; label: string; def: FxDef }

export interface EffectPanelProps extends ControlProps<FxStep> {
  /** Which engine the step belongs to: "audio" (march/afx) or "video" (march/vfx). Default "audio". @tr Adımın ait olduğu motor: "audio" (march/afx) ya da "video" (march/vfx). Varsayılan "audio". */
  kind?: FxKind | undefined;
  /** Show only these params, in this order (default: every param with a control). @tr Yalnız bu parametreleri bu sırayla gösterir (varsayılan: denetimi olan her parametre). */
  only?: readonly string[] | undefined;
  /** Your own control for a param (`{ bands: (c) => <MyEq … /> }`), or `false` to hide it. @tr Bir parametre için kendi denetiminiz ya da gizlemek için `false`. */
  custom?: Readonly<Record<string, ((c: ParamControl) => unknown) | false>> | undefined;
  /** "grid" (default: two columns where there is room) or "list" (one per row). @tr "grid" (varsayılan: yer varsa iki sütun) ya da "list" (satır başına bir). */
  layout?: MaybeFn<"grid" | "list" | undefined>;
  /** The "Reset all" button (default true); double click on a control resets it either way. @tr "Hepsini sıfırla" düğmesi (varsayılan true); bir denetime çift tıklamak her durumda onu sıfırlar. */
  reset?: boolean | undefined;
  /** The effect's description above the controls (default true). @tr Denetimlerin üstündeki efekt açıklaması (varsayılan true). */
  description?: boolean | undefined;
  /** Motion: rows rising in and values gliding back on reset; `false` turns it off (reduced motion does too). @tr Hareket: satırların yükselerek gelmesi ve sıfırlamada değerlerin kayması; `false` kapatır (azaltılmış hareket de). */
  motion?: MaybeFn<boolean | undefined>;
  /** Own texts: `reset`, `empty`, `param(key, spec)` (a param's name), `value(v, spec)` (its value text). @tr Kendi metinleriniz: `reset`, `empty`, `param(key, spec)` (bir parametrenin adı), `value(v, spec)` (değer metni). */
  labels?: {
    reset?: string | undefined; empty?: string | undefined;
    param?: ((key: string, spec: FxParam | undefined) => string | undefined) | undefined;
    value?: ((v: number, spec: FxParam | undefined) => string | undefined) | undefined;
  } | undefined;
  /** Extra classes on the root element. @tr Kök öğeye eklenen ek sınıflar. */
  class?: ClassProp;
}

/** Controls of one effect: `<EffectPanel kind="video" bind:value={$filter} />`. */
export function EffectPanel(props: EffectPanelProps): unknown {
  const [get, set] = model<FxStep>(props, { type: "", params: {} });
  const kind = (): FxKind => props.kind ?? "audio";
  const def = computed(() => fxDef(kind(), get().type));
  const L = (): NonNullable<EffectPanelProps["labels"]> => props.labels ?? {};
  const nameOf = (key: string, spec: FxParam | undefined): string => L().param?.(key, spec) ?? (spec?.label ? t(spec.label) : t(humanize(key)));
  const rows = computed(() => {
    const d = def();
    if (!d) return [] as string[];
    const keys = props.only ?? Object.keys(d.params).concat(Object.keys(d.defaults).filter((k) => !(k in d.params)));
    return keys.filter((k) => {
      const c = props.custom?.[k];
      if (c === false) return false;
      return !!c || controlOf(d.params[k], d.defaults[k]) !== "none";
    });
  }, { equals: (a, b) => !!a && a.join() === b.join() });
  const ro = (): boolean => locked(props);
  const paramOf = (key: string): unknown => get().params[key] ?? def()?.defaults[key];
  const write = (key: string, v: unknown): void => { if (!ro()) set(withParam(untrack(get), key, v)); };

  // a control back to its default: numbers glide there on the engine, the rest jump
  const resetOne = (key: string): void => {
    const d = untrack(def);
    if (!d || ro()) return;
    const to = d.defaults[key], from = untrack(() => paramOf(key));
    if (typeof to === "number" && typeof from === "number" && from !== to && !still(props.motion)) {
      void import("../../../motion/engine/value.ts").then(({ animateValue }) => {
        animateValue(from, to, { duration: 260, easing: "out", onUpdate: (v: number) => write(key, v) });
      });
    } else write(key, to);
  };
  const resetAll = (): void => { for (const k of untrack(rows)) resetOne(k); };

  const control = (key: string): unknown => {
    const d = def()!;
    const spec = d.params[key];
    const label = nameOf(key, spec);
    const value = (): unknown => paramOf(key);
    const own = props.custom?.[key];
    if (own) return own({ key, spec, value, set: (v) => write(key, v), label, def: d });
    const kindOf = controlOf(spec, d.defaults[key]);
    const fmt = (v: number): string => L().value?.(v, spec) ?? formatParam(v, spec);
    const off = live(ro);
    if (kindOf === "number") {
      return h(Slider, {
        min: spec!.min, max: spec!.max, step: spec!.step ?? ((spec!.max ?? 1) - (spec!.min ?? 0) > 10 ? 1 : 0.01),
        value: live(() => Number(value())), onChange: (v: number) => write(key, v), format: fmt, valueText: fmt,
        track: spec!.centered ? "m-fxp-centered" : true, disabled: off, "aria-label": label,
      });
    }
    if (kindOf === "choice") {
      const opts = (spec!.options ?? []).map((o, i) => ({ value: o, label: spec!.labels?.[i] ? t(spec!.labels[i]!) : t(humanize(o)) }));
      return h(ChoicePicker<string>, { options: opts, value: live(() => String(value())), onChange: (v: string | null) => write(key, v), disabled: off, "aria-label": label });
    }
    if (kindOf === "bool") return h(Toggle, { value: live(() => !!value()), onChange: (v: boolean | null) => write(key, !!v), disabled: off, "aria-label": label });
    if (kindOf === "color") return h(ColorInput, { value: live(() => String(value() ?? "#ffffff")), onChange: (v: string) => write(key, v), disabled: off, "aria-label": label });
    if (kindOf === "point") {
      const pt = (): [number, number] => { const p = value(); return Array.isArray(p) ? [Number(p[0]) || 0, Number(p[1]) || 0] : [0.5, 0.5]; };
      const axis = (i: 0 | 1, name: string): unknown => h(Slider, {
        min: 0, max: 1, step: 0.01, value: live(() => pt()[i]), format: (v: number) => `${name} ${Math.round(v * 100)}%`,
        onChange: (v: number) => { const p = pt(); p[i] = v; write(key, p); }, disabled: off, "aria-label": `${label} ${name}`,
      });
      return h("span", { class: "m-fxp-point" }, axis(0, "X"), axis(1, "Y"));
    }
    if (kindOf === "text") return h(TextInput, { class: "m-fxp-text", value: live(() => String(value() ?? "")), onChange: (v: string) => write(key, v), disabled: off, "aria-label": label });
    return null;
  };

  const row = (key: string): Element => {
    const d = def()!;
    const spec = d.params[key];
    const el = h("div", {
      class: () => cx("m-fxp-row", isDefault(d, key, paramOf(key)) && "is-default"), "data-param": key,
      title: t`Double click to reset`, onDblClick: (e: MouseEvent) => { if ((e.target as Element).closest("input[type=text],.m-fxp-text")) return; resetOne(key); },
    }, h("span", { class: "m-fxp-label" }, nameOf(key, spec)), h("span", { class: "m-fxp-control" }, control(key))) as HTMLElement;
    return el;
  };

  let body: HTMLElement | undefined;
  const rise = (): void => {
    if (!body || still(props.motion)) return;
    Array.from(body.children).forEach((c, i) => play(c, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240, delay: Math.min(i, 10) * 28, easing: "out" }));
  };
  const root = h("section", {
    class: () => cx("m-fx-panel", `m-fxp-${val(props.layout) ?? "grid"}`, ro() && "is-locked", props.class),
    "aria-label": () => (def() ? t(def()!.label) : t`Effect`), "data-kind": kind,
  },
  () => (props.description !== false && def()?.desc ? h("p", { class: "m-fxp-desc" }, t(def()!.desc!)) : null),
  () => {
    const keys = rows();
    if (!def()) return h("p", { class: "m-fxp-empty" }, L().empty ?? t`Loading the effect…`);
    if (!keys.length) return h("p", { class: "m-fxp-empty" }, L().empty ?? t`This effect has nothing to adjust.`);
    body = h("div", { class: "m-fxp-body" }, h(For, { each: keys, children: (k: () => string) => row(k()) })) as HTMLElement;
    queueMicrotask(rise);
    return body;
  },
  () => (props.reset !== false && rows().length ? h("div", { class: "m-fxp-foot" },
    h(Button, { size: "sm", variant: "ghost", onClick: resetAll, disabled: () => ro() || rows().every((k) => isDefault(def()!, k, paramOf(k))) }, L().reset ?? t`Reset all`)) : null));
  return root;
}

export type { FxDef, FxParam, FxStep, FxKind };
