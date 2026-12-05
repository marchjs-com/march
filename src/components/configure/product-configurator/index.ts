// ProductConfigurator (march/configure): build a product step by step. The steps (size, colour, trim, extras…) run in a
// Stepper (liquid highlight, panels that morph, Back / Next); a step is a choice of cards (ChoicePicker with price
// hints), colour swatches (Swatch) or extras to switch on (Toggle). Beside the steps the preview turns: a stage you
// can drag around (or let it spin), tinted with the chosen colour and stacking the chosen options' pictures, or your
// own 3D view through `preview`. Under it the summary: every choice with its price and a total that glides. The last
// step's button calls onDone with the whole configuration (a hook: add to a cart, ask for a quote).
//
// READ prop product, value (bind), step (bind), preview, spin, onDone, labels, motion
// STATE value, step (local when not bound), the turn angle
// DERIVE the chosen options, the colour, the price lines and the total
// COMPOSE Stepper, ChoicePicker, Swatch, Toggle, Picture, Button
// DRAG the stage turns (track behavior: rotateY, compositor only); ON key Arrows on the stage
// TIMER frame (onFrame: the spin, only while visible and not dragged)
// ANIMATE the total glides (tween), the stage turns, a new choice pops on the stage (play)
// FORMAT money
// EMIT onDone, onPrice
// TRANSLATE every text
import "./product-configurator.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { tween } from "../../../motion/values.ts";
import { onFrame } from "../../../motion/engine/clock.ts";
import { track } from "../../../behaviors/drag/track.ts";
import { Stepper } from "../../navigation/stepper/index.ts";
import { ChoicePicker } from "../../forms/choice-picker/index.ts";
import { Swatch } from "../../forms/swatch/index.ts";
import { Toggle } from "../../forms/toggle/index.ts";
import { Picture } from "../../media/picture/index.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One option of a step. @tr Bir adımın bir seçeneği. */
export interface ConfigOption { id: string; label: string; price?: number | undefined; color?: string | undefined; image?: string | undefined; hint?: string | undefined }
/** One step: a choice of one, a colour, or extras (several on / off). @tr Bir adım: tek seçim, renk ya da ekler (birkaçı açık / kapalı). */
export interface ConfigStep { id: string; title: string; kind?: "choice" | "color" | "extras" | undefined; options: readonly ConfigOption[] }
/** The product. @tr Ürün. */
export interface ConfigProduct { name: string; basePrice?: number | undefined; currency?: string | undefined; image?: string | undefined; steps: readonly ConfigStep[] }
/** The chosen options: step id → option id (extras: a list). @tr Seçilen seçenekler: adım kimliği → seçenek kimliği (ekler: liste). */
export type ConfigValue = Record<string, string | string[]>;
/** A line of the summary. @tr Özetin bir satırı. */
export interface ConfigLine { step: string; label: string; price: number }

/** Own texts. @tr Kendi metinler. */
export interface ProductConfiguratorLabels {
  base?: string | undefined;
  total?: string | undefined;
  done?: string | undefined;
  summary?: string | undefined;
  included?: string | undefined;
  turn?: string | undefined;
}

