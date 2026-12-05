// HoldButton (march/confirm): press and hold to confirm something that cannot be undone (delete, publish, send).
// While it is held a fill sweeps across the button (or a ring fills around an icon button) and the label says "Keep
// holding…"; letting go early springs the fill back and says how it works. At the end: a haptic, a check, then the
// app's `onConfirm` (a promise shows busy, then done or the error). Space / Enter held from the keyboard do the same.
// The sweep is information, not decoration: it plays on the motion engine as `essential`, so reduced motion still
// shows the progress; the spring back and the check's pop follow `motion` and reduced motion.
import "./hold-button.css";
import { signal, effect, untrack, onCleanup } from "../../../core/reactive.ts";
import { h } from "../../../dom/h.ts";
import { t, messages } from "../../../core/i18n.ts";
import { val, cx, uid, later, type MaybeFn, type ClassProp, type Handler } from "../../../core/util.ts";
import { colorAttr, type ColorToken } from "../../../theme/colors.ts";
import { still } from "../../../motion/engine/parts.ts";
import type { Played } from "../../../motion/play.ts";
import { haptic, hapticOf, type HapticKind } from "../../../behaviors/haptic/index.ts";
import { errorText } from "../../../ui/format.ts";
import { ownIcon } from "../../../ui/parts.ts";
import { isActivateKey } from "../../../ui/behave.ts";
import { Button } from "../../actions/button/index.ts";
import { IconButton } from "../../actions/icon-button/index.ts";
import { Spinner } from "../../feedback/spinner/index.ts";
// the done mark is a CheckMark (doneMark), busy in the ring look a Spinner
import { confirmRun, loadValueEngine, doneMark, type ConfirmState } from "../confirm-run.ts";
import { check } from "../../../icons/glyphs/check.ts";
import type { IconProp } from "../../../icons/types.ts";
import tr from "./tr.ts";

messages("tr", tr);

export type { ConfirmState } from "../confirm-run.ts";

/** Own texts; each default is the built-in (translated) text. */
export interface HoldButtonLabels {
  /** The label (default "Hold to confirm"); children win in the fill look. */
  label?: string | undefined;
  /** While held (default "Keep holding…"). */
  holding?: string | undefined;
  /** After a short press, and the description screen readers hear (default "Press and hold to confirm"). */
  hint?: string | undefined;
  /** While `onConfirm` runs (default "Working…"). */
  busy?: string | undefined;
  /** After it succeeded (default "Done"). */
  done?: string | undefined;
  /** After it failed (default "Didn't work. Hold to try again"); a function gets the error. */
  error?: string | ((error: unknown) => string) | undefined;
}

/** What moves besides the progress: "spring" (default: the fill springs back, the check pops), "none" / false, or your own `(el, phase) => playback`. */
export type HoldButtonMotion = "spring" | "none" | false | ((el: HTMLElement, phase: "release" | "done") => Played | void);

