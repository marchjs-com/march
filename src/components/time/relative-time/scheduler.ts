// One clock for every RelativeTime on the page: each one says when its text next changes ("3 min ago" turns to "4 min
// ago" in 37 s, "2 days ago" tomorrow) and this module keeps ONE timer for the earliest of them, so a feed with 500
// timestamps wakes the page once a minute (or once a second while something is under a minute old), never 500 times.
// While the tab is hidden nothing runs; when it shows again every text is brought up to date at once.
import { on } from "../../../core/util.ts";

/** One subscriber: `next(ms)` asks to run again in `ms` (Infinity: not until asked), `stop()` leaves the clock. */
export interface RelativeJob { next(ms: number): void; stop(): void }

interface Entry { due: number; run: () => void }
const jobs = new Set<Entry>();
// the longest single wait (a computer that sleeps comes back to a timer that is late; the visibility refresh covers it)
const LONGEST = 3600000;
let timer: ReturnType<typeof setTimeout> | undefined;
let firing = false;
let offVisible: (() => void) | null = null;

const hidden = (): boolean => globalThis.document?.visibilityState === "hidden";

function arm(): void {
  if (firing) return;
  if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
  if (!jobs.size || hidden()) return;
  let next = Infinity;
  for (const j of jobs) if (j.due < next) next = j.due;
  if (next === Infinity) return;
  timer = setTimeout(fire, Math.max(0, Math.min(next - Date.now(), LONGEST)));
}

function fire(): void {
  timer = undefined;
  const now = Date.now();
  firing = true;
  // a few ms early is "now": timers are not exact, and one wake should serve every text due together
  try { for (const j of [...jobs]) if (j.due <= now + 16) { j.due = Infinity; j.run(); } } finally { firing = false; }
  arm();
}

function onVisibility(): void {
  if (hidden()) { if (timer !== undefined) { clearTimeout(timer); timer = undefined; } return; }
  firing = true;
  try { for (const j of [...jobs]) { j.due = Infinity; j.run(); } } finally { firing = false; }
  arm();
}

/** Join the shared clock: `run` is called when the wait given to `next(ms)` is over (or the tab shows again). */
export function relativeJob(run: () => void): RelativeJob {
  const e: Entry = { due: Infinity, run };
  jobs.add(e);
  offVisible ??= on(globalThis.document, "visibilitychange", onVisibility);
  return {
    next(ms) { if (!jobs.has(e)) return; e.due = Number.isFinite(ms) ? Date.now() + Math.max(0, ms) : Infinity; arm(); },
    stop() {
      if (!jobs.delete(e)) return;
      if (!jobs.size) { offVisible?.(); offVisible = null; }
      arm();
    },
  };
}

/** How the shared clock stands (for tests and devtools): subscribers, and whether its one timer is set. */
export const relativeClock = (): { jobs: number; armed: boolean } => ({ jobs: jobs.size, armed: timer !== undefined });
