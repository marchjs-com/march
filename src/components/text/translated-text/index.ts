// TranslatedText (march/text): text shown in the reader's language with a "Show original" switch, as social apps and
// reviews do. The translation is given (`text`) or comes from your hook (`translate(original, from, to)`: a service of
// your own, March sends nothing anywhere); while it loads a skeleton keeps the place, a failure keeps the original with
// a retry. Each version carries its own `lang` (and direction), the line under it says where it came from
// ("Translated from Turkish"), and switching crossfades on the motion engine.
import "./translated-text.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { glyph } from "../../../ui/util.ts";
import { Button } from "../../actions/button/index.ts";
import { Skeleton } from "../../feedback/skeleton/index.ts";
import { globe } from "../../../icons/glyphs/globe.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Your translation hook: return the text in `to` (an abort signal comes with it). */
export type TranslateFn = (original: string, from: string | undefined, to: string, o: { signal: AbortSignal }) => Promise<string>;
/** Replaceable switch animation (the text element, which way). */
export type TranslatedSwap = (el: HTMLElement, o: { toOriginal: boolean }) => Played | void;

/** Own texts. */
export interface TranslatedTextLabels {
  /** Under the translation (default "Translated from Turkish"; a function gets the language name). */
  from?: string | ((language: string) => string) | undefined;
  /** Under the original (default "Original · Turkish"). */
  original?: string | ((language: string) => string) | undefined;
  /** The switch while the translation shows (default "Show original"). */
  showOriginal?: string | undefined;
  /** The switch while the original shows (default "Show translation"). */
  showTranslation?: string | undefined;
  /** While it loads (default "Translating…"). */
  loading?: string | undefined;
  /** After a failure (default "Couldn't translate."). */
  failed?: string | undefined;
  /** The retry button (default "Try again"). */
  retry?: string | undefined;
}