export interface HoldButtonProps {
  /** Called when the hold is complete; a returned promise shows busy, then done or its error. @tr Basılı tutma tamamlanınca çağrılır; dönen promise önce meşgul, sonra bitti ya da hatası olarak gösterilir. */
  onConfirm?: (() => unknown) | undefined;
  /** Called when the button is let go too early, with how far it got (0–1). @tr Düğme erken bırakılınca, ne kadar ilerlediğiyle (0–1) çağrılır. */
  onCancel?: Handler<[progress: number]> | undefined;
  /** How long to hold, in ms (default 1200). @tr Ne kadar basılı tutulacağı, ms (varsayılan 1200). */
  duration?: MaybeFn<number | undefined>;
  /** Theme colour token of the fill and the done state: "danger" for a delete (default "primary"). @tr Dolgunun ve bitti durumunun tema renk belirteci: silme için "danger" (varsayılan "primary"). */
  tone?: MaybeFn<ColorToken | undefined>;
  /** "fill" (default: a button the fill sweeps across) or "ring" (a round icon button with a ring that fills). @tr "fill" (varsayılan: dolgunun üzerinden geçtiği düğme) ya da "ring" (halkası dolan yuvarlak ikon düğmesi). */
  variant?: "fill" | "ring" | undefined;
  /** sm · md (default) · lg. @tr sm · md (varsayılan) · lg. */
  size?: MaybeFn<"sm" | "md" | "lg" | undefined>;
  /** Icon before the label (the ring look's only content; default ✓ there). @tr Etiketten önceki ikon (halka görünümünün tek içeriği; orada varsayılan ✓). */
  icon?: IconProp;
  /** The check shown when it is done: true (default), false, or your own icon / node. @tr Bitince gösterilen onay işareti: true (varsayılan), false ya da kendi ikonun / düğümün. */
  doneIcon?: unknown;
  /** Not usable. @tr Kullanılamaz. */
  disabled?: MaybeFn<boolean | undefined>;
  /** ms after success before it is ready again (default 2000); false keeps the done state. @tr Başarıdan sonra yeniden hazır olana kadar geçen ms (varsayılan 2000); false bitti durumunda bırakır. */
  resetAfter?: number | false | undefined;
  /** A value whose change puts the button back to its start (`reset={$attempt}`). @tr Değişince düğmeyi başlangıcına döndüren değer (`reset={$attempt}`). */
  reset?: (() => unknown) | undefined;
  /** The haptic at the end: true (default "success"), false, or a kind. @tr Sondaki titreşim: true (varsayılan "success"), false ya da bir tür. */
  haptic?: boolean | HapticKind | undefined;
  /** Own texts. @tr Kendi metinlerin. */
  labels?: HoldButtonLabels | undefined;
  /** What moves besides the progress: "spring" (default), "none" / false, or `(el, phase) => playback`. @tr İlerleme dışında ne hareket eder: "spring" (varsayılan), "none" / false ya da `(el, phase) => playback`. */
  motion?: MaybeFn<HoldButtonMotion | undefined>;
  /** Extra classes on the button. @tr Düğmeye eklenen sınıflar. */
  class?: ClassProp;
  /** The label in the fill look (a node or text). @tr Dolgu görünümünde etiket (düğüm ya da metin). */
  children?: unknown;
}

/**
 * Press and hold to confirm: `<HoldButton tone="danger" icon="lucide:trash-2" onConfirm={() => api.remove(id)}>Hold to
 * delete</HoldButton>`, `<HoldButton variant="ring" icon="lucide:send" labels={{ label: "Hold to send" }} onConfirm={send} />`
 */
