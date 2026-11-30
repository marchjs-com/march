// The flat page (motion.flat): its own module, so the many components that only read the reduced-motion preference
// (./prefs.ts, which holds the signal: flat reduces motion too) do not carry it.
import { flat, mark } from "./prefs.ts";

/**
 * True while the page is flat (`motion.flat(true)`): no animation, transition or scroll effect runs, and components
 * that pin or swap content as you scroll (scrollytelling, sideways-scrolling panels, marquees, slide decks, a sticky
 * bar that shrinks) lay every state out one after another, in its final look, so all of it is visible and selectable.
 */
export const flatLayout = (): boolean => flat();
/** Untracked read of flat, for hot paths. */
export const flatNow = (): boolean => flat.peek();
/** Turns flat on or off (not saved: a tool sets it for its own canvas): `<html data-m-flat>` while on; the flat style
 *  sheet loads the first time. */
export function setFlat(on: boolean): void {
  flat.set(on); mark();
  globalThis.document?.documentElement?.toggleAttribute?.("data-m-flat", on);
  if (on) void import("./flat-sheet.ts").then((m) => m.flatSheet()).catch(() => {});
}
