// Footnote (march/text): a numbered note on a word, three ways. "side" (default): a sidenote beside the paragraph in
// the margin (Tufte style) on wide screens; on narrow screens the number opens it in place. "tip": the number opens a
// small floating panel (links inside work). "inline": the number opens the note right after the word. Numbers count
// themselves in reading order inside the nearest [data-m-notes] (or the page), or you give `marker` ("*", "†", 3).
// Hovering or focusing the number lights up its sidenote; opening animates on the motion engine.
import "./footnote.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { whenMedia } from "../../../ui/observe.ts";
import { Popover } from "../../overlays/popover/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Where the note shows. */
export type FootnoteMode = "side" | "tip" | "inline";

/** Own texts. */
export interface FootnoteLabels {
  /** The number's name for screen readers (default "Note 3"). */
  ref?: string | ((marker: string) => string) | undefined;
  /** The note's name (default "Note 3"). */
  note?: string | ((marker: string) => string) | undefined;
}

export interface FootnoteProps {
  /** The note: text or nodes (links are fine). @tr Not: metin ya da düğümler (bağlantılar olur). */
  note: MaybeFn<unknown>;
  /** "side" (default: a sidenote in the margin, opens in place on narrow screens), "tip" (a floating panel) or "inline" (opens after the word). @tr "side" (varsayılan: kenar boşluğunda yan not, dar ekranda yerinde açılır), "tip" (yüzen panel) ya da "inline" (kelimeden sonra açılır). */
  mode?: MaybeFn<FootnoteMode | undefined>;
  /** The mark: a number or a sign ("*", "†"). Default: counted in reading order. @tr İşaret: sayı ya da simge ("*", "†"). Varsayılan: okuma sırasıyla sayılır. */
  marker?: MaybeFn<string | number | undefined>;
  /** Open (inline / tip, and side on narrow screens); with `setOpen` (`bind:open`) it is controlled. @tr Açık (inline / tip ve dar ekranda side); `setOpen` ile (`bind:open`) denetimli olur. */
  open?: MaybeFn<boolean | undefined>;
  /** Writes the open state back (`bind:open`). @tr Açık durumunu geri yazar (`bind:open`). */
  setOpen?: ((open: boolean) => void) | undefined;
  /** Called when it opens or closes. @tr Açılınca ya da kapanınca çağrılır. */
  onOpenChange?: Handler<[open: boolean]> | undefined;
  /** Width where the sidenote moves into the margin, px (default 900; narrower: it opens in place). @tr Yan notun kenar boşluğuna geçtiği genişlik, px (varsayılan 900; daha dar: yerinde açılır). */
  wideFrom?: number | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: FootnoteLabels | undefined;
  /** false (or reduced motion): opens without movement. @tr false (ya da azaltılmış hareket): hareketsiz açılır. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
  /** The word or phrase the note belongs to (optional). @tr Notun ait olduğu kelime ya da ifade (isteğe bağlı). */
  children?: unknown;
}

const label = (v: FootnoteLabels["ref"], m: string, d: () => string): string => (typeof v === "function" ? v(m) : v ?? d());

