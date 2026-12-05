// OnboardingChecklist (march/guide): the "Get started" card of a new account: a progress ring with "3 of 5", the steps
// (title, description, an action button wired to a hook, an optional Skip), each ticking with a drawn check when it is
// done. The open step is the first one not finished unless the person opens another (↑ ↓ Home End between steps). It
// folds into a small pill with the progress and opens again, can be dismissed, and at 100% plays a short, quiet burst
// (motion engine, optional) and says the final message. Done ids are the app's (`bind:done`), or its own.
import "./onboarding-checklist.css";
import { signal, computed, effect, untrack, type Signal } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { errorText } from "../../../ui/format.ts";
import { ownIcon, ownPart } from "../../../ui/parts.ts";
import { roving } from "../../../ui/focus.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { play, type Played } from "../../../motion/play.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
// each step's header is a ListRow button (the plain one: titles wrap)
import { PlainListRow } from "../../data/list-row/core.ts";
import { CheckMark } from "../../feedback/check-mark/index.ts";
import { minimize } from "../../../icons/glyphs/minimize.ts";
import { x as xIcon } from "../../../icons/glyphs/x.ts";
import { sparkles } from "../../../icons/glyphs/sparkles.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One step of the checklist. */
export interface ChecklistStep {
  /** Stable id (what `done` and `skipped` hold). */
  id: string;
  /** What to do ("Add your logo"). */
  title: string;
  /** Why or how, shown while the step is open. */
  description?: unknown;
  /** Text of the action button (default "Start"); `false`: no button. */
  action?: string | false | undefined;
  /** Icon of the action button. */
  icon?: IconProp;
  /** Shows a Skip button: a skipped step counts as finished. */
  skippable?: boolean | undefined;
}

/** Own texts; each default is the built-in (translated) text. */
export interface OnboardingChecklistLabels {
  /** The heading (default "Get started"). */
  title?: string | undefined;
  /** "3 of 5". */
  progress?: ((finished: number, total: number) => string) | undefined;
  /** The action button when a step has no `action` text (default "Start"). */
  start?: string | undefined;
  /** "Skip". */
  skip?: string | undefined;
  /** Said for a done / open / skipped step (defaults "Done", "Not done", "Skipped"). */
  done?: string | undefined;
  notDone?: string | undefined;
  skipped?: string | undefined;
  /** The fold button's name (default "Minimize") and the pill's action (default "Show checklist"). */
  collapse?: string | undefined;
  expand?: string | undefined;
  /** The dismiss button's name (default "Dismiss checklist"). */
  dismiss?: string | undefined;
  /** The final message at 100% (default "You're all set!") and its line (default "Every step is done."). */
  complete?: string | undefined;
  completeText?: string | undefined;
}

/** "pop" (default: the card and the pill pop, checks are drawn), "none" / false, or your own `(el, phase) => playback`. */
export type OnboardingChecklistMotion = "pop" | "none" | false | ((el: HTMLElement, phase: "expand" | "collapse" | "complete") => Played | void);

