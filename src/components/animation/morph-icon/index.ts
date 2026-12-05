// MorphIcon (march/animation): an icon that turns into another one instead of swapping: menu ↔ close, play ↔ pause,
// plus ↔ check, arrows, chevrons. Every shape in MORPH_ICONS (march/motion) is three four-point bars, so any two tween
// point by point on the motion engine (morphIcon). Put it in an IconButton, a Button or anywhere text goes; give it a
// label when it stands alone.
//
// READ prop name, icons, size, label, motion
// DERIVE d (the shape of `name`: your icons, then MORPH_ICONS, else a path `d` as given)
// REACT name → morphIcon(path, d) on the motion engine (set at once when still(motion))
// ROLE img with the label (else aria-hidden)
import "./morph-icon.css";
import { effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { MORPH_ICONS, morphIcon, type MorphIconName } from "../../../motion/morph.ts";
import { still } from "../../../motion/engine/parts.ts";

export { MORPH_ICONS, type MorphIconName };

/** How the shapes change: false / "none" (at once), or the duration and easing of the morph. @tr Şekillerin değişimi: false / "none" (hemen) ya da biçim değiştirmenin süresi ve yumuşatması. */
export type MorphIconMotion = boolean | "none" | { duration?: number | undefined; easing?: string | undefined };

export interface MorphIconProps {
  /** The shape: a MORPH_ICONS name ("menu", "close", "play", "pause", "plus", "check", "minus", "arrowLeft", "arrowRight", "chevronDown", "chevronUp", "stop"), a name of your `icons`, or a path `d` with the same commands. @tr Şekil: bir MORPH_ICONS adı ("menu", "close", "play", "pause", "plus", "check", "minus", "arrowLeft", "arrowRight", "chevronDown", "chevronUp", "stop"), kendi `icons` adlarından biri ya da aynı komutlarla bir yol `d`'si. */
  name: MaybeFn<MorphIconName | (string & {})>;
  /** Your own shapes by name (24 × 24, the same commands as MORPH_ICONS: three M L L L Z bars). @tr Kendi şekillerin adlarıyla (24 × 24, MORPH_ICONS ile aynı komutlar: üç M L L L Z çubuğu). */
  icons?: Readonly<Record<string, string>> | undefined;
  /** Size: px or a CSS length (default 1.25em: follows the text). @tr Boyut: px ya da bir CSS uzunluğu (varsayılan 1.25em: metni izler). */
  size?: MaybeFn<number | string | undefined>;
  /** Accessible name when it stands alone (inside a named button leave it out). @tr Tek başına dururken erişilebilir ad (adı olan bir düğmenin içinde vermeyin). */
  label?: MaybeFn<string | undefined>;
  /** The morph: true (default: 380 ms spring), false / "none", or { duration, easing }. @tr Biçim değiştirme: true (varsayılan: 380 ms yay), false / "none" ya da { duration, easing }. */
  motion?: MaybeFn<MorphIconMotion | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

/** The path of a shape name (yours first, then MORPH_ICONS); anything else is taken as a `d`. @tr Bir şekil adının yolu (önce seninkiler, sonra MORPH_ICONS); başka her şey `d` sayılır. */
export const morphShape = (name: string, icons?: Readonly<Record<string, string>>): string => icons?.[name] ?? (MORPH_ICONS as Record<string, string>)[name] ?? name;

/** `<IconButton label="Menu" icon={<MorphIcon name={$open ? "close" : "menu"} />} />` */
export function MorphIcon(props: MorphIconProps): Element {
  const d = (): string => morphShape(String(val(props.name)), props.icons);
  const path = h("path", { d: untrack(d) }) as Element;
  let first = true;
  effect(() => {
    const to = d();
    if (first) { first = false; return; }
    untrack(() => {
      const m = val(props.motion);
      if (still(m) || m === false) { path.setAttribute("d", to); return; }
      morphIcon(path, to, typeof m === "object" ? { ...(m.duration != null ? { duration: m.duration } : {}), ...(m.easing ? { easing: m.easing } : {}) } : {});
    });
  });
  const size = (): string | null => { const s = val(props.size); return s == null ? null : typeof s === "number" ? `${s}px` : s; };
  return h("svg", {
    class: () => cx("m-svg", "m-morph-icon", val(props.class)), viewBox: "0 0 24 24", fill: "currentColor",
    style: () => (size() ? { inlineSize: size(), blockSize: size() } : {}),
    role: () => (val(props.label) ? "img" : null), "aria-label": () => val(props.label) ?? null, "aria-hidden": () => (val(props.label) ? null : "true"),
  }, path) as Element;
}
