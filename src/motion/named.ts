// A component's named animation (enter, leave, change, reveal, ripple…), one shared form: every such prop takes
//   false                                       off
//   "pop" | "fade" | "slide" | "rise"           a preset (motionPreset)
//   { preset, duration, easing, stagger }       timing over the component's default
//   (el, phase) => play(…)                      your own effect (return the Played so leaves wait for it)
// playNamed() turns one into a played effect, or null when it is off. Leaves play the preset backwards and keep the
// end state (fill forwards) so the caller can remove the node when `finished` settles. On play(), so global speed,
// "pause all" and reduced motion apply.
import { play, type Played } from "./play.ts";
import { motionPreset, type MotionPresetName, type MotionPresetFrom } from "./engine/parts.ts";

/** One named animation of a component: off, a preset, timing over the default, or your own `(el, phase) => play(…)`. */
export type NamedMotion<P extends string = string> = false | MotionPresetName
  | { preset?: MotionPresetName | undefined; duration?: number | undefined; easing?: string | undefined; stagger?: number | undefined }
  | ((el: HTMLElement, phase: P) => Played | void | undefined);

/** The component's default for one named animation. */
export interface NamedMotionDefault { preset: MotionPresetName; from?: MotionPresetFrom | undefined; duration: number; easing: string; stagger?: number | undefined }

/** Play a named animation on `el` (`i`: index for the stagger); null when it is off. */
export function playNamed<P extends string>(spec: NamedMotion<P> | undefined, def: NamedMotionDefault, el: HTMLElement, phase: P, i = 0): Played | null {
  if (spec === false) return null;
  if (typeof spec === "function") return spec(el, phase) || null;
  const o = typeof spec === "string" ? { preset: spec } : spec ?? {};
  const [hidden, shown] = motionPreset(o.preset ?? def.preset, o.preset ? {} : def.from);
  const out = phase === "leave" || phase === "exit";
  return play(el, out ? [shown, hidden] : [hidden, shown], {
    duration: o.duration ?? def.duration, easing: o.easing ?? def.easing, delay: i * (o.stagger ?? def.stagger ?? 45), fill: out ? "forwards" : "none",
  });
}
