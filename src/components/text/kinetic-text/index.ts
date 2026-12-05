// KineticText (march/text): a line of text that moves in: typed, scrambled, word by word, letter by letter, line by
// line, or with any animation of march/motion/text (pass the function). It plays when it first comes into view (or at
// mount, on hover, or each time `play` changes) and can loop (in, hold, out, again). The text stays readable for screen
// readers and search the whole time (splitText keeps an accessible copy); reduced motion or `motion={false}` shows it
// at once. Everything runs on the motion engine: global speed and "pause all" reach it.
import "./kinetic-text.css";
import { effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { whenVisible } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { TextAnimation, TextOptions } from "../../../motion/text/core.ts";
import type { SplitBy } from "../../../motion/text/split.ts";
import { typewriter, scramble } from "../../../motion/text/content.ts";
import { blurIn, rise, wipe } from "../../../motion/text/enter.ts";

/** A text animation: any export of march/motion/text, or your own with the same shape. */
export type KineticAnimation = (el: HTMLElement, o: TextOptions & { caret?: boolean }) => TextAnimation;
/** Built-in effects by name, or your own animation. */
export type KineticEffect = "typewriter" | "scramble" | "words" | "letters" | "lines" | KineticAnimation;
/** What starts it: first time in view (default), at mount, on hover, or only `play`. */
export type KineticTrigger = "visible" | "mount" | "hover" | "manual";

export interface KineticTextProps {
  /** The text. Changing it plays again. @tr Metin. Değişince yeniden oynar. */
  text: MaybeFn<string>;
  /** typewriter (default), scramble, words (word by word), letters, lines, or any march/motion/text animation. @tr typewriter (varsayılan), scramble, words (kelime kelime), letters (harf harf), lines (satır satır) ya da herhangi bir march/motion/text animasyonu. */
  effect?: MaybeFn<KineticEffect | undefined>;
  /** What starts it: "visible" (default, the first time it comes into view), "mount", "hover" or "manual" (only `play`). @tr Neyin başlattığı: "visible" (varsayılan, ilk kez görününce), "mount", "hover" ya da "manual" (yalnız `play`). */
  trigger?: KineticTrigger | undefined;
  /** Plays again each time this value changes (a counter, a boolean): a replay button, a step change. @tr Bu değer her değiştiğinde yeniden oynar (sayaç, boolean): yeniden oynat düğmesi, adım değişimi. */
  play?: MaybeFn<unknown>;
  /** Loop: true or the hold time in ms (default 1600): in, hold, out, again. @tr Döngü: true ya da bekleme süresi ms (varsayılan 1600): giriş, bekleme, çıkış, yeniden. */
  loop?: MaybeFn<boolean | number | undefined>;
  /** Split unit (char, word, line); each effect has its own default. @tr Bölme birimi (char, word, line); her efektin kendi varsayılanı var. */
  by?: MaybeFn<SplitBy | undefined>;
  /** Duration in ms (typewriter: the whole text; others: one part). @tr Süre ms (typewriter: tüm metin; diğerleri: bir parça). */
  duration?: MaybeFn<number | undefined>;
  /** Delay between parts in ms. @tr Parçalar arası gecikme ms. */
  stagger?: MaybeFn<number | undefined>;
  /** Delay before it starts in ms. @tr Başlamadan önceki gecikme ms. */
  delay?: MaybeFn<number | undefined>;
  /** A motion engine easing ("out", "expo", "spring"…). @tr Bir hareket motoru eğrisi ("out", "expo", "spring"…). */
  easing?: MaybeFn<string | undefined>;
  /** The typing caret (typewriter; default true). @tr Yazma imleci (typewriter; varsayılan true). */
  caret?: MaybeFn<boolean | undefined>;
  /** The element: span (default), p, h1–h4, strong, div. @tr Öğe: span (varsayılan), p, h1–h4, strong, div. */
  as?: "span" | "p" | "h1" | "h2" | "h3" | "h4" | "strong" | "div" | undefined;
  /** false (or reduced motion) shows the text at once. @tr false (ya da azaltılmış hareket) metni hemen gösterir. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Called each time a run ends (with the effect's result). @tr Her oynatma bitince çağrılır. */
  onDone?: Handler<[]> | undefined;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

const BUILT_IN: Record<Exclude<KineticEffect, KineticAnimation>, KineticAnimation> = {
  typewriter, scramble,
  words: (el, o) => blurIn(el, { by: "word", ...o }),
  letters: (el, o) => rise(el, { by: "char", stagger: 28, ...o }),
  lines: (el, o) => wipe(el, { by: "line", ...o }),
};

/** `<KineticText text="Merhaba dünya" effect="words" />` — text that moves in, readable all along. */
export function KineticText(props: KineticTextProps): Element {
  const trigger = props.trigger ?? "visible";
  let el!: HTMLElement, cur: TextAnimation | null = null, seen = trigger === "mount", gen = 0;
  let hold: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => { gen++; clearTimeout(hold); cur?.stop(); cur = null; };
  const opts = (out: boolean): TextOptions & { caret?: boolean } => untrack(() => {
    const o: TextOptions & { caret?: boolean } = { out };
    const by = val(props.by), d = val(props.duration), s = val(props.stagger), dl = val(props.delay), e = val(props.easing), c = val(props.caret);
    if (by) o.by = by;
    if (d != null) o.duration = d;
    if (s != null) o.stagger = s;
    if (dl != null && !out) o.delay = dl;
    if (e) o.easing = e;
    if (c != null) o.caret = c;
    return o;
  });
  const fx = (): KineticAnimation => { const e = untrack(() => val(props.effect)) ?? "typewriter"; return typeof e === "function" ? e : BUILT_IN[e] ?? typewriter; };
  const run = (out = false): void => {
    if (!el) return;
    if (!out) stop();
    if (untrack(() => still(props.motion))) { cur?.stop(); cur = null; return; }
    const my = ++gen;
    const a = cur = fx()(el, opts(out));
    void a.finished.then(() => {
      if (my !== gen) return;
      if (!out) props.onDone?.();
      const l = untrack(() => val(props.loop));
      if (!l) return;
      const ms = typeof l === "number" ? l : 1600;
      hold = setTimeout(() => { if (my === gen) run(!out); }, out ? 280 : ms);
    });
  };
  onCleanup(stop);

  const root = h(props.as ?? "span", {
    class: () => cx("m-ktext", val(props.class)),
    ref: (x: HTMLElement) => {
      el = x;
      if (trigger === "visible") whenVisible(x, (v) => { if (v && !seen) { seen = true; run(); } });
      if (trigger === "hover") on(x, "pointerenter", () => run());
    },
  }) as HTMLElement;
  // the text: written as plain text (never HTML); a new text plays again once it has played
  effect(() => {
    const s = String(val(props.text) ?? "");
    untrack(() => { stop(); root.textContent = s; if (seen) queueMicrotask(() => run()); });
  });
  // `play`: each change replays (the first value only arms it)
  let armed = false;
  effect(() => {
    val(props.play);
    untrack(() => { if (armed) { seen = true; run(); } armed = true; });
  });
  return root;
}
