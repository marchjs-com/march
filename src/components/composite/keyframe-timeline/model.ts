// Keyframe timeline data: targets, tracks of one property each, keyframes with an easing into them. Sampling uses the
// motion engine's easings, so a track looks in the editor as it runs in the engine.
import { ease } from "../../../motion/engine/ease.ts";
import type { ColorToken } from "../../../theme/colors.ts";

export type TimelineProp = "x" | "y" | "scale" | "rotate" | "opacity";
/** A keyframe: time (ms), value, and the easing of the segment that ends at it (default "in-out"). */
export interface Keyframe { at: number; value: number; easing?: string }
export interface TimelineTrack { id: string; target: string; prop: TimelineProp; color?: ColorToken; keys: Keyframe[] }
export interface TimelineModel { duration: number; tracks: TimelineTrack[] }

/** The unit written after each animated property's value in the inspector: px for x and y, × for scale, ° for rotate and none for opacity. */
export const PROP_UNIT: Record<TimelineProp, string> = { x: "px", y: "px", scale: "×", rotate: "°", opacity: "" };
/** The range the keyframe inspector accepts for each animated property, as `[min, max]` (x -200..200, y -120..120, scale 0..3, rotate -360..360, opacity 0..1). */
export const PROP_RANGE: Record<TimelineProp, [number, number]> = { x: [-200, 200], y: [-120, 120], scale: [0, 3], rotate: [-360, 360], opacity: [0, 1] };

const sorted = (keys: readonly Keyframe[]): Keyframe[] => [...keys].sort((a, b) => a.at - b.at);
/**
 * The value of a track at time `t` (ms): the first key's value before it, the last key's value after it, and between two keys an
 * interpolation along the later key's easing. A track without keys gives its neutral value (1 for scale and opacity, else 0).
 */
export function sampleTrack(track: TimelineTrack, t: number): number {
  const k = sorted(track.keys);
  if (!k.length) return track.prop === "scale" || track.prop === "opacity" ? 1 : 0;
  if (t <= k[0]!.at) return k[0]!.value;
  for (let i = 1; i < k.length; i++) {
    const a = k[i - 1]!, b = k[i]!;
    if (t <= b.at) { const f = b.at === a.at ? 1 : (t - a.at) / (b.at - a.at); return a.value + (b.value - a.value) * ease(b.easing ?? "in-out")(f); }
  }
  return k[k.length - 1]!.value;
}
/** Every target's values at time `t` (ms), grouped by target: `{ logo: { x: 12, rotate: 30 }, … }`. Only properties that have a track appear. */
export function sample(model: TimelineModel, t: number): Record<string, Partial<Record<TimelineProp, number>>> {
  const out: Record<string, Partial<Record<TimelineProp, number>>> = {};
  for (const tr of model.tracks) (out[tr.target] ??= {})[tr.prop] = sampleTrack(tr, t);
  return out;
}
/** The CSS variables (`--m-kt-x`, `-y`, `-s`, `-r`, `-o`) that style a preview element from one target's sampled values, with neutral defaults for missing ones. */
export function targetVars(v: Partial<Record<TimelineProp, number>>): Record<string, string> {
  const n = (x: number | undefined, d: number): string => String(Math.round((x ?? d) * 1000) / 1000);
  return { "--m-kt-x": n(v.x, 0), "--m-kt-y": n(v.y, 0), "--m-kt-s": n(v.scale, 1), "--m-kt-r": n(v.rotate, 0), "--m-kt-o": n(v.opacity, 1) };
}

/** The motion-engine code that plays a model, as a string: `timeline()` followed by one `.add(...)` per pair of neighbouring keyframes. Shown in a "Code" view. */
export function timelineCode(model: TimelineModel): string {
  const css: Record<TimelineProp, (v: number) => string> = { x: (v) => `translate: "${v}px 0"`, y: (v) => `translate: "0 ${v}px"`, scale: (v) => `scale: ${v}`, rotate: (v) => `rotate: "${v}deg"`, opacity: (v) => `opacity: ${v}` };
  // a target moved on both axes: two `translate` animations would override each other, so each axis is a variable
  const both = new Set(model.tracks.filter((tr) => tr.prop === "x" && model.tracks.some((o) => o.target === tr.target && o.prop === "y")).map((tr) => tr.target));
  const one = (tr: TimelineTrack, v: number): string => (both.has(tr.target) && (tr.prop === "x" || tr.prop === "y") ? `"--${tr.prop}": "${v}px"` : css[tr.prop](v));
  const lines = both.size ? [`// ${[...both].map((n) => `#${n}`).join(", ")} { translate: var(--x, 0px) var(--y, 0px) }`, `timeline()`] : [`timeline()`];
  for (const tr of model.tracks) {
    const k = sorted(tr.keys);
    for (let i = 1; i < k.length; i++) lines.push(`  .add("#${tr.target}", [{ ${one(tr, k[i - 1]!.value)} }, { ${one(tr, k[i]!.value)} }], { at: ${k[i - 1]!.at}, duration: ${k[i]!.at - k[i - 1]!.at}, easing: "${k[i]!.easing ?? "in-out"}" })`);
  }
  return lines.join("\n");
}
