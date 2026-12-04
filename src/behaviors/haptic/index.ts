// march/behaviors/haptic — a short vibration for a touch moment, written once: a full swipe that commits, a long press
// that opens a menu, a snap point reached, a pull past its threshold.
//   haptic("light"); haptic("success")                       // fire one
//   <Button use:haptic={"light"}>…</Button>                  // fire on every press (touch / pen)
//   setHapticDriver((kind, pattern) => native.impact(kind))  // a native shell plays its own haptics
//   setHaptics(false)                                        // the user's switch (saved): every haptic off
// navigator.vibrate where the browser has it, a silent no-op elsewhere (desktop, iOS Safari, before the first tap).
// Reduced motion does not silence it: vibration is not visual motion and often replaces a motion cue; the user's own
// switch (setHaptics) does.
import { listen, load, save } from "../../core/util.ts";

export type HapticKind = "selection" | "light" | "medium" | "heavy" | "success" | "warning" | "error";
/** A native shell's player: gets the kind and the vibration pattern March would use (ms on / off / on…). */
export type HapticDriver = (kind: HapticKind, pattern: number | readonly number[]) => void;

/** Vibration patterns per kind (ms on, off, on…): short taps for impacts, rhythms for outcomes. */
export const HAPTIC_PATTERNS: Readonly<Record<HapticKind, number | readonly number[]>> = {
  selection: 6, light: 10, medium: 18, heavy: 30, success: [10, 60, 16], warning: [18, 90, 18], error: [24, 50, 24, 50, 24],
};

const KEY = "march:haptics";
let driver: HapticDriver | null = null;
let enabled: boolean | null = null;

/** Replace the player (a native shell's haptic engine); `null` goes back to navigator.vibrate. */
export function setHapticDriver(fn: HapticDriver | null): void { driver = fn; }
/** The user's switch for every haptic (saved in localStorage). */
export function setHaptics(on: boolean): void { enabled = on; save(KEY, on); }
/** Whether haptics are on (the saved switch; default on). */
export function hapticsEnabled(): boolean { return enabled ??= load<boolean>(KEY, true) !== false; }

type Nav = { vibrate?: (p: number | number[]) => boolean; userActivation?: { hasBeenActive: boolean } };

function fire(kind: HapticKind): boolean {
  if (!hapticsEnabled()) return false;
  const pattern = HAPTIC_PATTERNS[kind] ?? HAPTIC_PATTERNS.light;
  if (driver) { driver(kind, pattern); return true; }
  const nav = globalThis.navigator as Nav | undefined;
  // before the first tap the browser blocks vibrate (and logs it): stay silent instead
  if (typeof nav?.vibrate !== "function" || nav.userActivation?.hasBeenActive === false) return false;
  try { return nav.vibrate(typeof pattern === "number" ? pattern : [...pattern]); } catch { return false; }
}

/**
 * `haptic(kind)` plays one haptic (true when something played). As an action, `use:haptic={"light"}` (called as
 * `haptic(el, kind)`) plays it on every touch / pen press of the element and returns the cleanup.
 */
export function haptic(kind?: HapticKind): boolean;
export function haptic(el: Element, kind?: HapticKind): () => void;
export function haptic(a?: HapticKind | Element, kind?: HapticKind): boolean | (() => void) {
  if (a != null && typeof a === "object") {
    return listen(a, { pointerdown: (e: PointerEvent) => { if (e.pointerType !== "mouse") fire(kind ?? "light"); } });
  }
  return fire(a ?? "light");
}

/** `true` / `undefined` → `fallback`, `false` → none, a kind → that kind: the `haptic` prop of components. */
export const hapticOf = (prop: boolean | HapticKind | undefined, fallback: HapticKind): HapticKind | null =>
  prop === false ? null : prop == null || prop === true ? fallback : prop;
