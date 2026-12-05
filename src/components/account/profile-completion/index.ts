// ProfileCompletion (march/account): how complete a profile is. A meter (a ProgressRing or a Progress bar) glides to
// the new percent when a step is done; the steps list what is missing, each with its weight ("+20%") and an action (a
// hook: its promise shows a busy button, a rejection its message), done steps ticked (CheckMark). The step that adds
// the most is highlighted as the next best step. At 100% the list folds away under a short, quiet celebration (the
// tick draws itself, the meter pops) and `onComplete` is called once. UI only: the app marks steps done.
import "./profile-completion.css";
import { signal, computed, effect, untrack } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { applyPipe } from "../../../core/pipes.ts";
import { val, cx, uid, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still, motionPreset } from "../../../motion/engine/parts.ts";
import { ProgressRing } from "../../data/progress-ring/index.ts";
import { Progress } from "../../feedback/progress/index.ts";
import { CheckMark, type CheckMarkIcons } from "../../feedback/check-mark/index.ts";
import { Button } from "../../actions/button/index.ts";
import { Badge } from "../../data/badge/index.ts";
import type { IconProp } from "../../../icons/types.ts";
import { hookState } from "../hook-state.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** One step of the profile. */
export interface ProfileStep {
  /** Stable key. */
  id: string;
  /** What to do ("Add a photo"). */
  label: string;
  /** Why or how, a quieter line. */
  hint?: string | undefined;
  /** How much it counts (default 1); the percent is the done weight over the whole. */
  weight?: number | undefined;
  /** Done already. */
  done?: boolean | undefined;
  /** Text of its action button (default "Add"). */
  action?: string | undefined;
  /** An icon on its action button. */
  icon?: IconProp;
}

/** Own texts (each default is the translated built-in). */
export interface ProfileCompletionLabels {
  /** The heading (default "Complete your profile"). */
  title?: string | undefined;
  /** The heading at 100% (default "Your profile is complete"). */
  complete?: string | undefined;
  /** "2 steps left" (`count` is never 0). */
  left?: ((count: number) => string) | undefined;
  /** The next-best-step mark (default "Next best step"). */
  next?: string | undefined;
  /** The default action text (default "Add"). */
  action?: string | undefined;
  /** A step's weight badge (default "+20%"; `percent` is a whole number). */
  weight?: ((percent: number) => string) | undefined;
  /** Spoken state of a done step / an open step (default "Done" / "To do"). */
  done?: string | undefined;
  todo?: string | undefined;
  /** The toggle that shows the folded steps again (default "Show steps" / "Hide steps"). */
  show?: string | undefined;
  hide?: string | undefined;
  /** The meter's name (default "Profile completion"). */
  meter?: string | undefined;
  /** The error when a hook fails without a message. */
  failed?: string | undefined;
}

/** How the list folds at 100% (and the celebration): "slide" (default), "fade", "none" / false, or your own `(list, complete) => playback`. */
export type ProfileCompletionMotion = "slide" | "fade" | "none" | false | ((el: HTMLElement, complete: boolean) => Played | void);