export interface ProductConfiguratorProps {
  /** The product and its steps. @tr Ürün ve adımları. */
  product: MaybeFn<ConfigProduct>;
  /** The choices; `bind:value` (default each step's first option). @tr Seçimler; `bind:value` (varsayılan her adımın ilk seçeneği). */
  value?: MaybeFn<ConfigValue | undefined>;
  /** Writes the choices back (`bind:value`). @tr Seçimleri geri yazar (`bind:value`). */
  setValue?: ((v: ConfigValue) => void) | undefined;
  /** The current step; `bind:step`. @tr Geçerli adım; `bind:step`. */
  step?: MaybeFn<number | undefined>;
  /** Writes the step back (`bind:step`). @tr Adımı geri yazar (`bind:step`). */
  setStep?: ((v: number) => void) | undefined;
  /** Your own preview (a 3D view): `(value, color) => node`. @tr Kendi önizlemen (bir 3D görünüm): `(value, color) => node`. */
  preview?: ((value: ConfigValue, color: string | null) => unknown) | undefined;
  /** The stage spins slowly until it is dragged (default true). @tr Sahne sürüklenene dek yavaşça döner (varsayılan true). */
  spin?: MaybeFn<boolean | undefined>;
  /** The last step's button: the whole configuration. @tr Son adımın düğmesi: bütün yapılandırma. */
  onDone?: Handler<[value: ConfigValue, lines: ConfigLine[], total: number]> | undefined;
  /** Called on every change. @tr Her değişiklikte çağrılır. */
  onPrice?: Handler<[value: ConfigValue, total: number]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: ProductConfiguratorLabels | undefined;
  /** false / "none": no spin, no morph, the total jumps (reduced motion does the same). @tr false / "none": dönme yok, dönüşüm yok, toplam atlar (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** The first option of every step (extras: none). @tr Her adımın ilk seçeneği (ekler: hiçbiri). */
export function defaultConfig(p: ConfigProduct): ConfigValue {
  const v: ConfigValue = {};
  for (const s of p.steps) v[s.id] = s.kind === "extras" ? [] : s.options[0]?.id ?? "";
  return v;
}
/** The price lines and the total of a configuration. @tr Bir yapılandırmanın fiyat satırları ve toplamı. */
export function priceConfig(p: ConfigProduct, v: ConfigValue): { lines: ConfigLine[]; total: number } {
  const lines: ConfigLine[] = [];
  for (const s of p.steps) {
    const chosen = v[s.id], ids = Array.isArray(chosen) ? chosen : chosen ? [chosen] : [];
    for (const id of ids) { const o = s.options.find((x) => x.id === id); if (o) lines.push({ step: s.title, label: o.label, price: o.price ?? 0 }); }
  }
  return { lines, total: (p.basePrice ?? 0) + lines.reduce((a, l) => a + l.price, 0) };
}

/** `<ProductConfigurator product={bike} bind:value={$config} onDone={(v, lines, total) => addToCart(v, total)} />` */
export function ProductConfigurator(props: ProductConfiguratorProps): Element {
  const L = (): ProductConfiguratorLabels => props.labels ?? {};
  const product = (): ConfigProduct => val(props.product);
  const [value, setValue] = model<ConfigValue>(props, untrack(() => defaultConfig(product())), "value");
  const [step, setStep] = model<number>(props, 0, "step");
  const cur = (): string => product().currency ?? "USD";
  const money = (n: number): string => new Intl.NumberFormat(locale(), { style: "currency", currency: cur(), maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  const priced = computed(() => priceConfig(product(), value()));
  const glide = tween(() => priced().total, { duration: 420 });
  const total = (): number => (still(props.motion) ? priced().total : glide());
  effect(() => { const v = value(), tt = priced().total; untrack(() => props.onPrice?.(v, tt)); });
  const colorOf = computed((): string | null => {
    for (const s of product().steps) if (s.kind === "color") { const o = s.options.find((x) => x.id === value()[s.id]); if (o?.color) return o.color; }
    return null;
  });
  const choose = (s: ConfigStep, id: string, on?: boolean): void => {
    const v = { ...untrack(value) };
    if (s.kind === "extras") { const list = new Set(Array.isArray(v[s.id]) ? (v[s.id] as string[]) : []); if (on) list.add(id); else list.delete(id); v[s.id] = [...list]; }
    else v[s.id] = id;
    setValue(v);
    if (!still(props.motion)) queueMicrotask(() => play(turner, { transform: [`rotateY(${angle}deg) scale(.96)`, `rotateY(${angle}deg) scale(1)`] }, { duration: 320, easing: "spring" }));
  };
  const priceHint = (o: ConfigOption): string => (o.price ? `+${money(o.price)}` : L().included ?? t`Included`);
  const cssColor = (c: string): string => (/^(brand-|cat-|primary|info|success|warn|danger|neutral)/.test(c) ? `var(--m-${c})` : c);

  const panel = (s: ConfigStep): unknown => {
    if (s.kind === "color") return h("div", { class: "m-config-colors", role: "radiogroup", "aria-label": s.title },
      ...s.options.map((o) => h("div", { class: "m-config-color" },
        h(Swatch, { color: o.color ?? "neutral", size: "lg", shape: "circle", role: "radio", label: o.label, selected: () => value()[s.id] === o.id, mark: true, onClick: () => choose(s, o.id) }),
        h("span", { class: "m-config-color-name" }, o.label), h("span", { class: "m-config-price" }, priceHint(o)))));
    if (s.kind === "extras") return h("div", { class: "m-config-extras" },
      ...s.options.map((o) => h("div", { class: "m-config-extra" },
        h(Toggle, { value: live(() => (value()[s.id] as string[] | undefined)?.includes(o.id) ?? false), setValue: (on: boolean | null) => choose(s, o.id, !!on), label: o.label }),
        h("span", { class: "m-config-price" }, priceHint(o)))));
    return h(ChoicePicker, { class: "m-config-choice", kind: "cards" as const, "aria-label": s.title, value: live(() => value()[s.id] as string), onChange: (id: string | null) => { if (id) choose(s, id); },
      get options() { return s.options.map((o) => ({ value: o.id, label: o.label, hint: [o.hint, priceHint(o)].filter(Boolean).join(" · ") })); } });
  };

  // ---- the turning stage
  let angle = -18, dragging = false;
  const layers = (): unknown => {
    const v = value(), imgs = [product().image, ...product().steps.flatMap((s) => { const c = v[s.id]; const ids = Array.isArray(c) ? c : [c]; return ids.map((id) => s.options.find((o) => o.id === id)?.image); })].filter((x): x is string => !!x);
    return imgs.map((src, i) => h(Picture, { class: "m-config-layer", src, alt: i === 0 ? product().name : "", fit: "contain" }));
  };
  const turner = h("div", { class: "m-config-turner" },
    h("div", { class: "m-config-face", style: () => (colorOf() ? { "--m-config-c": cssColor(colorOf()!) } : {}) },
      () => (props.preview ? props.preview(value(), colorOf()) : [h("span", { class: "m-config-body", "aria-hidden": "true" }), ...[layers()].flat()]))) as HTMLElement;
  const apply = (): void => setStyle(turner, { transform: `rotateY(${angle}deg)` });
  apply();
  const stage = h("div", { class: "m-config-stage", role: "slider", tabindex: 0, "aria-label": () => L().turn ?? t`Turn the preview`, "aria-valuemin": -180, "aria-valuemax": 180, "aria-valuenow": () => Math.round(angle),
    onKeyDown: (e: KeyboardEvent) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); angle += e.key === "ArrowLeft" ? -15 : 15; apply(); } } }, turner) as HTMLElement;
  let start = 0;
  track(stage, { onStart: () => { dragging = true; start = angle; }, onMove: (p) => { angle = start + p.dx * 0.6; apply(); }, onEnd: () => { dragging = false; } });
  // the spin runs on the motion clock only while it is wanted (no frame loop otherwise)
  effect(() => {
    if (still(props.motion) || val(props.spin) === false) return;
    onCleanup(onFrame((_t, dt) => { if (dragging || !stage.isConnected) return; angle += dt * 0.012; if (angle > 180) angle -= 360; apply(); }));
  });

