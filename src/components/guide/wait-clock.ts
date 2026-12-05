// The clock of the waiting parts of march/guide (IdleWarning, RateLimitNotice): an injected `now` (a test clock, a
// server-synced time, a clock that reads a signal) read as epoch ms, the "0:42" text of a wait, and a beat that wakes
// the component exactly when it next has something to show (a whole second of a countdown, or a far deadline), never a
// steady interval. Pure timers through later(): cleared with the owner and when the next wake-up is planned.
//   const time = waitClock(props.now, (t) => nextSecond(t, end()))
import { signal, effect } from "../../core/reactive.ts";
import { later } from "../../core/util.ts";
import { formatDuration } from "../../ui/format.ts";

/** A clock: `() => epoch ms` or `() => Date` (default Date.now). */
export type WaitClockFn = (() => number | Date) | undefined;

/** Epoch ms from a clock (default Date.now). */
export const readClock = (now: WaitClockFn): number => { const v = (now ?? Date.now)(); return v instanceof Date ? v.getTime() : Number(v); };

/** A wait as "0:42" (whole seconds rounded up, so 0:00 shows only at the end), "12:04" or "1:02:03" past an hour. */
export function waitText(ms: number): string {
  const s = Math.ceil(Math.max(0, ms) / 1000) * 1000, hrs = Math.floor(s / 3600000);
  return hrs > 0 ? `${hrs}:${formatDuration(s - hrs * 3600000, { pad: true })}` : formatDuration(s);
}

/** The next whole second of a countdown to `end` seen at time `t` (when the shown "0:42" changes), or null when over. */
export const nextSecond = (t: number, end: number): number | null => (t < end ? t + ((end - t) % 1000 || 1000) : null);

/** The reactive time of waitClock(), and `bump()` to read the clock again now (a tab that comes back). */
export type WaitTime = (() => number) & { bump(): void };

/**
 * The current time (epoch ms, reactive): it moves when `wake(t)` says (an absolute time, null: no wake-up) and at once
 * when a signal-reading clock changes.
 */
export function waitClock(now: WaitClockFn, wake: (t: number) => number | null): WaitTime {
  const beat = signal(0);
  const bump = (): void => { beat.set(beat.peek() + 1); };
  const time = Object.assign((): number => { beat(); return readClock(now); }, { bump });
  effect(() => {
    const t = time(), at = wake(t);
    if (at != null) later(bump, Math.max(0, at - t) + 4);
  });
  return time;
}