export interface ProfileCompletionProps {
  /** The steps: `{ id, label, hint, weight, done, action, icon }`. @tr Adımlar: `{ id, label, hint, weight, done, action, icon }`. */
  steps: MaybeFn<readonly ProfileStep[]>;
  /** A step's action (hook): its promise shows a busy button, a rejection its message. The app marks the step done. @tr Bir adımın eylemi (kanca): sözü düğmeyi meşgul gösterir, reddedilirse iletisi görünür. Adımı uygulama tamamlandı yapar. */
  onAction?: Handler<[step: ProfileStep]> | undefined;
  /** Called once when the percent reaches 100 (not when it starts there). @tr Yüzde 100'e ulaşınca bir kez çağrılır (başlangıçta 100 ise çağrılmaz). */
  onComplete?: Handler<[]> | undefined;
  /** "ring" (default: a ProgressRing with the percent inside) or "bar" (a Progress bar). @tr "ring" (varsayılan: içinde yüzde olan ProgressRing) ya da "bar" (Progress çubuğu). */
  variant?: MaybeFn<"ring" | "bar" | undefined>;
  /** Show each open step's weight as "+20%" (default true). @tr Her açık adımın ağırlığını "+%20" olarak gösterir (varsayılan true). */
  weights?: MaybeFn<boolean | undefined>;
  /** The step to highlight: an id, `false` for none (default: the open step that adds the most, the first on a tie). @tr Öne çıkarılacak adım: bir id, hiçbiri için `false` (varsayılan: en çok katkı veren açık adım, eşitlikte ilki). */
  next?: MaybeFn<string | false | undefined>;
  /** Fold the list away at 100% (default true); a toggle shows it again. @tr %100'de listeyi katlar (varsayılan true); bir düğme yeniden gösterir. */
  collapse?: boolean | undefined;
  /** A short, quiet celebration at 100% (the tick draws, the meter pops; default true). @tr %100'de kısa, sakin bir kutlama (tik çizilir, ölçer hafifçe büyür; varsayılan true). */
  celebrate?: boolean | undefined;
  /** Hide the steps that are done (default false: they stay, ticked). @tr Tamamlanan adımları gizler (varsayılan false: işaretli olarak kalırlar). */
  hideDone?: MaybeFn<boolean | undefined>;
  /** Draws a step's text yourself: `(step) => node`. @tr Bir adımın metnini kendin çizersin: `(step) => node`. */
  renderStep?: ((step: ProfileStep) => unknown) | undefined;
  /** Own tick / open-step glyphs (CheckMark `icons`: `{ yes, no }`). @tr Kendi tik / açık adım glifleri (CheckMark `icons`: `{ yes, no }`). */
  checkIcons?: CheckMarkIcons | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: ProfileCompletionLabels | undefined;
  /** How the list folds and the celebration plays: "slide" (default), "fade", "none" / false, or `(list, complete) => playback`; off also stops the meter gliding. @tr Listenin katlanışı ve kutlama: "slide" (varsayılan), "fade", "none" / false ya da `(list, complete) => playback`; kapalıyken ölçer de kaymaz. */
  motion?: MaybeFn<ProfileCompletionMotion | undefined>;
  /** Extra classes on the root. @tr Köke eklenen sınıflar. */
  class?: ClassProp;
}

/**
 * Profile completion: `<ProfileCompletion steps={[{ id: "photo", label: "Add a photo", weight: 2, done: !!user.photo },
 * …]} onAction={(s) => open(s.id)} onComplete={() => toast("All set")} />`
 */
