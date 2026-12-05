// SlideToConfirm (march/confirm): a track with a thumb you drag to the end to confirm (pay, unlock, end a call, wipe
// a device). The label fades as the thumb moves; let go before the threshold and it springs back; at the end: a
// haptic, a check and the app's `onConfirm` (a promise shows busy, then done or the error). The drag is the drag
// behavior (threshold, pointer capture, Escape cancels, `di` mirrored in RTL); the thumb is a slider for the keyboard
// (arrows / Home / End, Enter at the end) and a screen-reader button confirms in one step.
import "./slide-to-confirm.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, clamp, later, isRtl, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { Played } from "../../../motion/play.ts";
import { draggable, arrowStep } from "../../../behaviors/drag/index.ts";
import { haptic, hapticOf, type HapticKind } from "../../../behaviors/haptic/index.ts";
import { errorText } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { Button } from "../../actions/button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
// the done mark is a CheckMark (doneMark)
import { confirmRun, loadValueEngine, doneMark, type ConfirmState } from "../confirm-run.ts";
import { chevronRight } from "../../../icons/glyphs/chevronRight.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

/** Own texts; each default is the built-in (translated) text. */
export interface SlideToConfirmLabels {
  /** On the track (default "Slide to confirm"); also the thumb's name. */
  label?: string | undefined;
  /** While `onConfirm` runs (default "Working…"). */
  busy?: string | undefined;
  /** After it succeeded (default "Done"). */
  done?: string | undefined;
  /** After it failed (default "Didn't work. Slide to try again"); a function gets the error. */
  error?: string | ((error: unknown) => string) | undefined;
  /** The screen-reader button that confirms in one step (default "Confirm"). */
  button?: string | undefined;
  /** How the thumb's position is said (default "Not confirmed" / "Ready: press Enter"). */
  value?: ((percent: number, ready: boolean) => string) | undefined;
}

/** How the thumb springs back and the check appears: "spring" (default), "none" / false, or your own `(thumb, phase) => playback`. */
export type SlideToConfirmMotion = "spring" | "none" | false | ((thumb: HTMLElement, phase: "release" | "done") => Played | void);

export interface SlideToConfirmProps {
  /** Called when the thumb reaches the end; a returned promise shows busy, then done or its error. @tr Başparmak sona ulaşınca çağrılır; dönen promise önce meşgul, sonra bitti ya da hatası olarak gösterilir. */
  onConfirm?: (() => unknown) | undefined;
  /** Called when the thumb is let go before the threshold, with how far it got (0–1). @tr Başparmak eşikten önce bırakılınca, ne kadar ilerlediğiyle (0–1) çağrılır. */
  onCancel?: Handler<[progress: number]> | undefined;
  /** How far (0–1) the thumb must go to confirm when let go (default 0.9). @tr Bırakıldığında onaylaması için başparmağın gitmesi gereken oran (0–1, varsayılan 0.9). */
  threshold?: MaybeFn<number | undefined>;
  /** Theme colour token of the trail and the done state (default "primary"; "danger" for a wipe). @tr İzin ve bitti durumunun tema renk belirteci (varsayılan "primary"; silme için "danger"). */
  tone?: MaybeFn<ColorToken | undefined>;
  /** sm · md (default) · lg. @tr sm · md (varsayılan) · lg. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** The thumb's icon (default an arrow, mirrored in RTL). @tr Başparmağın ikonu (varsayılan ok, sağdan sola yazıda aynalanır). */
  icon?: IconProp;
  /** The check shown when it is done: true (default), false, or your own icon / node. @tr Bitince gösterilen onay işareti: true (varsayılan), false ya da kendi ikonun / düğümün. */
  doneIcon?: unknown;
  /** Not usable. @tr Kullanılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** ms after success before it slides back to the start (default: stays done). @tr Başarıdan sonra başa dönmeden önceki ms (varsayılan: bitti olarak kalır). */
  resetAfter?: number | undefined;
  /** A value whose change slides the thumb back to the start (`reset={$attempt}`). @tr Değişince başparmağı başa döndüren değer (`reset={$attempt}`). */
  reset?: (() => unknown) | undefined;
  /** The haptic at the end: true (default "success"), false, or a kind. @tr Sondaki titreşim: true (varsayılan "success"), false ya da bir tür. */
  haptic?: boolean | HapticKind | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: SlideToConfirmLabels | undefined;
  /** "spring" (default), "none" / false, or `(thumb, phase) => playback`. @tr "spring" (varsayılan), "none" / false ya da `(thumb, phase) => playback`. */
  motion?: MaybeFn<SlideToConfirmMotion | undefined>;
  /** Extra classes on the track. @tr Raya eklenen sınıflar. */
  class?: ClassProp;
}

