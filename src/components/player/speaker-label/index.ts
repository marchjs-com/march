// SpeakerLabel (march/player): who is speaking, the same way everywhere (captions, transcripts, lyrics duets): a colored
// name chip, an SDH "[NAME]" label, or a colored name. The color comes from the name (a stable --m-cat-* slot, so a
// speaker keeps one color across views) unless a theme color is given.
import "./speaker-label.css";
import { h } from "../../../dom/h.ts";
import { val, cx, rest, type MaybeFn, type ClassProp } from "../../../ui/util.ts";
import type { ColorToken } from "../../../theme/colors.ts";

/** A stable color slot (1–8, the --m-cat-* tokens) for a speaker's name. @tr Bir konuşan adı için kararlı renk yuvası (1–8). */
export function speakerSlot(name: string): number {
  let n = 0;
  for (const ch of name) n = (n * 31 + ch.codePointAt(0)!) >>> 0;
  return (n % 8) + 1;
}

/** The theme color of a speaker: the one given, else the slot of the name (`cat-3`). @tr Bir konuşanın tema rengi. */
export const speakerColor = (name: string, color?: ColorToken | null): ColorToken => color ?? (`cat-${speakerSlot(name)}` as ColorToken);

export interface SpeakerLabelProps {
  /** The speaker's name. @tr Konuşanın adı. */
  name: MaybeFn<string>;
  /** "chip" (default: a colored pill), "label" (SDH "[NAME]"), or "text" (a colored name). @tr "chip" (renkli hap), "label" (SDH "[AD]") ya da "text" (renkli ad). */
  variant?: MaybeFn<"chip" | "label" | "text" | undefined>;
  /** A theme color instead of the one from the name. @tr Addan gelen yerine bir tema rengi. */
  color?: MaybeFn<ColorToken | null | undefined>;
  /** Language for the capital letters of "label" (Turkish "i" → "İ"). @tr "label" büyük harfleri için dil. */
  lang?: MaybeFn<string | null | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
  [attr: string]: unknown;
}

/** `<SpeakerLabel name="Mert" />`, `<SpeakerLabel name="Ece" variant="label" lang="tr" />`, `<SpeakerLabel name="Ayşe" variant="text" color="brand-pink" />` */
export function SpeakerLabel(props: SpeakerLabelProps): Element {
  const name = (): string => String(val(props.name) ?? "");
  const variant = (): "chip" | "label" | "text" => val(props.variant) ?? "chip";
  const color = (): ColorToken => speakerColor(name(), val(props.color));
  return h("span", {
    ...rest(props, ["name", "variant", "color", "lang", "class"]),
    class: () => cx("m-spk", `m-spk-${variant()}`, val(props.class)),
    style: () => ({ "--m-spk": `var(--m-${color()})`, "--m-spk-text": `var(--m-${color()}-text, var(--m-${color()}))`,
      // the chip's text: the colour's own "on" token (--m-on-cat-3, --m-on-danger-fill …), else light
      "--m-spk-on": `var(--m-on-${color()}, var(--m-on-${color()}-fill, var(--m-on-scrim)))` }),
  }, () => (variant() === "label" ? `[${name().toLocaleUpperCase(val(props.lang) || undefined)}]` : name()));
}
