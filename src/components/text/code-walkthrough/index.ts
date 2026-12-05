// CodeWalkthrough (march/text): a step-by-step code tour. The code stays in view (CodeView, sticky beside the notes, or
// on top on narrow screens) and the notes scroll; as each note reaches the middle of the screen its lines light up in
// the code and the rest dims, the code scrolls to them, and the head says "Step 2 of 5". Prev / next buttons and a
// press on a note move too; `bind:step` controls it from outside. CodeView draws the code (as text, never HTML).
import "./code-walkthrough.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, clamp, cx, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { glyph } from "../../../ui/util.ts";
import { whenVisible, whenMedia, scrollIntoArea } from "../../../ui/observe.ts";
import { still } from "../../../motion/engine/parts.ts";
import { play } from "../../../motion/play.ts";
import { CodeView } from "../../typography/code-view/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { chevronUp } from "../../../icons/glyphs/chevronUp.ts";
import { chevronDown } from "../../../icons/glyphs/chevronDown.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One step: the lines it is about ("3-5, 9", a number or a list) and its note. */
export interface CodeStep {
  /** Lines to light up (1-based): "3-5, 9", 4, or [3, 4, 5]; none: the whole code. */
  lines?: string | number | readonly number[] | undefined;
  /** The step's heading. */
  title?: string | undefined;
  /** The note: text or nodes. */
  body?: unknown;
}

/** Own texts. */
export interface CodeWalkthroughLabels {
  /** "Step 2 of 5" (a function gets the step number and the count). */
  step?: string | ((n: number, total: number) => string) | undefined;
  /** The previous button (default "Previous step"). */
  prev?: string | undefined;
  /** The next button (default "Next step"). */
  next?: string | undefined;
}

export interface CodeWalkthroughProps {
  /** The code. @tr Kod. */
  code: MaybeFn<string>;
  /** The language (CodeView's colours). @tr Dil (CodeView'in renkleri). */
  lang?: string | undefined;
  /** The steps, in order. @tr Adımlar, sırasıyla. */
  steps: MaybeFn<readonly CodeStep[]>;
  /** The active step (0-based); with `setStep` (`bind:step`) it is controlled. @tr Etkin adım (0'dan başlar); `setStep` ile (`bind:step`) denetimli olur. */
  step?: MaybeFn<number | undefined>;
  /** Writes the step back (`bind:step`). @tr Adımı geri yazar (`bind:step`). */
  setStep?: ((i: number) => void) | undefined;
  /** Called when the active step changes. @tr Etkin adım değişince çağrılır. */
  onStepChange?: Handler<[step: number]> | undefined;
  /** "split" (default: code beside the notes), "stacked" (code on top), "auto" (split from `splitFrom` px). @tr "split" (varsayılan: kod notların yanında), "stacked" (kod üstte), "auto" (`splitFrom` px'ten itibaren split). */
  layout?: MaybeFn<"split" | "stacked" | "auto" | undefined>;
  /** Width where "auto" turns to split, px (default 860). @tr "auto"nun split'e geçtiği genişlik, px (varsayılan 860). */
  splitFrom?: number | undefined;
  /** Dim the lines a step is not about (default true). @tr Adımın ilgilenmediği satırları soluklaştır (varsayılan true). */
  dim?: MaybeFn<boolean | undefined>;
  /** Line numbers (default true). @tr Satır numaraları (varsayılan true). */
  lineNumbers?: boolean | undefined;
  /** Follow the scroll: the note in the middle of the screen becomes active (default true). @tr Kaydırmayı izle: ekranın ortasındaki not etkin olur (varsayılan true). */
  scrollSync?: boolean | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: CodeWalkthroughLabels | undefined;
  /** false (or reduced motion): no fades or smooth scrolling. @tr false (ya da azaltılmış hareket): soluklaşma ve yumuşak kaydırma yok. */
  motion?: MaybeFn<boolean | "none" | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/** The 1-based line numbers of "3-5, 9" (or a number, or a list). */
export function parseLines(v: CodeStep["lines"]): Set<number> {
  const out = new Set<number>();
  if (v == null) return out;
  if (typeof v === "number") { out.add(v); return out; }
  if (Array.isArray(v)) { for (const n of v) out.add(n); return out; }
  for (const part of String(v).split(",")) {
    const m = /^\s*(\d+)\s*(?:-\s*(\d+))?\s*$/.exec(part);
    if (!m) continue;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i);
  }
  return out;
}