export function ProfileCompletion(props: ProfileCompletionProps): Element {
  const L = (): ProfileCompletionLabels => props.labels ?? {};
  const hooks = hookState(() => L().failed ?? t`That did not work. Try again.`);
  const steps = (): readonly ProfileStep[] => val(props.steps) ?? [];
  const weightOf = (s: ProfileStep): number => Math.max(0, s.weight ?? 1);
  const whole = computed(() => steps().reduce((n, s) => n + weightOf(s), 0));
  const percent = computed(() => { const all = whole(); return all ? Math.round((steps().reduce((n, s) => n + (s.done ? weightOf(s) : 0), 0) / all) * 100) : 100; });
  const complete = (): boolean => percent() >= 100;
  const open = computed(() => steps().filter((s) => !s.done));
  const share = (s: ProfileStep): number => { const all = whole(); return all ? Math.round((weightOf(s) / all) * 100) : 0; };
  const nextId = computed((): string | null => {
    const own = val(props.next);
    if (own === false) return null;
    if (own) return open().some((s) => s.id === own) ? own : null;
    let best: ProfileStep | null = null;
    for (const s of open()) if (!best || weightOf(s) > weightOf(best)) best = s;
    return best?.id ?? null;
  });
  const motionOff = (): boolean => still(val(props.motion));
  const titleId = uid("m-completion-title");
  const shown = signal(true); // the list while complete: folded unless the toggle opens it

  // ---- the meter
  const fmt = (x: unknown): string => applyPipe("percent", Number(x) / 100);
  let meterBox: HTMLElement | undefined;
  const meter = (): unknown => (val(props.variant) === "bar"
    ? h(Progress, { class: "m-completion-progress", value: percent, ariaLabel: () => L().meter ?? t`Profile completion`, showValue: (p: number) => fmt(p), smooth: untrack(() => !motionOff()), tone: () => (complete() ? "success" : "primary") })
    : h(ProgressRing, { value: percent, size: 56, thickness: 6, label: computed(() => L().meter ?? t`Profile completion`), format: fmt, animate: () => !motionOff() }));

  // ---- one step
  const stepRow = (s: ProfileStep): unknown => {
    const key = `step:${s.id}`, isNext = (): boolean => nextId() === s.id;
    return h("li", { class: () => cx("m-completion-step", s.done && "is-done", isNext() && "is-next"), "data-step": s.id },
      h(CheckMark, { value: !!s.done, variant: "soft", size: "sm", class: "m-completion-tick", icons: props.checkIcons ?? { no: false }, labels: { yes: L().done ?? t`Done`, no: L().todo ?? t`To do` } }),
      h("div", { class: "m-completion-text" },
        h("span", { class: "m-completion-label" }, props.renderStep ? props.renderStep(s) : s.label),
        s.hint ? h("span", { class: "m-completion-hint" }, s.hint) : null,
        () => (hooks.error(key) ? h("span", { class: "m-completion-error", role: "alert" }, hooks.error(key)) : null)),
      () => (isNext() ? h(Badge, { tone: "primary", class: "m-completion-next" }, L().next ?? t`Next best step`) : null),
      () => (!s.done && val(props.weights) !== false ? h(Badge, { tone: "neutral", class: "m-completion-weight" }, (() => { const p = share(s); return L().weight?.(p) ?? t`+${fmt(p)}`; })()) : null),
      s.done || !props.onAction ? null : h(Button, {
        size: "sm", class: "m-completion-action", variant: () => (isNext() ? "primary" : "secondary"), loading: () => hooks.busy(key), icon: s.icon,
        "aria-label": () => `${s.action ?? L().action ?? t`Add`}: ${s.label}`,
        onClick: () => { void hooks.run(key, () => props.onAction?.(s)); },
      }, s.action ?? L().action ?? t`Add`));
  };

  // ---- fold at 100%, celebrate, onComplete once (not when it starts complete)
  let list: HTMLElement | undefined, tickBox: HTMLElement | undefined, playing: Played | void;
  const fold = (on: boolean): void => {
    const m = untrack(() => val(props.motion)) ?? "slide";
    playing?.cancel?.();
    if (!list) return;
    if (on) list.hidden = false;
    if (still(m)) { list.hidden = !on; return; }
    if (typeof m === "function") { playing = m(list, !on); if (!on) list.hidden = true; return; }
    const [hid, vis] = motionPreset(m === "fade" ? "fade" : "slide", m === "fade" ? {} : { y: -8 });
    playing = play(list, on ? [hid, vis] : [vis, hid], { duration: on ? 240 : 200, easing: on ? "out" : "in", fill: "none" });
    if (!on) { const p = playing, el = list; void p.finished.then(() => { if (p === playing) el.hidden = true; }); }
  };
  const folded = (): boolean => props.collapse !== false && complete() && !shown();
  let was: boolean | null = null;
  effect(() => {
    const done = complete();
    untrack(() => {
      const first = was === null;
      if (done === was) return;
      was = done;
      shown.set(!done || props.collapse === false);
      if (first) { if (list) list.hidden = folded(); return; }
      if (props.collapse !== false) fold(!done);
      if (done) {
        props.onComplete?.();
        if (props.celebrate !== false && !motionOff()) queueMicrotask(celebrate);
      }
    });
  });
  // the celebration: the meter swells a little and the tick beside the heading pops in (quiet, once)
  const celebrate = (): void => {
    if (meterBox) play(meterBox, [{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 420, easing: "out", fill: "none" });
    if (tickBox) { const [from, to] = motionPreset("pop", { scale: 0.4 }); play(tickBox, [from, to], { duration: 360, easing: "back", fill: "none" }); }
  };
  const toggle = (): void => { const on = !untrack(shown); shown.set(on); fold(on); };

  const steps$ = computed(() => (val(props.hideDone) ? steps().filter((s) => !s.done) : steps()));
  return h("section", { class: () => cx("m-completion", complete() && "is-complete", `m-completion-${val(props.variant) ?? "ring"}`, val(props.class)), "aria-labelledby": titleId },
    h("div", { class: "m-completion-head" },
      h("div", { class: "m-completion-meter", ref: (x: HTMLElement) => { meterBox = x; } }, () => meter()),
      h("div", { class: "m-completion-heading" },
        h("h3", { id: titleId, class: "m-completion-title" },
          () => (complete() ? L().complete ?? t`Your profile is complete` : L().title ?? t`Complete your profile`),
          () => (complete() && props.celebrate !== false ? h("span", { class: "m-completion-done", ref: (x: HTMLElement) => { tickBox = x; } },
            h(CheckMark, { variant: "solid", size: "sm", label: false, class: "m-completion-done-mark" })) : null)),
        h("span", { class: "m-completion-sub", "aria-live": "polite" }, () => {
          const n = open().length;
          return n ? L().left?.(n) ?? (n === 1 ? t`1 step left` : t`${n} steps left`) : fmt(100);
        })),
      () => (complete() && props.collapse !== false ? h(Button, { size: "sm", variant: "ghost", class: "m-completion-toggle", "aria-expanded": () => String(shown()), onClick: toggle },
        () => (shown() ? L().hide ?? t`Hide steps` : L().show ?? t`Show steps`)) : null)),
    h("ul", { class: "m-completion-steps", ref: (x: HTMLElement) => { list = x; x.hidden = untrack(folded); } },
      () => { const all = steps$(); return untrack(() => all.map(stepRow)); })) as Element;
}
