// Spoiler (march/text): text (or a block) hidden until the reader asks for it: blurred, covered with a bar, or with
// moving-free noise. A click, Enter or Space reveals it with a short unblur on the motion engine; `hideAgain` lets a
// second press hide it. While hidden the content is out of reach for screen readers and keyboard (aria-hidden + inert)
// and the control says what it is ("Spoiler, show"); `revealed` / `bind:revealed` control it from outside.
import "./spoiler.css";
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** How the hidden text looks. */
export type SpoilerVariant = "blur" | "bar" | "noise";
/** Replaceable reveal: gets the content element and returns a playback (or nothing). */
export type SpoilerReveal = (content: HTMLElement, o: { variant: SpoilerVariant }) => Played | void;

/** Own texts. */
export interface SpoilerLabels {
  /** The hidden control's name (default "Spoiler, show"). */
  show?: string | undefined;
  /** With `hideAgain`, the shown control's name (default "Hide spoiler"). */
  hide?: string | undefined;
  /** The hint on a block spoiler (default "Spoiler: tap to show"). */
  hint?: string | undefined;
}

export interface SpoilerProps {
  /** "blur" (default), "bar" (a solid bar) or "noise" (a grainy cover). @tr "blur" (varsayılan), "bar" (dolu bir şerit) ya da "noise" (kumlu bir örtü). */
  variant?: MaybeFn<SpoilerVariant | undefined>;
  /** Shown; with `setRevealed` (`bind:revealed`) it is controlled. @tr Gösteriliyor; `setRevealed` ile (`bind:revealed`) denetimli olur. */
  revealed?: MaybeFn<boolean | undefined>;
  /** Writes the state back (`bind:revealed`). @tr Durumu geri yazar (`bind:revealed`). */
  setRevealed?: ((v: boolean) => void) | undefined;
  /** Called when it is shown or hidden. @tr Gösterilince ya da gizlenince çağrılır. */
  onRevealedChange?: Handler<[revealed: boolean]> | undefined;
  /** A second press hides it again (default false). @tr İkinci basış yeniden gizler (varsayılan false). */
  hideAgain?: MaybeFn<boolean | undefined>;
  /** A block (paragraphs, an image) with a hint in the middle instead of inline text. @tr Satır içi metin yerine ortasında ipucu olan bir blok (paragraflar, görsel). */
  block?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SpoilerLabels | undefined;
  /** Own reveal animation, or false for none. @tr Kendi gösterme animasyonun ya da hiçbiri için false. */
  reveal?: SpoilerReveal | false | undefined;
  /** false (or reduced motion): shows without movement. @tr false (ya da azaltılmış hareket): hareketsiz gösterir. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** The hidden content. @tr Gizli içerik. */
  children?: unknown;
}

const unblur: SpoilerReveal = (el, { variant }) => play(el, variant === "blur"
  ? [{ filter: "blur(8px)", opacity: 0.6 }, { filter: "blur(0px)", opacity: 1 }]
  : [{ opacity: 0, filter: "blur(3px)" }, { opacity: 1, filter: "blur(0px)" }], { duration: 420, easing: "expo", fill: "none" });

/** `Sonunda <Spoiler>katil uşaktı</Spoiler>.` — hidden until the reader asks. */
export function Spoiler(props: SpoilerProps): Element {
  const own = signal(false);
  const shown = (): boolean => (props.setRevealed ? !!val(props.revealed) : own());
  if (!props.setRevealed && props.revealed !== undefined) effect(() => { const v = !!val(props.revealed); untrack(() => own.set(v)); });
  const variant = (): SpoilerVariant => val(props.variant) ?? "blur";
  let content!: HTMLElement;
  const set = (v: boolean): void => {
    if (v === untrack(shown)) return;
    if (props.setRevealed) props.setRevealed(v); else own.set(v);
    props.onRevealedChange?.(v);
  };
  // the reveal animation once it turns on (never at the first paint)
  let first = true;
  effect(() => {
    const on = shown();
    untrack(() => {
      if (first) { first = false; return; }
      const r = props.reveal;
      if (on && r !== false && !still(props.motion)) queueMicrotask(() => (r ?? unblur)(content, { variant: variant() }));
    });
  });
  const toggle = (): void => { const on = untrack(shown); if (!on) set(true); else if (untrack(() => val(props.hideAgain))) set(false); };
  const interactive = (): boolean => !shown() || !!val(props.hideAgain);
  const name = (): string | null => (!interactive() ? null : shown() ? props.labels?.hide ?? t`Hide spoiler` : props.labels?.show ?? t`Spoiler, show`);

  return h(props.block ? "div" : "span", {
    class: () => cx("m-spoiler", props.block && "m-spoiler-block", `m-spoiler-${variant()}`, shown() ? "is-revealed" : "is-hidden", val(props.class)),
    role: () => (interactive() ? "button" : null), tabindex: () => (interactive() ? "0" : null),
    "aria-expanded": () => (interactive() ? String(shown()) : null), "aria-label": name,
    onClick: () => toggle(),
    onKeyDown: (e: KeyboardEvent) => { if (interactive() && isActivateKey(e)) { e.preventDefault(); toggle(); } },
  },
  h(props.block ? "div" : "span", {
    class: "m-spoiler-content", ref: (x: HTMLElement) => { content = x; },
    "aria-hidden": () => (shown() ? null : "true"), inert: () => (shown() ? null : ""),
  }, props.children),
  props.block ? () => (shown() ? null : h("span", { class: "m-spoiler-hint", "aria-hidden": "true" }, props.labels?.hint ?? t`Spoiler: tap to show`)) : null) as HTMLElement;
}
