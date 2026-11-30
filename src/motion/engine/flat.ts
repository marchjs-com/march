// Turning the flat page on and off (motion.flat): its own module, so the many components that only read the
// preference (./prefs.ts) do not carry it.
import { flat, mark } from "./prefs.ts";

/** Untracked read of flat, for hot paths. */
export const flatNow = (): boolean => flat.peek();
/** Turns flat on or off (not saved: a tool sets it for its own canvas); the flat style sheet loads the first time. */
export function setFlat(on: boolean): void { flat.set(on); mark(); if (on) void import("./flat-sheet.ts").then((m) => m.flatSheet()).catch(() => {}); }
