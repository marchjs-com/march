// Shared parts of the privacy components (DataExportRequest, DeleteAccount, AgeGate, TermsAccept), written once:
//   task()                       runs an app hook: busy while its promise runs, the error text when it fails
//   nowMs(props.now) / msOf(x)   the injected clock (tests pass a fixed Date) and a moment as epoch ms
//   daysLeft(until, now)         whole days left, rounded up (0 once the moment has come)
//   dayText(ms, now)             "4 Jan" (the year only when it is not the current one), in the app locale
//   swapIn(el, props.motion)     the entrance of a new state on the motion engine (off with false / "none" / reduced motion)
import { signal, untrack, type Signal } from "../../core/reactive.ts";
import { locale } from "../../core/i18n.ts";
import { dateFormat, utcDate, isoOf } from "../../core/date.ts";
import { errorText } from "../../ui/format.ts";
import { val, type MaybeFn } from "../../core/util.ts";
import { play, type Played } from "../../motion/play.ts";
import { still, motionPreset } from "../../motion/engine/parts.ts";

/** The clock of a component: `() => Date | epoch ms` (default the real time). Tests and demos pass a fixed date. */
export type Clock = () => Date | number;
/** A moment: a Date, epoch ms or an ISO text. */
export type When = Date | number | string;
/** How a new state comes in: "rise" (default), "fade", "none" / false, or your own `(el, state) => playback`. */
export type PrivacyMotion = "rise" | "fade" | "none" | false | ((el: HTMLElement, state: string) => Played | void);

export const DAY_MS = 864e5;

/** The time of the injected clock (or the real time) as epoch ms. */
export const nowMs = (clock?: Clock | undefined): number => { const n = clock ? clock() : Date.now(); return n instanceof Date ? n.getTime() : n; };

/** A moment as epoch ms (NaN when there is none or it cannot be read). */
export const msOf = (w: When | null | undefined): number => (w == null || w === "" ? NaN : w instanceof Date ? w.getTime() : typeof w === "number" ? w : Date.parse(w));

/** Whole days until `until`, rounded up; 0 once it has come. */
export const daysLeft = (until: number, now: number): number => Math.max(0, Math.ceil((until - now) / DAY_MS));

/** A short date in the app locale ("4 Jan"); the year is added when it differs from `now`'s. */
export function dayText(ms: number, now?: number, loc: string = locale()): string {
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms);
  const year = now == null || d.getFullYear() !== new Date(now).getFullYear();
  // the local calendar day (dateFormat formats in UTC: the day is passed as its UTC midnight)
  return dateFormat(loc, { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) }).format(utcDate(isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate())));
}

/** What task() returns: busy and error signals and the runner. */
export interface Task {
  busy: Signal<boolean>;
  error: Signal<string | null>;
  /** Runs the hook once at a time; resolves `{ ok, value }` (ok false when it threw or rejected, the error is shown). */
  run<T>(fn: () => T | Promise<T>): Promise<{ ok: boolean; value?: T | undefined }>;
}

/** A runner for one app hook: busy while its promise runs, the error text when it fails, never two runs at once. */
export function task(): Task {
  const busy = signal(false), error = signal<string | null>(null);
  return {
    busy, error,
    async run<T>(fn: () => T | Promise<T>) {
      if (busy.peek()) return { ok: false };
      busy.set(true); error.set(null);
      try { return { ok: true, value: await fn() }; } catch (e) { error.set(errorText(e)); return { ok: false }; } finally { busy.set(false); }
    },
  };
}

/** Plays the entrance of a state that just appeared (a new panel, a status), unless motion is off. */
export function swapIn(el: Element | null | undefined, motion: MaybeFn<PrivacyMotion | undefined>, state: string): void {
  if (!el) return;
  untrack(() => {
    const m = val(motion) ?? "rise";
    if (still(m)) return;
    if (typeof m === "function") { m(el as HTMLElement, state); return; }
    play(el, motionPreset(m === "fade" ? "fade" : "rise"), { duration: 240, easing: "out" });
  });
}
