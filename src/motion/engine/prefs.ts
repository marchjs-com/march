// Reduced-motion preference: the system setting (prefers-reduced-motion, live) and an app/user override.
// No dependencies, so env.ts, config.ts and the clock can all read it without import cycles.
import { signal } from "../../core/reactive.ts";

const mq = typeof globalThis.matchMedia === "function" ? globalThis.matchMedia("(prefers-reduced-motion: reduce)") : null;
const system = signal<boolean>(mq?.matches ?? false);
const override = signal<boolean | null>(null);
// Flat (a design tool's canvas, a print, a screenshot): no motion at all and a static layout, every state visible.
const flat = signal(false);
mq?.addEventListener?.("change", (e: MediaQueryListEvent) => { system.set(e.matches); mark(); });

/** True when animations should be reduced: flat, else the user/app override if set, else the system preference (live). */
export const reducedMotion = (): boolean => { if (flat()) return true; const o = override(); return o ?? system(); };
/** Untracked read for hot paths. */
export const reducedNow = (): boolean => flat.peek() || (override.peek() ?? system.peek());
/**
 * True while the page is flat (`motion.flat(true)`): no animation, transition or scroll effect runs, and components
 * that pin or swap content as you scroll (scrollytelling, sideways-scrolling panels, marquees, slide decks, a sticky
 * bar that shrinks) lay every state out one after another, in its final look, so all of it is visible and selectable.
 */
export const flatLayout = (): boolean => flat();
export const flatNow = (): boolean => flat.peek();
/** Turns flat on or off (not saved: a tool sets it for its own canvas). */
export function setFlat(on: boolean): void { flat.set(on); if (on) flatSheet(); mark(); }
// While flat nothing moves on the page: transitions and CSS animations end at once (their final look), smooth
// scrolling is off. One constructed sheet under `:root[data-m-flat]` (no <style>: CSP-safe), added once.
const FLAT_CSS = ":root[data-m-flat], :root[data-m-flat] *, :root[data-m-flat] *::before, :root[data-m-flat] *::after { transition: none !important; animation-duration: 0s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important; scroll-behavior: auto !important; }";
let sheetDone = false;
function flatSheet(): void {
  const d = globalThis.document as (Document & { adoptedStyleSheets?: CSSStyleSheet[] }) | undefined;
  if (sheetDone || !d?.adoptedStyleSheets || typeof CSSStyleSheet !== "function") return;
  sheetDone = true;
  try { const sh = new CSSStyleSheet(); sh.replaceSync(FLAT_CSS); d.adoptedStyleSheets = [...d.adoptedStyleSheets, sh]; } catch { /* an old browser */ }
}
/** true / false forces reduced motion on or off; null follows the system again. */
export function setReducedOverride(on: boolean | null): void { override.set(on); mark(); }

/** `<html data-m-reduced>` while reduced: generated keyframe CSS and motion.css follow the user setting too. */
function mark(): void {
  const root = globalThis.document?.documentElement;
  if (!root?.setAttribute) return;
  if (reducedNow()) root.setAttribute("data-m-reduced", ""); else root.removeAttribute("data-m-reduced");
  if (flat.peek()) root.setAttribute("data-m-flat", ""); else root.removeAttribute("data-m-flat");
}
mark();
