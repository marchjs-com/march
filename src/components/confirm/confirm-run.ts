// Shared by the confirm components (HoldButton, SlideToConfirm, Popconfirm):
//   confirmRun()            runs the app's `onConfirm` hook and keeps its state: a promise shows busy, then done or
//                           the error; a newer run (or reset) wins over one still pending
//   loadValueEngine()       the motion engine's animateValue, loaded on the first gesture (a page that never presses
//                           one does not download it)
//   doneMark(own, motion)   the check of the done state (CheckMark, or the app's own icon), popping in unless still
import { signal } from "../../core/reactive.ts";
import { h } from "../../dom/h.ts";
import { ownIcon } from "../../ui/parts.ts";
import { still, motionPreset } from "../../motion/engine/parts.ts";
import { play } from "../../motion/play.ts";
import { CheckMark } from "../feedback/check-mark/index.ts";
import { check } from "../../icons/glyphs/check.ts";

/** Where a confirmation is: waiting, running the hook, finished, or the hook failed. */
export type ConfirmState = "idle" | "busy" | "done" | "error";

export interface ConfirmRun {
  /** The current state (reactive). */
  state(): ConfirmState;
  /** The error the hook threw or rejected with (reactive). */
  error(): unknown;
  /** Run the hook: busy while its promise is pending; resolves true when it succeeded and is still the latest run. */
  run(hook?: (() => unknown) | undefined): Promise<boolean>;
  /** Back to idle; a pending run no longer changes the state. */
  reset(): void;
}

export function confirmRun(): ConfirmRun {
  const state = signal<ConfirmState>("idle"), error = signal<unknown>(null);
  let seq = 0;
  return {
    state, error,
    reset: () => { seq++; state.set("idle"); error.set(null); },
    async run(hook) {
      const me = ++seq;
      error.set(null);
      state.set("busy");
      try {
        await hook?.();
        if (me === seq) state.set("done");
        return me === seq;
      } catch (e) {
        if (me === seq) { error.set(e); state.set("error"); }
        return false;
      }
    },
  };
}

type ValueEngine = typeof import("../../motion/engine/value.ts");
let engine: Promise<ValueEngine> | null = null;
/** The engine's value animations, loaded once on first use. */
export const loadValueEngine = (): Promise<ValueEngine> => (engine ??= import("../../motion/engine/value.ts"));

/** The done mark: `own` undefined / true → a CheckMark, false → none, else the app's icon / node; pops in unless `motion` is still or a function. */
export function doneMark(own: unknown, motion: unknown, cls: string): unknown {
  if (own === false || own === null) return null;
  const el = own === undefined || own === true ? h(CheckMark, { value: true, variant: "bare", label: false, class: cls }) : ownIcon(own, check, `m-icon ${cls}`);
  if ((el as Element | null)?.nodeType === 1 && typeof motion !== "function" && !still(motion)) play(el as Element, motionPreset("pop", { scale: 0.4 }), { duration: 320, easing: "back" });
  return el;
}
