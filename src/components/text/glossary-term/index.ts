// GlossaryTerm (march/text): a word with a definition tip. Hover or keyboard focus shows a small card with the term and
// its meaning (Tooltip, linked with aria-describedby); `href` also makes the word a link to the glossary page. The
// definitions can come with the term (`definition`) or from one glossary for the whole app (setGlossary), so a docs
// site writes each meaning once: `<GlossaryTerm term="signal" />`.
import "./glossary-term.css";
import { signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { val, cx, type MaybeFn, type ClassProp } from "../../../core/util.ts";
import { Tooltip } from "../../overlays/tooltip/index.ts";
import type { Placement } from "../../../ui/popover.ts";

/** One glossary entry: the definition, or `{ definition, title, aliases }`. */
export type GlossaryEntry = string | { definition: string; title?: string | undefined; aliases?: readonly string[] | undefined; href?: string | undefined };

const words = signal<Record<string, GlossaryEntry>>({});
const keyOf = (s: string): string => s.trim().toLocaleLowerCase();

/** Set the app's glossary (replaces it; reactive): keys are terms, matched without case; aliases match too. */
export function setGlossary(entries: Record<string, GlossaryEntry>): void { words.set({ ...entries }); }
/** Add or replace entries of the app's glossary. */
export function addGlossary(entries: Record<string, GlossaryEntry>): void { words.set({ ...words(), ...entries }); }
/** The entry of a term (by key or alias, without case), or undefined. Reactive. */
export function glossaryEntry(term: string): { title: string; definition: string; href?: string | undefined } | undefined {
  const all = words(), k = keyOf(term);
  for (const [name, e] of Object.entries(all)) {
    const o = typeof e === "string" ? { definition: e } : e;
    if (keyOf(name) === k || o.aliases?.some((a) => keyOf(a) === k)) return { title: o.title ?? name, definition: o.definition, href: o.href };
  }
  return undefined;
}

export interface GlossaryTermProps {
  /** The term to look up in the glossary (default: the text inside). @tr Sözlükte aranacak terim (varsayılan: içindeki metin). */
  term?: MaybeFn<string | undefined>;
  /** The definition (wins over the glossary). @tr Tanım (sözlüğe üstün gelir). */
  definition?: MaybeFn<string | undefined>;
  /** The title in the tip (default: the glossary's name of the term, or the term). @tr İpucundaki başlık (varsayılan: sözlükteki adı ya da terim). */
  title?: MaybeFn<string | false | undefined>;
  /** Makes the word a link (a glossary page); the glossary entry's own href is used when there is one. @tr Kelimeyi bağlantı yapar (sözlük sayfası); sözlük girdisinin kendi href'i varsa o kullanılır. */
  href?: MaybeFn<string | undefined>;
  /** Side of the tip (default top). @tr İpucunun yönü (varsayılan top). */
  placement?: Placement | undefined;
  /** Hover delay before it shows, ms (default 250; focus shows it at once). @tr Görünmeden önceki bekleme, ms (varsayılan 250; odak hemen gösterir). */
  delay?: number | undefined;
  /** The tip's entrance: "scale" (default), "fade", "none". @tr İpucunun girişi: "scale" (varsayılan), "fade", "none". */
  motion?: "scale" | "fade" | "none" | undefined;
  /** Look of the word: "dotted" (default), "underline", "highlight", "plain". @tr Kelimenin görünümü: "dotted" (varsayılan), "underline", "highlight", "plain". */
  variant?: MaybeFn<"dotted" | "underline" | "highlight" | "plain" | undefined>;
  /** Extra classes on the word. @tr Kelimeye eklenen sınıflar. */
  class?: ClassProp;
  /** The word as written in the text (default: the term). @tr Metinde yazıldığı gibi kelime (varsayılan: terim). */
  children?: unknown;
}

/** `<GlossaryTerm definition="Değişince ona bağlı yerler güncellenen değer.">sinyal</GlossaryTerm>` — a word with its meaning on hover / focus. */
export function GlossaryTerm(props: GlossaryTermProps): unknown {
  // the word's own text, read once it is in the page (the key when no `term` is given)
  const written = signal(typeof props.children === "string" ? props.children : "");
  const termText = (): string => val(props.term) ?? written();
  const entry = (): ReturnType<typeof glossaryEntry> => glossaryEntry(termText());
  const definition = (): string => val(props.definition) ?? entry()?.definition ?? "";
  const title = (): string | null => { const t = val(props.title); return t === false ? null : t ?? entry()?.title ?? termText(); };
  const href = (): string | undefined => val(props.href) ?? entry()?.href;
  const inner = (): Element => {
    const link = href();
    return h(link ? "a" : "span", {
      class: () => cx("m-gloss", `m-gloss-${val(props.variant) ?? "dotted"}`, !definition() && "is-missing", val(props.class)),
      ref: (x: HTMLElement) => { queueMicrotask(() => written.set(x.textContent ?? "")); },
      ...(link ? { href: link } : { tabindex: () => (definition() ? "0" : null), role: () => (definition() ? "term" : null) }),
    }, props.children ?? (() => val(props.term) ?? ""));
  };
  // the tip: a card with the term and its meaning (plain text nodes only)
  const card = (): unknown => {
    const d = definition();
    if (!d) return "";
    const tt = title();
    return h("span", { class: "m-gloss-card" }, tt ? h("strong", { class: "m-gloss-title" }, tt) : null, h("span", { class: "m-gloss-def" }, d));
  };
  return h(Tooltip, {
    text: card as unknown as () => string, placement: props.placement ?? "top", delay: props.delay ?? 250, class: "m-gloss-tip",
    disabled: () => !definition(), ...(props.motion ? { motion: props.motion } : {}),
  }, inner());
}