export interface OnboardingChecklistProps {
  /** The steps: `{ id, title, description?, action?, icon?, skippable? }`. @tr Adımlar: `{ id, title, description?, action?, icon?, skippable? }`. */
  steps: MaybeFn<readonly ChecklistStep[]>;
  /** Ids of the done steps (`bind:done`); without it the checklist keeps its own. @tr Biten adımların id'leri (`bind:done`); verilmezse liste kendi tutar. */
  done?: MaybeFn<readonly string[] | undefined>;
  /** Receives the new done ids (the setter half of `bind:done`). @tr Yeni biten id'lerini alır (`bind:done`'ın yazan yarısı). */
  setDone?: ((ids: string[]) => void) | undefined;
  /** Ids of the skipped steps (`bind:skipped`); without it the checklist keeps its own. @tr Atlanan adımların id'leri (`bind:skipped`); verilmezse liste kendi tutar. */
  skipped?: MaybeFn<readonly string[] | undefined>;
  /** Receives the new skipped ids. @tr Yeni atlanan id'lerini alır. */
  setSkipped?: ((ids: string[]) => void) | undefined;
  /** Called by a step's action button; `true` (or a promise of it) marks the step done; a promise shows busy, a rejection its error. @tr Adımın eylem düğmesiyle çağrılır; `true` (ya da onu veren promise) adımı bitti yapar; promise meşgul gösterir, ret hatasını. */
  onAction?: ((step: ChecklistStep) => unknown) | undefined;
  /** Called when a step is skipped. @tr Bir adım atlanınca çağrılır. */
  onSkip?: Handler<[step: ChecklistStep]> | undefined;
  /** Called once when every step is finished. @tr Tüm adımlar bitince bir kez çağrılır. */
  onComplete?: Handler<[]> | undefined;
  /** Shows the dismiss button and is called by it (the checklist then hides). @tr Kapatma düğmesini gösterir ve düğme onu çağırır (liste sonra gizlenir). */
  onDismiss?: Handler<[]> | undefined;
  /** The heading (text or a node; default "Get started"). @tr Başlık (metin ya da düğüm; varsayılan "Get started"). */
  title?: MaybeFn<unknown>;
  /** Folded into the pill (`bind:collapsed`); without it the checklist keeps its own. @tr Hap biçimine katlanmış (`bind:collapsed`); verilmezse liste kendi tutar. */
  collapsed?: MaybeFn<boolean | undefined>;
  /** Receives the new folded state. @tr Yeni katlanma durumunu alır. */
  setCollapsed?: ((collapsed: boolean) => void) | undefined;
  /** Own state: folded at first. @tr Kendi durumu: başta katlanmış. */
  defaultCollapsed?: boolean | undefined;
  /** The fold button (default true). @tr Katlama düğmesi (varsayılan true). */
  collapsible?: boolean | undefined;
  /** Pinned to the bottom end corner of the screen (the card and the pill). @tr Ekranın alt bitiş köşesine iğnelenmiş (kart ve hap). */
  floating?: MaybeFn<boolean | undefined>;
  /** The progress ring: true (default), false. @tr İlerleme halkası: true (varsayılan), false. */
  ring?: boolean | undefined;
  /** The burst at 100%: true (default), false, or your own `(el) => playback` on the ring. @tr %100'deki kutlama: true (varsayılan), false ya da halka üzerinde kendi `(el) => playback` fonksiyonun. */
  celebrate?: boolean | ((el: HTMLElement) => Played | void) | undefined;
  /** What shows at 100% instead of the steps: true (default message), false (the steps stay), or your own node. @tr %100'de adımların yerine gösterilen: true (varsayılan mesaj), false (adımlar kalır) ya da kendi düğümün. */
  finalMessage?: unknown;
  /** Theme colour token of the ring, the checks and the actions (default: the accent). @tr Halkanın, işaretlerin ve eylemlerin tema renk belirteci (varsayılan: vurgu rengi). */
  color?: ColorToken | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: OnboardingChecklistLabels | undefined;
  /** "pop" (default), "none" / false, or `(el, phase) => playback`. @tr "pop" (varsayılan), "none" / false ya da `(el, phase) => playback`. */
  motion?: MaybeFn<OnboardingChecklistMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

// an own list or the app's (bind:x): read, and write through the setter
function ids(value: () => readonly string[] | undefined, set: ((v: string[]) => void) | undefined): { get(): readonly string[]; add(id: string): void } {
  const own: Signal<readonly string[]> = signal([]);
  const get = (): readonly string[] => value() ?? own();
  return { get, add: (id) => { const cur = untrack(get); if (cur.includes(id)) return; const next = [...cur, id]; own.set(next); set?.(next); } };
}

/**
 * `<OnboardingChecklist steps={steps} bind:done={$done} onAction={(s) => router.go(s.id)} onDismiss={hide} />`
 */
export function OnboardingChecklist(props: OnboardingChecklistProps): Element {
  const L = (): OnboardingChecklistLabels => props.labels ?? {};
  const steps = (): readonly ChecklistStep[] => val(props.steps) ?? [];
  const done = ids(() => val(props.done), props.setDone);
  const skipped = ids(() => val(props.skipped), props.setSkipped);
  const isDone = (id: string): boolean => done.get().includes(id);
  const isSkipped = (id: string): boolean => !isDone(id) && skipped.get().includes(id);
  const finished = computed(() => steps().filter((s) => isDone(s.id) || isSkipped(s.id)).length);
  const total = (): number => steps().length;
  const complete = computed(() => total() > 0 && finished() === total());
  const progressText = (): string => L().progress?.(finished(), total()) ?? t`${finished()} of ${total()}`;
  const heading = (): unknown => val(props.title) ?? L().title ?? t`Get started`;
  const motion = (): OnboardingChecklistMotion | undefined => val(props.motion);
  const moves = (): boolean => { const m = motion(); return typeof m !== "function" && !still(m); };

  const ownCollapsed = signal(!!props.defaultCollapsed), gone = signal(false);
  const collapsed = (): boolean => val(props.collapsed) ?? ownCollapsed();
  const base = uid("m-ob");
  // the open step: the one the person opened, else the first not finished ("" = they closed it)
  const picked = signal<string | null>(null);
  const firstOpen = (): string | undefined => steps().find((s) => !isDone(s.id) && !isSkipped(s.id))?.id;
  const openId = (): string | undefined => { const p = picked(); return p === "" ? undefined : p ?? firstOpen(); };
  const busy = signal<string | null>(null), failed = signal<{ id: string; error: unknown } | null>(null);
  let card: HTMLElement | undefined, pill: HTMLElement | undefined, ringEl: HTMLElement | undefined;

  const animateIn = (el: HTMLElement | undefined, phase: "expand" | "collapse"): void => {
    if (!el) return;
    const m = motion();
    if (typeof m === "function") { m(el, phase); return; }
    if (!still(m)) play(el, motionPreset("pop", { scale: 0.92, y: 8 }), { duration: 260, easing: "back" });
  };
  const setCollapsed = (on: boolean): void => {
    if (props.collapsed === undefined) ownCollapsed.set(on);
    props.setCollapsed?.(on);
    queueMicrotask(() => {
      const el = on ? pill : card;
      animateIn(el, on ? "collapse" : "expand");
      // focus follows: to the pill when folded, to the fold button when opened again
      (on ? pill : card?.querySelector<HTMLElement>(".m-ob-fold"))?.focus();
    });
  };

  const runAction = async (s: ChecklistStep): Promise<void> => {
    if (busy.peek()) return;
    failed.set(null);
    busy.set(s.id);
    try {
      const r = await props.onAction?.(s);
      if (r === true) { done.add(s.id); picked.set(null); }
    } catch (error) { failed.set({ id: s.id, error }); }
    finally { busy.set(null); }
  };
  const skip = (s: ChecklistStep): void => { skipped.add(s.id); picked.set(null); props.onSkip?.(s); };

  // 100%: onComplete once per completion, the burst unless it was complete when drawn
  let wasComplete = untrack(complete);
  effect(() => {
    const c = complete();
    untrack(() => {
      if (c && !wasComplete) { props.onComplete?.(); celebrateNow(); }
      wasComplete = c;
    });
  });
  const celebrateNow = (): void => {
    const c = props.celebrate, m = motion();
    if (c === false) return;
    queueMicrotask(() => {
      if (!ringEl) return;
      if (typeof c === "function") { c(ringEl); return; }
      if (typeof m === "function") { m(ringEl, "complete"); return; }
      if (still(m)) return;
      play(ringEl, { transform: ["scale(1)", "scale(1.12)", "scale(1)"] }, { duration: 420, easing: "out" });
      // a few sparks fly out of the ring and fade: quiet, once
      const burst = ringEl.querySelector<HTMLElement>(".m-ob-burst");
      if (!burst) return;
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, d = 26 + (i % 3) * 6;
        const spark = h("span", { class: "m-ob-spark" }) as HTMLElement;
        burst.appendChild(spark);
        void play(spark, [{ transform: "translate(0px, 0px) scale(.4)", opacity: 1 }, { transform: `translate(${(Math.cos(a) * d).toFixed(1)}px, ${(Math.sin(a) * d).toFixed(1)}px) scale(1)`, opacity: 0 }],
          { duration: 640, delay: i * 14, easing: "out", fill: "forwards" }).finished.then(() => spark.remove());
      }
    });
  };

