// IndexRail (march/workspace): the A–Z rail beside a long list on a phone (contacts, countries, songs). A press or a
// finger sliding along it picks letters as it passes (the drag behavior's track()); a bubble shows the letter under the
// finger, each new letter can tick a haptic, and `onPick` scrolls the list. The alphabet follows the locale (Turkish
// letters under "tr"), `letters` replaces it; letters without entries (`available`) are dimmed and skipped. When the rail
// is too short for every letter it folds them into dots. It is one slider for assistive technology and the keyboard
// (arrows, Page Up / Down, Home / End, typing a letter).
import "./index-rail.css";
import { signal, computed, effect, untrack, onCleanup, getOwner } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages, locale } from "../../../core/i18n.ts";
import { val, cx, clamp, setStyle, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { observeSize } from "../../../ui/observe.ts";
import { fold } from "../../../core/text.ts";
import { track } from "../../../behaviors/drag/index.ts";
import { haptic as buzz, hapticOf, type HapticKind } from "../../../behaviors/haptic/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ALPHABETS: Record<string, string> = { tr: "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ", es: "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ" };
/** The index letters of a locale (Turkish has Ç, Ğ, I, İ, Ö, Ş, Ü; Spanish Ñ; others A–Z). */
export function alphabetOf(loc: string): string[] { return [...(ALPHABETS[loc.split("-")[0] ?? ""] ?? LATIN)]; }

/** The index letter of a text: its first letter (upper case in the locale), "#" for digits and symbols. */
export function indexLetter(text: string, letters: readonly string[] = alphabetOf(untrack(locale)), loc = untrack(locale)): string {
  const c = String(text ?? "").trim().charAt(0).toLocaleUpperCase(loc);
  if (letters.includes(c)) return c;
  const f = fold(c).toUpperCase();
  return letters.find((l) => fold(l).toUpperCase() === f && fold(l) === l.toLowerCase()) ?? letters.find((l) => fold(l).toUpperCase() === f) ?? "#";
}

/** Own texts. */
export interface IndexRailLabels {
  /** The rail's name (default "Index"). */
  rail?: string | undefined;
  /** The spoken value (default the letter; "#": "Numbers and symbols"). */
  letter?: ((letter: string) => string) | undefined;
}

export interface IndexRailProps {
  /** Called with each letter the press or the finger reaches (scroll your list there). @tr Basışın ya da parmağın ulaştığı her harfle çağrılır (listeni oraya kaydır). */
  onPick?: Handler<[letter: string]> | undefined;
  /** The letters (default: the locale's alphabet, Turkish under "tr"). @tr Harfler (varsayılan: dilin alfabesi, "tr" altında Türkçe). */
  letters?: MaybeFn<readonly string[] | undefined>;
  /** Letters that have entries; the others are dimmed and skipped (default: all). @tr Girdisi olan harfler; diğerleri soluk olur ve atlanır (varsayılan: hepsi). */
  available?: MaybeFn<readonly string[] | undefined>;
  /** The current letter (the list's top section); with `setValue` (`bind:value`) the rail writes it. @tr Geçerli harf (listenin üstteki bölümü); `setValue` ile (`bind:value`) ray yazar. */
  value?: MaybeFn<string | null | undefined>;
  /** Writes the letter back (`bind:value`). @tr Harfi geri yazar (`bind:value`). */
  setValue?: ((v: string) => void) | undefined;
  /** "#" before the letters for numbers and symbols (default false). @tr Rakam ve simgeler için harflerden önce "#" (varsayılan false). */
  hash?: MaybeFn<boolean | undefined>;
  /** The bubble beside the finger: true (default), false, or `(letter) => node`. @tr Parmağın yanındaki balon: true (varsayılan), false ya da `(letter) => node`. */
  bubble?: boolean | ((letter: string) => unknown) | undefined;
  /** A haptic tick per new letter: true (default "selection"), false, or a kind. @tr Her yeni harfte dokunsal tık: true (varsayılan "selection"), false ya da bir tür. */
  haptic?: boolean | HapticKind | undefined;
  /** Fold letters into dots when the rail is short: "auto" (default), true (always) or false. @tr Ray kısa kalınca harfleri noktalara katlar: "auto" (varsayılan), true (her zaman) ya da false. */
  compact?: MaybeFn<boolean | "auto" | undefined>;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: IndexRailLabels | undefined;
  /** false (or reduced motion): the bubble and the letters do not move. @tr false (ya da azaltılmış hareket): balon ve harfler hareket etmez. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the rail. @tr Raya eklenen sınıflar. */
  class?: ClassProp;
}

/** `<IndexRail available={letters} onPick={(l) => scrollTo(l)} />` beside a long list. */
export function IndexRail(props: IndexRailProps): Element {
  const letters = computed(() => {
    const own = val(props.letters);
    const base = own ? [...own] : alphabetOf(locale());
    return val(props.hash) && !base.includes("#") ? ["#", ...base] : base;
  });
  const avail = computed(() => { const a = val(props.available); return a ? new Set(a) : null; });
  const has = (l: string): boolean => !avail() || avail()!.has(l);
  const own = signal<string | null>(null);
  const current = (): string | null => (props.setValue || props.value !== undefined ? val(props.value) ?? null : own());
  const scrub = signal<string | null>(null);
  const folded = signal(false);
  let root!: HTMLElement, bubbleEl: HTMLElement | null = null;

  const spoken = (l: string): string => props.labels?.letter?.(l) ?? (l === "#" ? t`Numbers and symbols` : l);
  const pick = (l: string, from: "pointer" | "key"): void => {
    if (!l || l === untrack(current) && from === "key") return;
    if (props.setValue) props.setValue(l); else own.set(l);
    props.onPick?.(l);
    if (from === "pointer") { const kind = hapticOf(props.haptic, "selection"); if (kind) buzz(kind); }
  };
  /** The nearest available letter to index `i` (searching outward). */
  const nearest = (i: number): string | null => {
    const ls = letters();
    for (let d = 0; d < ls.length; d++) for (const j of [i + d, i - d]) { const l = ls[j]; if (l && has(l)) return l; }
    return null;
  };
  const step = (dir: number, from: string | null): string | null => {
    const ls = letters();
    let i = from ? ls.indexOf(from) : dir > 0 ? -1 : ls.length;
    for (i += dir; i >= 0 && i < ls.length; i += dir) if (has(ls[i] as string)) return ls[i] as string;
    return null;
  };

  // the bubble follows the finger (its own small layer inside the rail)
  const showBubble = (y: number): void => { if (bubbleEl) setStyle(bubbleEl, { top: `${y}px` }); };
  effect(() => {
    const l = scrub();
    untrack(() => { if (l && bubbleEl && !still(props.motion)) play(bubbleEl, [{ transform: "scale(.8)", opacity: 0.6 }, { transform: "none", opacity: 1 }], { duration: 140, easing: "spring", fill: "none" }); });
  });

  const offTrack = (el: HTMLElement): (() => void) => track(el, {
    onStart: () => { root.focus({ preventScroll: true }); },
    onMove: (p) => {
      const ls = letters(), i = clamp(Math.floor(p.y * ls.length), 0, ls.length - 1);
      const l = nearest(i);
      showBubble(p.py);
      if (l && l !== untrack(scrub)) { scrub.set(l); pick(l, "pointer"); }
    },
    onEnd: () => scrub.set(null),
  });

  const onKey = (e: KeyboardEvent): void => {
    const cur = untrack(current), ls = letters();
    let next: string | null = null;
    switch (e.key) {
      case "ArrowDown": case "ArrowRight": next = step(1, cur); break;
      case "ArrowUp": case "ArrowLeft": next = step(-1, cur); break;
      case "PageDown": next = nearest(Math.min(ls.length - 1, (cur ? ls.indexOf(cur) : 0) + 5)); break;
      case "PageUp": next = nearest(Math.max(0, (cur ? ls.indexOf(cur) : 0) - 5)); break;
      case "Home": next = step(1, null); break;
      case "End": next = step(-1, null); break;
      default: {
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
        const l = indexLetter(e.key, ls);
        next = has(l) ? l : nearest(ls.indexOf(l));
      }
    }
    if (!next) return;
    e.preventDefault();
    pick(next, "key");
  };

  root = h("div", {
    class: () => cx("m-index-rail", folded() && "is-compact", scrub() && "is-scrubbing", val(props.class)),
    role: "slider", tabindex: "0", "aria-orientation": "vertical",
    "aria-label": () => props.labels?.rail ?? t`Index`,
    "aria-valuemin": "0", "aria-valuemax": () => String(Math.max(0, letters().length - 1)),
    "aria-valuenow": () => { const c = current(); return c ? String(letters().indexOf(c)) : "0"; },
    "aria-valuetext": () => { const c = current(); return c ? spoken(c) : ""; },
    onKeyDown: onKey,
    ref: (el: HTMLElement) => { const off = offTrack(el); if (getOwner()) onCleanup(off); },
  },
  // the letters (and, when folded, the dots between the ones that stay)
  h("ol", { class: "m-index-rail-letters", "aria-hidden": "true" }, () => {
    const ls = letters(), fold2 = folded(), keep = Math.max(2, Math.ceil(ls.length / 9));
    return ls.map((l, i) => {
      const shown = !fold2 || i % keep === 0 || i === ls.length - 1;
      return h("li", { class: () => cx("m-index-rail-letter", !has(l) && "is-empty", current() === l && "is-current", scrub() === l && "is-active", !shown && "is-folded") },
        shown ? l : h("span", { class: "m-index-rail-dot" }));
    });
  }),
  props.bubble === false ? null : h("span", { class: () => cx("m-index-rail-bubble", scrub() && "is-shown"), "aria-hidden": "true", ref: (x: HTMLElement) => { bubbleEl = x; } },
    () => { const l = scrub(); return l ? (typeof props.bubble === "function" ? props.bubble(l) : l) : null; })) as HTMLElement;

  // fold into dots when each letter would get less than about 14 px
  const stop = observeSize(root, ({ height }) => {
    const c = val(props.compact) ?? "auto";
    folded.set(c === true || (c === "auto" && height > 0 && height / Math.max(1, untrack(letters).length) < 14));
  });
  effect(() => { const c = val(props.compact); if (c === true || c === false) untrack(() => folded.set(c)); });
  if (getOwner()) onCleanup(stop);
  return root;
}
