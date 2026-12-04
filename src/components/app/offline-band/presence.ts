// presence(): a part that comes and goes with an entrance and an exit on the motion engine (play), shared by
// OfflineBand and UpdatePrompt. `show` says whether it should be there; the returned accessor says whether it is in
// the DOM: it turns true at once (the entrance plays) and false only when the exit has finished, so the leaving part
// is still drawn while it moves. A newer change cancels the running one. `motion`: a preset name, "none" / false
// (appears and goes at once; also with reduced motion), or your own `(el, shown) => …` (return a promise or a
// Played: the part leaves the DOM when it settles).
import { signal, effect, untrack } from "../../../core/reactive.ts";
import { val, type MaybeFn } from "../../../ui/util.ts";
import { play, type Played } from "../../../motion/play.ts";
import { still } from "../../../motion/engine/parts.ts";

/** Your own entrance / exit: `shown` true when it arrives, false when it leaves. */
export type PresenceFn = (el: HTMLElement, shown: boolean) => unknown;

export interface PresenceOptions {
  /** The motion option of the component: a preset name, "none" / false, or a PresenceFn. */
  motion: MaybeFn<unknown>;
  /** [hidden, shown] keyframes of a preset name. */
  frames: (name: string) => [Keyframe, Keyframe];
  /** ms of the entrance (default 420) and the exit (default 240). */
  enter?: number | undefined;
  leave?: number | undefined;
}

const settled = (x: unknown): Played | null => {
  if (x && typeof (x as Played).finished?.then === "function") return x as Played;
  if (x && typeof (x as Promise<unknown>).then === "function") { const p = (x as Promise<unknown>).then(() => {}, () => {}); return { finished: p, cancel() {}, finish() {} }; }
  return null;
};

/** `const there = presence(() => $open, () => el, { motion: () => props.motion, frames })`; draw `() => there() ? el : null`. */
export function presence(show: () => boolean, el: () => HTMLElement | null, o: PresenceOptions): () => boolean {
  const there = signal(untrack(show));
  let running: Played | null = null;
  const run = (node: HTMLElement, on: boolean): Played | null => {
    const m = val(o.motion as MaybeFn<unknown>);
    if (typeof m === "function") return settled((m as PresenceFn)(node, on));
    if (still(m)) return null;
    const [off, shown] = o.frames(typeof m === "string" ? m : "");
    return on
      ? play(node, [off, shown], { duration: o.enter ?? 420, easing: "expo", fill: "backwards" })
      : play(node, [shown, off], { duration: o.leave ?? 240, easing: "in", fill: "forwards" });
  };
  let first = true;
  effect(() => {
    const on = show();
    untrack(() => {
      running?.cancel();
      running = null;
      const node = el();
      if (on) {
        there.set(true);
        // the first draw plays too (a page that opens offline shows the band arriving)
        if (node) running = run(node, true);
      } else if (there.peek() && !first) {
        const p = node ? run(node, false) : null;
        if (!p) { there.set(false); return; }
        running = p;
        void p.finished.then(() => { if (running === p) { running = null; there.set(false); } });
      } else there.set(false);
    });
    first = false;
  });
  return there;
}