  const ring = (size: number, thickness: number, withText: boolean): unknown => (props.ring === false ? null : h(ProgressRing, {
    size, thickness, value: () => (total() ? (finished() / total()) * 100 : 0), color: props.color ?? "primary", label: () => L().title ?? t`Get started`,
    format: (v: unknown) => (withText ? `${Math.round(v as number)}%` : ""), thresholds: [0, 0],
  }));

  const step = (s: ChecklistStep, i: number): Element => {
    const id = `${base}-${i}`;
    const open = (): boolean => openId() === s.id;
    const state = (): "done" | "skipped" | "todo" => (isDone(s.id) ? "done" : isSkipped(s.id) ? "skipped" : "todo");
    return h("li", { class: () => cx("m-ob-step", `is-${state()}`, open() && "is-open") },
      h(PlainListRow, {
        class: "m-ob-row", id: `${id}-b`, overflow: "wrap", "aria-expanded": () => String(open()), "aria-controls": `${id}-p`,
        onClick: () => picked.set(open() ? "" : s.id),
        lead: h(CheckMark, {
          class: "m-ob-mark", variant: "bare", value: () => (state() === "done" ? true : state() === "skipped" ? "partial" : false),
          icons: { no: () => h("span", { class: "m-ob-circle" }) }, motion: moves() ? "draw" : false,
          labels: () => ({ yes: L().done ?? t`Done`, no: L().notDone ?? t`Not done`, partial: L().skipped ?? t`Skipped` }),
        }),
        title: h("span", { class: "m-ob-title" }, s.title),
      }),
      h("div", { class: "m-ob-panel", id: `${id}-p`, role: "region", "aria-labelledby": `${id}-b`, inert: () => !open() },
        h("div", { class: "m-ob-inner" },
          s.description != null ? h("div", { class: "m-ob-desc" }, s.description) : null,
          () => (state() !== "todo" || (s.action === false && !s.skippable) ? null : untrack(() => h("div", { class: "m-ob-actions" },
            s.action === false ? null : h(Button, { size: "sm", variant: "primary", icon: s.icon, loading: () => busy() === s.id, onClick: () => runAction(s) }, s.action ?? L().start ?? t`Start`),
            s.skippable ? h(Button, { size: "sm", variant: "ghost", disabled: () => busy() === s.id, onClick: () => skip(s) }, L().skip ?? t`Skip`) : null))),
          () => { const f = failed(); return f?.id === s.id ? h("p", { class: "m-ob-error", role: "alert" }, errorText(f.error)) : null; })));
  };

