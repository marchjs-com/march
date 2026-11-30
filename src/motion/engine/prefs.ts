// Reduced-motion preference: the system setting (prefers-reduced-motion, live) and an app/user override.
// No dependencies, so env.ts, config.ts and the clock can all read it without import cycles.
import { signal } from "../../core/reactive.ts";

const mq = typeof globalThis.matchMedia === "function" ? globalThis.matchMedia("(prefers-reduced-motion: reduce)") : null;
const system = signal<boolean>(mq?.matches ?? false);
const override = signal<boolean | null>(null);
// Flat (a design tool's canvas, a print, a screenshot): no motion at all and a static layout, every state visible.
// Set by ./flat.ts (motion.flat), which only pages that turn it on load.
export const flat = signal(false);
mq?.addEventListener?.("change", (e: MediaQueryListEvent) => { system.set(e.matches); mark(); });

/** True when animations should be reduced: flat, else the user/app override if set, else the system preference (live). */
export const reducedMotion = (): boolean => flat() || (override() ?? system());
/** Untracked read for hot paths. */
export const reducedNow = (): boolean => flat.peek() || (override.peek() ?? system.peek());
/**
 * True while the page is flat (`motion.flat(true)`): no animation, transition or scroll effect runs, and components
 * that pin or swap content as you scroll (scrollytelling, sideways-scrolling panels, marquees, slide decks, a sticky
 * bar that shrinks) lay every state out one after another, in its final look, so all of it is visible and selectable.
 */
export const flatLayout = (): boolean => flat();
/** true / false forces reduced motion on or off; null follows the system again. */
export function setReducedOverride(on: boolean | null): void { override.set(on); mark(); }

/** `<html data-m-reduced>` while reduced, `<html data-m-flat>` while flat: generated keyframe CSS and motion.css follow too. */
export function mark(): void {
  const root = globalThis.document?.documentElement;
  if (!root?.toggleAttribute) return;
  root.toggleAttribute("data-m-reduced", reducedNow());
  root.toggleAttribute("data-m-flat", flat.peek());
}
mark();