  const steps = (): ConfigStep[] => [...product().steps];
  return h("div", { class: () => cx("m-config", val(props.class)) },
    h("div", { class: "m-config-view" },
      h("h2", { class: "m-config-name" }, () => product().name),
      stage,
      h("section", { class: "m-config-summary", "aria-label": () => L().summary ?? t`Your configuration` },
        h("ul", { class: "m-config-lines" },
          () => (product().basePrice ? h("li", {}, h("span", {}, () => L().base ?? t`Base price`), h("span", {}, () => money(product().basePrice!))) : null),
          () => priced().lines.map((l) => h("li", {}, h("span", {}, `${l.step}: ${l.label}`), h("span", {}, l.price ? money(l.price) : "—")))),
        h("p", { class: "m-config-total", role: "status" }, h("span", {}, () => L().total ?? t`Total`), h("strong", {}, () => money(total()))))),
    h(Stepper, { class: "m-config-steps", get steps() { return steps().map((s) => ({ title: s.title })); }, current: step, onSelect: (i: number) => setStep(i),
      panels: (i: number) => { const s = steps()[i]; return s ? panel(s) : null; }, get morph() { return !still(props.motion); }, finishLabel: L().done ?? t`Add to cart`,
      onFinish: () => props.onDone?.(untrack(value), untrack(priced).lines, untrack(priced).total) })) as Element;
}
