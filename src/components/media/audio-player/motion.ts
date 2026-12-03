// AudioPlayer's named animations (each replaceable through `animations={{ name: fn }}` or off with `false`), all on the
// motion engine: play() for the swings and morphs (WAAPI, engine on demand), CSSOM writes for values that follow the
// time (reels, breathing with a level), which the player already updates on the motion clock.
import { play, type Played } from "../../../motion/play.ts";
import { setStyle } from "../../../motion/env.ts";
import type { AudioPlayerAnimation, AudioPlayerAnimationName } from "./types.ts";
import { clamp } from "../../../core/util.ts";

/** Tonearm angles: resting beside the record, and on the groove. */
export const ARM_REST = 0, ARM_PLAY = 25;

export const DEFAULT_ANIMATIONS: Record<AudioPlayerAnimationName, AudioPlayerAnimation> = {
  // vinyl: the platter angle (only used when JogWheel's own spin is replaced)
  spin: (el, o) => setStyle(el, { rotate: `${o.angle ?? 0}deg` }),
  // vinyl: the arm swings in when it plays and back when it stops
  tonearm: (el, o) => play(el, [{ rotate: `${o.on ? ARM_REST : ARM_PLAY}deg` }, { rotate: `${o.on ? ARM_PLAY : ARM_REST}deg` }],
    { duration: o.on ? 900 : 650, easing: o.on ? "back" : "in-out", fill: "forwards" }),
  // cassette: a reel at its angle (the angle follows the time; each reel turns at its own speed)
  reels: (el, o) => setStyle(el, { rotate: `${o.angle ?? 0}deg` }),
  // now-playing: the cover follows a level 0–1, or breathes slowly while it plays
  breathe: (el, o): Played | void => {
    if (o.level != null) { setStyle(el, { scale: String(1 + 0.07 * clamp(o.level, 0, 1)) }); return; }
    if (!o.on) return void play(el, [{ scale: "1.03" }, { scale: "1" }], { duration: 500, easing: "out", fill: "forwards" });
    return play(el, [{ scale: "1" }, { scale: "1.035" }], { duration: 2600, iterations: Infinity, direction: "alternate", easing: "in-out" });
  },
  // island: the pill morphs from its old box to the new one with a spring (FLIP: transform only)
  morph: (el, o) => {
    const a = o.from, b = o.to;
    if (!a || !b || !b.width || !b.height) return;
    return play(el, [
      { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})` },
      { transform: "none" },
    ], { duration: 560, easing: "spring" });
  },
};