/** `<CodeWalkthrough code={src} lang="tsx" steps={[{ lines: "1-3", title: "Import", body: "…" }]} />` — code and notes, in step. */
export function CodeWalkthrough(props: CodeWalkthroughProps): Element {
  const steps = (): readonly CodeStep[] => val(props.steps) ?? [];
  const own = signal(0);
  const active = (): number => { const n = steps().length; const v = props.setStep ? val(props.step) ?? 0 : own(); return clamp(v, 0, n - 1); };
  if (!props.setStep && props.step !== undefined) effect(() => { const v = val(props.step) ?? 0; untrack(() => own.set(v)); });
  const set = (i: number): void => {
    const n = untrack(steps).length;
    const v = clamp(i, 0, n - 1);
    if (v === untrack(active)) return;
    if (props.setStep) props.setStep(v); else own.set(v);
    props.onStepChange?.(v);
  };
  const wide = props.splitFrom != null || val(props.layout) === "auto" ? whenMedia(`(min-width: ${props.splitFrom ?? 860}px)`) : () => true;
  const layout = (): "split" | "stacked" => { const l = val(props.layout) ?? "split"; return l === "auto" ? (wide() ? "split" : "stacked") : l; };
  const smooth = (): boolean => !untrack(() => still(props.motion));
  const L = props.labels ?? {};
  const stepText = (n: number, total: number): string => (typeof L.step === "function" ? L.step(n, total) : L.step ?? t`Step ${n} of ${total}`);

  let codeEl!: HTMLElement, headTitle!: HTMLElement;
  const stepEls: HTMLElement[] = [];
  const focus = computed(() => parseLines(steps()[active()]?.lines));

  // light up the step's lines in CodeView's rendering (and bring the first one into view)
  effect(() => {
    const lines = focus(), dim = val(props.dim) !== false;
    val(props.code);
    untrack(() => queueMicrotask(() => {
      if (!codeEl) return;
      const rows = Array.from(codeEl.querySelectorAll<HTMLElement>(".m-code-line"));
      rows.forEach((r, i) => { r.classList.toggle("is-focus", lines.has(i + 1)); });
      codeEl.classList.toggle("is-dimming", dim && lines.size > 0);
      const first = rows.find((_, i) => lines.has(i + 1));
      scrollIntoArea(first, codeEl.querySelector<HTMLElement>(".m-code-pre"), { smooth: smooth(), margin: 24 });
    }));
  });
  // the head's title changes with a small fade
  let firstHead = true;
  effect(() => {
    active();
    untrack(() => { if (firstHead) { firstHead = false; return; } if (headTitle && smooth()) play(headTitle, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(0px)" }], { duration: 260, easing: "expo", fill: "none" }); });
  });

  const go = (i: number): void => {
    set(i);
    const el = stepEls[untrack(active)];
    el?.scrollIntoView?.({ block: "center", behavior: smooth() ? "smooth" : "auto" });
  };

  const head = h("div", { class: "m-walk-head" },
    h("div", { class: "m-walk-where" },
      h("span", { class: "m-walk-count" }, () => stepText(active() + 1, steps().length)),
      h("span", { class: "m-walk-title", ref: (x: HTMLElement) => { headTitle = x; } }, () => steps()[active()]?.title ?? "")),
    h("div", { class: "m-walk-nav" },
      h(IconButton, { icon: glyph(chevronUp), size: "sm", label: L.prev ?? t`Previous step`, disabled: () => active() <= 0, onClick: () => go(untrack(active) - 1) }),
      h(IconButton, { icon: glyph(chevronDown), size: "sm", label: L.next ?? t`Next step`, disabled: () => active() >= steps().length - 1, onClick: () => go(untrack(active) + 1) })));

  const list = h("ol", { class: "m-walk-steps" }, () => steps().map((s, i) => h("li", {
    class: () => cx("m-walk-step", active() === i && "is-active"),
    "aria-current": () => (active() === i ? "step" : null),
    tabindex: "0",
    ref: (x: HTMLElement) => {
      stepEls[i] = x;
      // the note that crosses the middle of the screen becomes active
      if (props.scrollSync !== false && typeof globalThis.IntersectionObserver === "function") whenVisible(x, (v) => { if (v) set(i); }, { rootMargin: "-45% 0px -50% 0px" });
    },
    onClick: () => set(i), onFocusIn: () => set(i),
  },
  h("span", { class: "m-walk-num", "aria-hidden": "true" }, String(i + 1)),
  h("div", { class: "m-walk-note" },
    s.title ? h("h3", { class: "m-walk-step-title" }, s.title) : null,
    s.body != null ? h("div", { class: "m-walk-body" }, s.body) : null))));

  return h("div", { class: () => cx("m-walk", `m-walk-${layout()}`, val(props.class)) },
    h("div", { class: "m-walk-code", ref: (x: HTMLElement) => { codeEl = x; } },
      head,
      h(CodeView, { code: () => String(val(props.code) ?? ""), ...(props.lang ? { lang: props.lang } : {}), lineNumbers: props.lineNumbers !== false, wrapButton: false, langLabel: false })),
    list,
    h("div", { class: "m-sr-only", role: "status", "aria-live": "polite" }, () => `${stepText(active() + 1, steps().length)}: ${steps()[active()]?.title ?? ""}`)) as HTMLElement;
}