export interface TranslatedTextProps {
  /** The original text. @tr Özgün metin. */
  original: MaybeFn<string>;
  /** The translation (when you have it); without it `translate` makes one. @tr Çeviri (elindeyse); yoksa `translate` üretir. */
  text?: MaybeFn<string | undefined>;
  /** Language of the original ("tr", "en"…). @tr Özgün metnin dili ("tr", "en"…). */
  from?: MaybeFn<string | undefined>;
  /** Language of the translation (default: the app's locale). @tr Çevirinin dili (varsayılan: uygulamanın dili). */
  to?: MaybeFn<string | undefined>;
  /** Your translation hook (a service of your own); nothing is sent anywhere by default. @tr Çeviri kancan (kendi servisin); varsayılan olarak hiçbir yere bir şey gönderilmez. */
  translate?: TranslateFn | undefined;
  /** Show the original; with `setShowOriginal` (`bind:showOriginal`) it is controlled. @tr Özgünü göster; `setShowOriginal` ile (`bind:showOriginal`) denetimli olur. */
  showOriginal?: MaybeFn<boolean | undefined>;
  /** Writes the state back (`bind:showOriginal`). @tr Durumu geri yazar (`bind:showOriginal`). */
  setShowOriginal?: ((v: boolean) => void) | undefined;
  /** Called when the reader switches. @tr Okur geçiş yapınca çağrılır. */
  onShowOriginalChange?: Handler<[showOriginal: boolean]> | undefined;
  /** Where the translation came from, after the line ("Machine translation", a service's name). @tr Çevirinin kaynağı, satırın sonunda ("Makine çevirisi", bir servisin adı). */
  source?: MaybeFn<string | undefined>;
  /** The line with the switch: "below" (default), "above", or false (switch it yourself). @tr Geçiş düğmeli satır: "below" (varsayılan), "above" ya da false (geçişi sen yap). */
  bar?: "below" | "above" | false | undefined;
  /** The element of the text: p (default), div, span, blockquote. @tr Metnin öğesi: p (varsayılan), div, span, blockquote. */
  as?: "p" | "div" | "span" | "blockquote" | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: TranslatedTextLabels | undefined;
  /** Own switch animation, or false. @tr Kendi geçiş animasyonun ya da false. */
  swap?: TranslatedSwap | false | undefined;
  /** false (or reduced motion): switches without movement. @tr false (ya da azaltılmış hareket): hareketsiz geçer. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** The name of a language in the reader's language ("tr" → "Turkish" / "Türkçe"); the code when unknown. */
export function languageName(code: string | undefined, inLang: string): string {
  if (!code) return "";
  try {
    const D = (Intl as { DisplayNames?: new (l: string[], o: { type: string }) => { of(c: string): string | undefined } }).DisplayNames;
    return (D ? new D([inLang], { type: "language" }).of(code) : undefined) ?? code;
  } catch { return code; }
}

const fade: TranslatedSwap = (el) => play(el, [{ opacity: 0, filter: "blur(4px)", transform: "translateY(3px)" }, { opacity: 1, filter: "blur(0px)", transform: "translateY(0px)" }], { duration: 320, easing: "expo", fill: "none" });
const dirOf = (code: string | undefined): string | null => (code && /^(ar|he|fa|ur|ps|yi|dv|ckb|sd|ug)(-|$)/i.test(code) ? "rtl" : code ? "ltr" : null);

/** `<TranslatedText original={post.text} from="tr" translate={myTranslate} />` — the reader's language, original one tap away. */
export function TranslatedText(props: TranslatedTextProps): Element {
  const own = signal(false);
  const showOrig = (): boolean => (props.setShowOriginal ? !!val(props.showOriginal) : own());
  if (!props.setShowOriginal && props.showOriginal !== undefined) effect(() => { const v = !!val(props.showOriginal); untrack(() => own.set(v)); });
  const set = (v: boolean): void => {
    if (v === untrack(showOrig)) return;
    if (props.setShowOriginal) props.setShowOriginal(v); else own.set(v);
    props.onShowOriginalChange?.(v);
  };
  const to = (): string => val(props.to) ?? locale();
  const made = signal<string | undefined>(undefined);
  const state = signal<"idle" | "loading" | "failed">("idle");
  const attempt = signal(0);
  let ctl: AbortController | null = null;
  onCleanup(() => ctl?.abort());
  // the hook makes the translation when none is given (again for a new original, target or retry)
  effect(() => {
    const given = val(props.text), orig = String(val(props.original) ?? ""), from = val(props.from), target = to();
    attempt();
    untrack(() => {
      ctl?.abort(); ctl = null;
      if (given != null || !props.translate || !orig) { made.set(undefined); state.set("idle"); return; }
      const c = ctl = new AbortController();
      state.set("loading");
      props.translate(orig, from, target, { signal: c.signal }).then(
        (s) => { if (ctl === c) { made.set(s); state.set("idle"); } },
        () => { if (ctl === c) state.set("failed"); });
    });
  });
  const translation = (): string | undefined => val(props.text) ?? made();
  // what shows: the original when asked, when there is no translation, or when it failed
  const original = (): boolean => showOrig() || (state() !== "loading" && translation() == null);
  const shownLang = (): string | undefined => (original() ? val(props.from) : to());

  let textEl!: HTMLElement;
  let first = true;
  effect(() => {
    original();
    untrack(() => {
      if (first) { first = false; return; }
      const s = props.swap;
      if (s !== false && !still(props.motion) && textEl) s ? s(textEl, { toOriginal: original() }) : fade(textEl, { toOriginal: original() });
    });
  });

  const fromName = (): string => languageName(val(props.from), locale());
  const L = props.labels ?? {};
  const fmt = (v: string | ((n: string) => string) | undefined, n: string, d: () => string): string => (typeof v === "function" ? v(n) : v ?? d());
  const bar = (): unknown => {
    const st = state();
    if (st === "loading") return h("div", { class: "m-trx-bar", role: "status" }, glyph(globe, "m-svg m-trx-icon"), h("span", null, L.loading ?? t`Translating…`));
    if (st === "failed") {
      return h("div", { class: "m-trx-bar is-failed", role: "status" }, glyph(globe, "m-svg m-trx-icon"), h("span", null, L.failed ?? t`Couldn't translate.`),
        h(Button, { variant: "link", size: "sm", class: "m-trx-switch", onClick: () => attempt.set(untrack(attempt) + 1) }, L.retry ?? t`Try again`));
    }
    if (translation() == null) return null;
    const n = fromName(), src = val(props.source), orig = showOrig();
    return h("div", { class: "m-trx-bar" },
      glyph(globe, "m-svg m-trx-icon"),
      h("span", { class: "m-trx-note" }, orig
        ? fmt(L.original, n, () => (n ? t`Original · ${n}` : t`Original`))
        : fmt(L.from, n, () => (n ? t`Translated from ${n}` : t`Translated`)), !orig && src ? h("span", { class: "m-trx-source" }, ` · ${src}`) : null),
      h(Button, { variant: "link", size: "sm", class: "m-trx-switch", onClick: () => set(!untrack(showOrig)) },
        orig ? L.showTranslation ?? t`Show translation` : L.showOriginal ?? t`Show original`));
  };

  const body = (): unknown => (state() === "loading" && !showOrig()
    ? h(Skeleton, { lines: 2, label: L.loading ?? t`Translating…` })
    : (original() ? String(val(props.original) ?? "") : translation()));
  const place = props.bar ?? "below";
  return h("div", { class: () => cx("m-trx", original() ? "is-original" : "is-translated", val(props.class)) },
    place === "above" ? bar : null,
    h(props.as ?? "p", { class: "m-trx-text", lang: shownLang, dir: () => dirOf(shownLang()), "aria-live": "polite", ref: (x: HTMLElement) => { textEl = x; } }, body),
    place === "below" ? bar : null) as HTMLElement;
}