/** `<Footnote note="Kaynak: TÜİK 2025">nüfus</Footnote>` — a numbered note: beside the text, floating or inline. */
export function Footnote(props: FootnoteProps): Element {
  const id = uid("m-fn");
  const mode = (): FootnoteMode => val(props.mode) ?? "side";
  const wide = whenMedia(`(min-width: ${props.wideFrom ?? 900}px)`);
  const own = signal(false);
  const isOpen = (): boolean => (props.setOpen ? !!val(props.open) : own());
  const set = (v: boolean): void => {
    if (v === untrack(isOpen)) return;
    if (props.setOpen) props.setOpen(v); else own.set(v);
    props.onOpenChange?.(v);
  };
  if (!props.setOpen && props.open !== undefined) effect(() => { const v = !!val(props.open); untrack(() => own.set(v)); });
  const counted = signal("");
  const marker = computed(() => { const m = val(props.marker); return m != null && m !== "" ? String(m) : counted(); });
  const lit = signal(false);
  // a sidenote that sits in the margin (wide side mode) is always visible; otherwise it opens
  const inMargin = (): boolean => mode() === "side" && wide();
  let root!: HTMLElement, noteEl: HTMLElement | null = null;

  // count: the place of this footnote among the footnotes of its scope, in document order
  const count = (): void => {
    if (!root?.isConnected) return;
    const scope = root.closest("[data-m-notes]") ?? root.ownerDocument.body;
    const all = Array.from(scope.querySelectorAll(".m-fn"));
    counted.set(String(all.indexOf(root) + 1));
  };

  const refName = (): string => label(props.labels?.ref, marker(), () => t`Note ${marker()}`);
  const noteName = (): string => label(props.labels?.note, marker(), () => t`Note ${marker()}`);
  const body = (): unknown => val(props.note);
  const reveal = (el: HTMLElement): void => {
    if (untrack(() => still(props.motion))) return;
    play(el, [{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "translateY(0px)" }], { duration: 260, easing: "expo", fill: "none" });
  };

  const sideNote = (): unknown => (mode() !== "side" ? null : (!inMargin() && !isOpen()) ? null : h("span", {
    class: () => cx("m-fn-note", "m-fn-side", inMargin() ? "is-margin" : "is-inline", lit() && "is-lit"),
    id, role: "note", "aria-label": noteName,
    ref: (x: HTMLElement) => { noteEl = x; if (!untrack(inMargin)) queueMicrotask(() => reveal(x)); },
  }, h("span", { class: "m-fn-note-mark", "aria-hidden": "true" }, marker), " ", body()));

  const inlineNote = (): unknown => (mode() !== "inline" || !isOpen() ? null : h("span", {
    class: "m-fn-note m-fn-inline", id, role: "note", "aria-label": noteName,
    ref: (x: HTMLElement) => { noteEl = x; queueMicrotask(() => reveal(x)); },
  }, body()));

  const button = (): Element => h("button", {
    type: "button", class: "m-fn-btn",
    "aria-label": refName,
    "aria-expanded": () => (mode() === "tip" || inMargin() ? null : String(isOpen())),
    "aria-controls": () => (mode() === "tip" ? null : inMargin() || isOpen() ? id : null),
    "aria-describedby": () => (inMargin() ? id : null),
    onPointerEnter: () => lit.set(true), onPointerLeave: () => lit.set(false),
    onFocus: () => lit.set(true), onBlur: () => lit.set(false),
    onClick: () => {
      if (untrack(mode) === "tip") return;
      if (untrack(inMargin)) { if (noteEl && !untrack(() => still(props.motion))) play(noteEl, [{ transform: "translateX(0px)" }, { transform: "translateX(4px)" }, { transform: "translateX(0px)" }], { duration: 320, easing: "out", fill: "none" }); return; }
      set(!untrack(isOpen));
    },
  }, marker);

  const ref = (): unknown => (mode() === "tip"
    ? h(Popover, {
      trigger: button(), open: isOpen, setOpen: (v: boolean) => set(v), label: noteName, placement: "top-start", width: "sm", class: "m-fn-pop",
      panelClass: "m-fn-panel", motion: untrack(() => still(props.motion)) ? "none" : "rise", autoFocus: false,
    }, () => h("div", { class: "m-fn-note m-fn-pop-note", role: "note" }, body()))
    : button());

  root = h("span", {
    class: () => cx("m-fn", `m-fn-mode-${mode()}`, isOpen() && "is-open", val(props.class)),
    ref: (x: HTMLElement) => { root = x; queueMicrotask(count); },
  },
  props.children != null ? h("span", { class: () => cx("m-fn-anchor", lit() && "is-lit") }, props.children) : null,
  h("sup", { class: "m-fn-ref" }, ref),
  inlineNote, sideNote) as HTMLElement;
  return root;
}