/** `<SlideToConfirm tone="danger" labels={{ label: "Slide to wipe the phone" }} onConfirm={() => api.wipe(device)} />` */
export function SlideToConfirm(props: SlideToConfirmProps): Element {
  const job = confirmRun();
  const pos = signal(0), dragging = signal(false);
  const L = (): SlideToConfirmLabels => props.labels ?? {};
  const state = (): ConfirmState => job.state();
  const off = (): boolean => !!val(props.disabled);
  const ready = (): boolean => state() !== "busy" && state() !== "done" && !off();
  const threshold = (): number => clamp(val(props.threshold) ?? 0.9, 0.05, 1);
  const label = (): string => L().label ?? t`Slide to confirm`;
  const errorLabel = (): string => { const e = L().error; return typeof e === "function" ? e(job.error()) : e ?? t`Didn't work. Slide to try again`; };
  const text = (): string => { const s = state(); return s === "busy" ? L().busy ?? t`Working…` : s === "done" ? L().done ?? t`Done` : s === "error" ? errorLabel() : label(); };
  const motion = (): SlideToConfirmMotion | undefined => val(props.motion);
  let root!: HTMLElement, thumb!: HTMLElement;
  let run: { cancel(): unknown } | null = null, from = 0, travel = 1, resetTimer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => { const r = run; run = null; r?.cancel(); };
  onCleanup(() => { stop(); clearTimeout(resetTimer); });

  // the thumb glides to `to`: a spring back to the start, a short ease to the end, or at once
  const glide = (to: number, then?: () => void): void => {
    stop();
    const at = pos.peek(), m = motion();
    if (typeof m === "function") { pos.set(to); m(thumb, to === 0 ? "release" : "done"); then?.(); return; }
    if (at === to || still(m)) { pos.set(to); then?.(); return; }
    void loadValueEngine().then(({ animateValue }) => {
      const me = run = animateValue(at, to, { duration: to === 0 ? 520 : 160, easing: to === 0 ? "spring" : "out", onUpdate: (v: number) => pos.set(clamp(v, 0, 1)) });
      void me.finished.then(() => { if (run === me) { run = null; pos.set(to); then?.(); } }, () => {});
    });
  };
  const back = (cancelled: boolean): void => {
    const got = pos.peek();
    if (cancelled && got > 0) props.onCancel?.(got);
    glide(0);
  };
  const confirm = (): void => {
    if (!ready()) return;
    if (state() === "error") job.reset();
    glide(1, () => {
      const kind = hapticOf(props.haptic, "success");
      if (kind) haptic(kind);
      void job.run(props.onConfirm).then((ok) => {
        if (!ok) { if (job.state() === "error") { if (kind) haptic("error"); glide(0); } return; }
        if (props.resetAfter != null) resetTimer = later(reset, props.resetAfter);
      });
    });
  };
  const reset = (): void => { clearTimeout(resetTimer); job.reset(); glide(0); };
  if (props.reset) {
    let first = true;
    effect(() => { props.reset?.(); if (first) { first = false; return; } untrack(reset); });
  }

  const measure = (): number => {
    const w = root.getBoundingClientRect().width - thumb.getBoundingClientRect().width;
    return w > 0 ? w : 1;
  };
  const thumbIcon = (): unknown => {
    const s = state();
    return untrack(() => (s === "busy" ? h(Spinner, { size: "em", decorative: true }) : s === "done" ? doneMark(props.doneIcon, motion(), "m-slide-check") : ownIcon(props.icon, chevronRight, "m-icon m-slide-arrow")));
  };
  const percent = (): number => Math.round(pos() * 100);
  const valueText = (): string => {
    const s = state();
    if (s !== "idle") return text();
    const ok = pos() >= threshold();
    return L().value?.(percent(), ok) ?? (ok ? t`Ready: press Enter` : t`Not confirmed`);
  };

  thumb = h("span", {
    class: "m-slide-thumb", role: "slider", tabindex: () => (off() ? null : "0"),
    "aria-label": label, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": () => String(percent()), "aria-valuetext": valueText,
    "aria-disabled": () => (ready() ? null : "true"), "aria-orientation": "horizontal",
    onKeyDown: (e: KeyboardEvent) => {
      if (!ready()) return;
      if (e.key === "Enter") { e.preventDefault(); if (pos.peek() >= threshold()) confirm(); return; }
      const step = arrowStep(e, isRtl(root));
      if (!step) return;
      e.preventDefault();
      stop();
      // arrows go a tenth (Shift: all the way); up / down as right / left; Home / End jump
      pos.set(step.home ? 0 : step.end ? 1 : clamp(pos.peek() + (step.dx - step.dy) / 10, 0, 1));
    },
    onBlur: () => { if (ready() && !dragging.peek() && pos.peek() > 0) back(true); },
  }, thumbIcon) as HTMLElement;

  root = h("div", {
    class: () => cx("m-slide", `m-slide-${val(props.size) ?? "md"}`, `is-${state()}`, dragging() && "is-dragging", pos() >= threshold() && "is-ready", off() && "is-disabled", val(props.class)),
    "data-m-color": () => colorAttr(val(props.tone)),
    style: () => ({ "--m-slide-p": pos().toFixed(4) }),
  },
  h("span", { class: "m-slide-trail", "aria-hidden": "true" }),
  h("span", { class: "m-slide-text", "aria-hidden": "true" }, text),
  thumb,
  // one step for screen readers (a slider is hard to drag with one): visible while focused
  h(Button, { class: "m-slide-alt", size: "sm", variant: "ghost", disabled: () => !ready(), onClick: confirm }, () => L().button ?? t`Confirm`),
  h("span", { class: "m-sr-only", "aria-live": "polite", "aria-atomic": "true" }, () => {
    const s = state();
    return s === "idle" ? "" : s === "error" && errorText(job.error()) ? `${errorLabel()}: ${errorText(job.error())}` : text();
  })) as HTMLElement;

  // the drag: the behavior gives `di` along the writing direction (RTL mirrored); Escape cancels it
  draggable(thumb, {
    threshold: 2, disabled: () => !ready(),
    onStart: () => { stop(); if (state() === "error") job.reset(); from = pos.peek(); travel = measure(); dragging.set(true); },
    onMove: (p) => pos.set(clamp(from + p.di / travel, 0, 1)),
    onEnd: (_p, cancelled) => {
      dragging.set(false);
      if (!cancelled && pos.peek() >= threshold()) confirm(); else back(true);
    },
  });
  return root;
}