export function HoldButton(props: HoldButtonProps): Element {
  const job = confirmRun();
  const progress = signal(0), held = signal(false), hint = signal(false);
  const L = (): HoldButtonLabels => props.labels ?? {};
  const state = (): ConfirmState => job.state();
  const off = (): boolean => !!val(props.disabled);
  const label = (): string => L().label ?? t`Hold to confirm`;
  const hintText = (): string => L().hint ?? t`Press and hold to confirm`;
  const errorLabel = (): string => { const e = L().error; return typeof e === "function" ? e(job.error()) : e ?? t`Didn't work. Hold to try again`; };
  // what the button says instead of its label: the state, then holding, then the hint after a short press
  const status = (): string | null => {
    const s = state();
    if (s === "busy") return L().busy ?? t`Working…`;
    if (s === "done") return L().done ?? t`Done`;
    if (s === "error") return errorLabel();
    if (held()) return L().holding ?? t`Keep holding…`;
    return hint() ? hintText() : null;
  };
  const motion = (): HoldButtonMotion | undefined => val(props.motion);
  let root!: HTMLElement;
  let run: { cancel(): unknown } | null = null, holding = false;
  let hintTimer: ReturnType<typeof setTimeout> | undefined, resetTimer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => { const r = run; run = null; r?.cancel(); };
  onCleanup(() => { stop(); clearTimeout(hintTimer); clearTimeout(resetTimer); });

  // the progress glides back to 0: a spring on the engine, or at once
  const settle = (): void => {
    stop();
    const from = progress.peek(), m = motion();
    if (typeof m === "function") { progress.set(0); m(root, "release"); return; }
    if (from <= 0 || still(m)) { progress.set(0); return; }
    void loadValueEngine().then(({ animateValue }) => {
      if (holding) return;
      run = animateValue(from, 0, { duration: 420, easing: "spring", onUpdate: (v: number) => progress.set(Math.max(0, v)) });
    });
  };
  const reset = (): void => { clearTimeout(resetTimer); job.reset(); settle(); };

  const start = (): void => {
    const s = state();
    if (off() || holding || s === "busy" || s === "done") return;
    if (s === "error") job.reset();
    holding = true; held.set(true); hint.set(false); clearTimeout(hintTimer);
    stop();
    const from = progress.peek(), ms = Math.max(1, (val(props.duration) ?? 1200) * (1 - from));
    void loadValueEngine().then(({ animateValue }) => {
      if (!holding) return;
      // essential: reduced motion still shows the progress (it says how long is left)
      const me = run = animateValue(from, 1, { duration: ms, easing: "linear", essential: true, onUpdate: (v: number) => progress.set(v) });
      void me.finished.then(() => { if (run === me && holding && progress.peek() >= 0.999) void complete(); }, () => {});
    });
  };
  const release = (): void => {
    if (!holding) return;
    holding = false; held.set(false);
    const got = progress.peek();
    if (got >= 0.999) return;
    hint.set(true);
    hintTimer = later(() => hint.set(false), 1800);
    props.onCancel?.(got);
    settle();
  };
  const complete = async (): Promise<void> => {
    holding = false; held.set(false); run = null; progress.set(1);
    const kind = hapticOf(props.haptic, "success");
    if (kind) haptic(kind);
    const m = motion();
    if (typeof m === "function") m(root, "done");
    const ok = await job.run(props.onConfirm);
    if (!ok) { if (job.state() === "error") { if (kind) haptic("error"); settle(); } return; }
    const after = props.resetAfter ?? 2000;
    if (after !== false) resetTimer = later(reset, after);
  };

  // `reset={$key}`: a change of the value puts the button back
  if (props.reset) {
    let first = true;
    effect(() => { props.reset?.(); if (first) { first = false; return; } untrack(reset); });
  }

  const iconPart = (): unknown => {
    const s = state();
    return untrack(() => (s === "done" ? doneMark(props.doneIcon, motion(), "m-hold-check") : props.variant === "ring" && s === "busy" ? h(Spinner, { size: "em", decorative: true }) : ownIcon(props.icon ?? (props.variant === "ring" ? undefined : null), check)));
  };
  const hintId = uid("m-hold-hint");
  const events = {
    "aria-describedby": hintId,
    onPointerDown: (e: PointerEvent) => { if (e.pointerType === "mouse" && e.button !== 0) return; start(); },
    onPointerUp: release, onPointerLeave: release, onPointerCancel: release,
    // a long touch must not open the page's context menu
    onContextMenu: (e: Event) => e.preventDefault(),
    onKeyDown: (e: KeyboardEvent) => { if (!isActivateKey(e)) return; e.preventDefault(); if (!e.repeat) start(); },
    onKeyUp: (e: KeyboardEvent) => { if (!isActivateKey(e)) return; e.preventDefault(); release(); },
    onBlur: release,
    "data-m-color": () => colorAttr(val(props.tone)),
  };
  const cls = (): string => cx("m-hold", `m-hold-${props.variant ?? "fill"}`, held() && "is-holding", `is-${state()}`, val(props.class));
  const said = h("span", { class: "m-sr-only", "aria-live": "polite", "aria-atomic": "true" }, () => {
    const s = state();
    return s === "error" ? `${errorLabel()}${errorText(job.error()) ? `: ${errorText(job.error())}` : ""}` : s === "idle" && !held() && !hint() ? "" : status() ?? "";
  });
  const desc = h("span", { class: "m-sr-only", id: hintId }, hintText);

  if (props.variant === "ring") {
    const size = (): "sm" | "md" | "lg" => val(props.size) ?? "md";
    root = h(IconButton, {
      ...events, class: cls, shape: "round", size, label: () => status() ?? label(), title: false, icon: iconPart,
      disabled: () => off() || state() === "busy",
    }, h("svg", { class: "m-hold-ring-svg", viewBox: "0 0 40 40", "aria-hidden": "true", focusable: "false" },
      h("circle", { class: "m-hold-track", cx: 20, cy: 20, r: 18, pathLength: 1 }),
      h("circle", { class: "m-hold-arc", cx: 20, cy: 20, r: 18, pathLength: 1, transform: "rotate(-90 20 20)", "stroke-dasharray": () => `${progress().toFixed(4)} 1` }))) as HTMLElement;
  } else {
    const own = props.children;
    root = h(Button, {
      ...events, class: cls, variant: "secondary", size: () => val(props.size), icon: iconPart, disabled: off, loading: () => state() === "busy",
    },
    h("span", { class: "m-hold-sweep", "aria-hidden": "true", style: () => ({ transform: `scaleX(${progress().toFixed(4)})` }) }),
    h("span", { class: "m-hold-text" }, () => status() ?? (own ?? label()))) as HTMLElement;
  }
  return h("span", { class: "m-hold-wrap" }, root, said, desc) as Element;
}
