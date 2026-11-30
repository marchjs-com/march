// The flat page (motion.flat): its own module, so the many components that only read the reduced-motion preference
// (./prefs.ts, kept as small as it was) do not carry it. While flat, reduced motion is forced on; after, the page gets
// back what it had: the system setting when that matched, else the value the app had forced.
import { signal } from "../../core/reactive.ts";
import { reducedNow, setReducedOverride } from "./prefs.ts";

const flat = signal(false);
let before: boolean | null = null;
const system = (): boolean => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * True while the page is flat (`motion.flat(true)`): no animation, transition or scroll effect runs, and components
 * that pin or swap content as you scroll (scrollytelling, sideways-scrolling panels, marquees, slide decks, a sticky
 * bar that shrinks) lay every state out one after another, in its final look, so all of it is visible and selectable.
 */
export const flatLayout = (): boolean => flat();
/** Untracked read of flat, for hot paths. */
export const flatNow = (): boolean => flat.peek();
/** Turns flat on or off (not saved: a tool sets it for its own canvas): reduced motion while on, `<html data-m-flat>`;
 *  the flat style sheet loads the first time. */
export function setFlat(on: boolean): void {
  if (on === flat.peek()) return;
  if (on) { const r = reducedNow(); before = r === system() ? null : r; }
  flat.set(on);
  setReducedOverride(on ? true : before);
  globalThis.document?.documentElement?.toggleAttribute?.("data-m-flat", on);
  if (on) void import("./flat-sheet.ts").then((m) => m.flatSheet()).catch(() => {});
}
