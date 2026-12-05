// PrintPreview (march/files): your content laid out on paper before it is printed. The content is drawn once in a flow
// as wide as the paper's printable width; its height is cut into pages, and every sheet shows its slice (a copy of the
// flow moved up), with your header and footer (page numbers) in the margins. Paper, orientation and margins change it at
// once; Print prints exactly these sheets (an @page rule from a constructed stylesheet: no inline <style>, CSP safe).
//
// READ prop children, paper (bind), orientation (bind), margins (bind), header, footer, title, controls, labels, motion
// STATE paper, orientation, margins, pages, scale
// DERIVE sheet size in px (mm × 96 / 25.4), printable box
// OBSERVE size (the flow: page count; the stage: fit-to-width scale)
// COMPOSE Segmented (paper, orientation, margins), Button (Print)
// ANIMATE sheets enter (play, staggered), unless still(motion)
// EMIT onPrint, onAfterPrint
// TRANSLATE every text
import "./print-preview.css";
import { signal, computed, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, on, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { model, live } from "../../../forms/util.ts";
import { observeSize } from "../../../ui/observe.ts";
import { play } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";
import { defineIcon } from "../../../icons/svg.ts";
import { Segmented } from "../../forms/segmented/index.ts";
import { Button } from "../../actions/button/index.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Paper sizes in millimetres (portrait). @tr Kâğıt boyutları, milimetre (dikey). */
export const PAPER = { a4: [210, 297], a5: [148, 210], letter: [215.9, 279.4], legal: [215.9, 355.6] } as const;
/** Paper names. @tr Kâğıt adları. */
export type PaperSize = keyof typeof PAPER;
/** Margin presets in millimetres. @tr Kenar boşluğu hazırları, milimetre. */
export const PRINT_MARGINS = { none: 0, narrow: 12.7, normal: 20, wide: 30 } as const;
/** Margin names. @tr Kenar boşluğu adları. */
export type PrintMargins = keyof typeof PRINT_MARGINS;

/** Own texts. @tr Kendi metinler. */
export interface PrintPreviewLabels {
  print?: string | undefined;
  paper?: string | undefined;
  orientation?: string | undefined;
  portrait?: string | undefined;
  landscape?: string | undefined;
  margins?: string | undefined;
  none?: string | undefined;
  narrow?: string | undefined;
  normal?: string | undefined;
  wide?: string | undefined;
  pages?: ((pages: number) => string) | undefined;
  /** A sheet's accessible name. */
  page?: ((page: number, pages: number) => string) | undefined;
}

export interface PrintPreviewProps {
  /** What is printed. @tr Yazdırılan içerik. */
  children?: unknown;
  /** "a4" (default), "a5", "letter" or "legal"; `bind:paper`. @tr "a4" (varsayılan), "a5", "letter" ya da "legal"; `bind:paper`. */
  paper?: MaybeFn<PaperSize | undefined>;
  /** Writes the paper back (`bind:paper`). @tr Kâğıdı geri yazar (`bind:paper`). */
  setPaper?: ((v: PaperSize) => void) | undefined;
  /** "portrait" (default) or "landscape"; `bind:orientation`. @tr "portrait" (varsayılan) ya da "landscape"; `bind:orientation`. */
  orientation?: MaybeFn<"portrait" | "landscape" | undefined>;
  /** Writes the orientation back (`bind:orientation`). @tr Yönü geri yazar (`bind:orientation`). */
  setOrientation?: ((v: "portrait" | "landscape") => void) | undefined;
  /** "none", "narrow", "normal" (default) or "wide"; `bind:margins`. @tr "none", "narrow", "normal" (varsayılan) ya da "wide"; `bind:margins`. */
  margins?: MaybeFn<PrintMargins | undefined>;
  /** Writes the margins back (`bind:margins`). @tr Kenar boşluklarını geri yazar (`bind:margins`). */
  setMargins?: ((v: PrintMargins) => void) | undefined;
  /** Drawn in the top margin of every page: `(page, pages) => node`. @tr Her sayfanın üst boşluğuna çizilir: `(sayfa, sayfalar) => düğüm`. */
  header?: ((page: number, pages: number) => unknown) | undefined;
  /** Drawn in the bottom margin (default "page / pages"; false: none). @tr Alt boşluğa çizilir (varsayılan "sayfa / sayfalar"; false: yok). */
  footer?: ((page: number, pages: number) => unknown) | false | undefined;
  /** The document's title while printing (the default file name of "Save as PDF"). @tr Yazdırırken belgenin başlığı ("PDF olarak kaydet"in varsayılan dosya adı). */
  title?: MaybeFn<string | undefined>;
  /** The paper, orientation, margins and Print bar (default true). @tr Kâğıt, yön, kenar boşluğu ve Yazdır çubuğu (varsayılan true). */
  controls?: boolean | undefined;
  /** Before printing (return false to stop). @tr Yazdırmadan önce (durdurmak için false döndürün). */
  onPrint?: (() => boolean | void) | undefined;
  /** After the print dialog closed. @tr Yazdırma penceresi kapandıktan sonra. */
  onAfterPrint?: Handler<[]> | undefined;
  /** Own texts. @tr Kendi metinler. */
  labels?: PrintPreviewLabels | undefined;
  /** false / "none": sheets appear without animation (reduced motion does the same). @tr false / "none": sayfalar animasyonsuz gelir (azaltılmış hareket de aynısını yapar). */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes. @tr Ek sınıflar. */
  class?: ClassProp;
}

const MM = 96 / 25.4;
const printer = defineIcon("printer", ["M6 9V3h12v6", "M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2", "M6 14h12v7H6z"]);

/** The printable sheet in CSS pixels: width, height and the margin. @tr CSS pikseli olarak yazdırılabilir sayfa: genişlik, yükseklik ve kenar boşluğu. */
export function sheetSize(paper: PaperSize = "a4", orientation: "portrait" | "landscape" = "portrait", margins: PrintMargins = "normal"): { width: number; height: number; margin: number } {
  const [w, hh] = PAPER[paper] ?? PAPER.a4, land = orientation === "landscape";
  return { width: Math.round((land ? hh : w) * MM), height: Math.round((land ? w : hh) * MM), margin: Math.round((PRINT_MARGINS[margins] ?? 20) * MM) };
}

/** `<PrintPreview paper="a4" header={(p, n) => "Invoice 42"}><Invoice /></PrintPreview>` */
export function PrintPreview(props: PrintPreviewProps): Element {
  const L = (): PrintPreviewLabels => props.labels ?? {};
  const [paper, setPaper] = model<PaperSize>(props, "a4", "paper");
  const [orientation, setOrientation] = model<"portrait" | "landscape">(props, "portrait", "orientation");
  const [margins, setMargins] = model<PrintMargins>(props, "normal", "margins");
  const size = computed(() => sheetSize(paper(), orientation(), margins()));
  // the room the header and footer take inside the margin (none when there is no margin)
  const band = computed(() => Math.min(size().margin, 28));
  const inner = computed(() => ({ w: size().width - 2 * size().margin, h: size().height - 2 * size().margin }));
  const pages = signal(1), scale = signal(1), ver = signal(0);

  const flow = h("div", { class: "m-pp-flow", "aria-hidden": "true", style: () => ({ inlineSize: `${inner().w}px` }) }, props.children) as HTMLElement;
  const measure = (): void => { const n = Math.max(1, Math.ceil(((flow.scrollHeight || 0) - 1) / Math.max(1, inner().h)) || 1); if (n !== untrack(pages)) pages.set(n); };
  observeSize(flow, () => { measure(); ver.set(untrack(ver) + 1); });
  effect(() => { inner(); queueMicrotask(measure); });

  const sheet = (i: number, n: number): HTMLElement => {
    const s = size(), m = s.margin, win = inner();
    const copy = flow.cloneNode(true) as HTMLElement;
    copy.classList.remove("m-pp-flow");
    copy.classList.add("m-pp-copy");
    copy.removeAttribute("aria-hidden");
    copy.style.setProperty("inline-size", `${win.w}px`);
    copy.style.setProperty("transform", `translateY(${-i * win.h}px)`);
    const foot = props.footer === false ? null : props.footer ? props.footer(i + 1, n) : `${i + 1} / ${n}`;
    return h("section", { class: "m-pp-sheet", role: "group", "aria-label": L().page?.(i + 1, n) ?? t`Page ${i + 1} of ${n}`, style: { inlineSize: `${s.width}px`, blockSize: `${s.height}px` } },
      props.header && m ? h("div", { class: "m-pp-header", style: { insetInline: `${m}px`, blockSize: `${m}px`, paddingBlockEnd: `${Math.max(0, m - band())}px` } }, props.header(i + 1, n)) : null,
      h("div", { class: "m-pp-window", style: { insetInlineStart: `${m}px`, insetBlockStart: `${m}px`, inlineSize: `${win.w}px`, blockSize: `${win.h}px` } }, copy),
      foot != null && m ? h("div", { class: "m-pp-footer", style: { insetInline: `${m}px`, blockSize: `${m}px`, paddingBlockStart: `${Math.max(0, m - band())}px` } }, foot) : null) as HTMLElement;
  };
  const stack = h("div", { class: "m-pp-pages" }) as HTMLElement;
  // the sheets are drawn again when the page count, the paper or the content's size changes
  effect(() => {
    const n = pages();
    size(); ver();
    untrack(() => {
      const list = Array.from({ length: n }, (_, i) => sheet(i, n));
      stack.replaceChildren(...list);
      if (!still(props.motion)) list.forEach((el, i) => play(el, { opacity: [0, 1], transform: ["translateY(10px)", "translateY(0)"] }, { duration: 260, delay: Math.min(i, 6) * 50, easing: "out" }));
    });
  });

  const stage = h("div", { class: "m-pp-stage" }, h("div", { class: "m-pp-scale", style: () => ({ "--m-pp-scale": String(scale()) }) }, stack), flow) as HTMLElement;
  observeSize(stage, ({ width }) => { const w = untrack(size).width + 32; scale.set(Math.min(1, Math.max(0.2, (width - 16) / w))); });
  effect(() => { const w = size().width + 32; const box = stage.clientWidth || w; scale.set(Math.min(1, Math.max(0.2, (box - 16) / w))); });

  // printing: a constructed stylesheet with the @page rule while the dialog is open (CSP: no inline <style>)
  const print = (): void => {
    if (props.onPrint?.() === false) return;
    const d = globalThis.document as Document & { adoptedStyleSheets?: CSSStyleSheet[] };
    const root = d.documentElement, s = untrack(size);
    let sheetCss: CSSStyleSheet | null = null;
    try {
      sheetCss = new CSSStyleSheet();
      sheetCss.replaceSync(`@page { size: ${Math.round(s.width / MM)}mm ${Math.round(s.height / MM)}mm; margin: 0 }`);
      d.adoptedStyleSheets = [...(d.adoptedStyleSheets ?? []), sheetCss];
    } catch { sheetCss = null; }
    const title = val(props.title), was = d.title;
    if (title) d.title = title;
    root.classList.add("m-pp-printing");
    box.classList.add("m-pp-print");
    let done = false;
    const end = (): void => {
      if (done) return;
      done = true;
      root.classList.remove("m-pp-printing");
      box.classList.remove("m-pp-print");
      if (title) d.title = was;
      if (sheetCss && d.adoptedStyleSheets) d.adoptedStyleSheets = d.adoptedStyleSheets.filter((x) => x !== sheetCss);
      props.onAfterPrint?.();
    };
    const offAfter = on(globalThis.window, "afterprint", () => { offAfter(); end(); });
    try { globalThis.print?.(); } finally { setTimeout(end, 0); }
  };

  const seg = (value: () => string, set: (v: string) => void, label: () => string, options: () => { value: string; label: string }[]): unknown =>
    h(Segmented, { size: "sm" as const, value: live(value), setValue: (v: unknown) => { if (v) set(String(v)); }, "aria-label": label(), options });
  const bar = props.controls === false ? null : h("div", { class: "m-pp-bar" },
    h("div", { class: "m-pp-opts" },
      seg(paper, (v) => setPaper(v as PaperSize), () => L().paper ?? t`Paper`, () => [{ value: "a4", label: "A4" }, { value: "a5", label: "A5" }, { value: "letter", label: "Letter" }, { value: "legal", label: "Legal" }]),
      seg(orientation, (v) => setOrientation(v as "portrait"), () => L().orientation ?? t`Orientation`, () => [{ value: "portrait", label: L().portrait ?? t`Portrait` }, { value: "landscape", label: L().landscape ?? t`Landscape` }]),
      seg(margins, (v) => setMargins(v as PrintMargins), () => L().margins ?? t`Margins`, () => [{ value: "none", label: L().none ?? t`None` }, { value: "narrow", label: L().narrow ?? t`Narrow` }, { value: "normal", label: L().normal ?? t`Normal` }, { value: "wide", label: L().wide ?? t`Wide` }])),
    h("span", { class: "m-pp-count", "aria-live": "polite" }, () => L().pages?.(pages()) ?? (pages() === 1 ? t`1 page` : t`${pages()} pages`)),
    h(Button, { class: "m-pp-print-btn", variant: "primary", icon: printer, onClick: print }, () => L().print ?? t`Print`));
  const box = h("div", { class: () => cx("m-pp", val(props.class)) }, bar, stage) as HTMLElement;
  onCleanup(() => globalThis.document?.documentElement.classList.remove("m-pp-printing"));
  return box;
}