  const final = (): unknown => {
    if (!complete() || props.finalMessage === false) return null;
    return untrack(() => ownPart(props.finalMessage, () => h("div", { class: "m-ob-final" },
      h("span", { class: "m-ob-final-icon", "aria-hidden": "true" }, ownIcon(undefined, sparkles)),
      h("div", null, h("p", { class: "m-ob-final-title" }, L().complete ?? t`You're all set!`), h("p", { class: "m-ob-final-text" }, L().completeText ?? t`Every step is done.`)))));
  };

  const headId = `${base}-h`;
  const showCard = (): unknown => untrack(() => (card = h("section", { class: "m-ob-card", "aria-labelledby": headId },
    h("header", { class: "m-ob-head" },
      ringEl = h("span", { class: "m-ob-ring" }, ring(48, 5, true), h("span", { class: "m-ob-burst", "aria-hidden": "true" })) as HTMLElement,
      h("div", { class: "m-ob-heading" },
        h("h3", { class: "m-ob-name", id: headId }, heading),
        h("p", { class: "m-ob-count", "aria-live": "polite" }, progressText)),
      h("div", { class: "m-ob-tools" },
        props.collapsible === false ? null : h(IconButton, { class: "m-ob-fold", size: "sm", icon: minimize, label: () => L().collapse ?? t`Minimize`, "aria-expanded": "true", onClick: () => setCollapsed(true) }),
        props.onDismiss ? h(IconButton, { class: "m-ob-dismiss", size: "sm", icon: xIcon, label: () => L().dismiss ?? t`Dismiss checklist`, onClick: () => { gone.set(true); props.onDismiss?.(); } }) : null)),
    final,
    () => (complete() && props.finalMessage !== false ? null : untrack(() => h("ol", {
      class: "m-ob-list",
      // ↑ ↓ Home End between the step headers (each stays a Tab stop)
      onKeyDown: (e: KeyboardEvent) => { const rows = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>(".m-ob-row")]; if (rows.includes(e.target as HTMLElement)) roving(e, rows); },
    }, () => { const list = steps(); return untrack(() => list.map(step)); })))) as HTMLElement));
  const showPill = (): unknown => untrack(() => (pill = h(Button, {
    class: "m-ob-pill", variant: "secondary", shape: "pill", "aria-expanded": "false",
    "aria-label": () => `${typeof heading() === "string" ? heading() : L().title ?? t`Get started`}, ${progressText()}. ${L().expand ?? t`Show checklist`}`,
    onClick: () => setCollapsed(false), icon: ring(22, 3, false),
  }, h("span", { class: "m-ob-pill-text" }, heading), h("span", { class: "m-ob-pill-count" }, () => `${finished()}/${total()}`)) as HTMLElement));

  return h("div", {
    class: () => cx("m-ob", val(props.floating) && "m-ob-floating", collapsed() && "is-collapsed", complete() && "is-complete", val(props.class)),
    "data-m-color": colorAttr(props.color), hidden: () => (gone() ? "" : null),
  }, () => (gone() ? null : collapsed() ? showPill() : showCard())) as Element;
}
