`sampleTrack(track, t)` answers one question: what is the value of this track at time `t` (milliseconds)? It is the
function behind the preview stage, the value curve drawn in every lane and the number a new keyframe starts with when
you double-click a lane. It is pure (no signals, nothing is mutated), so you can call it anywhere: in a test, in a
canvas renderer, in your own scrubber.

## Parameters and result

- `track` — a `TimelineTrack` (`{ id, target, prop, keys }`). The keys do not have to be sorted; a sorted copy is used.
- `t` — the time in ms.
- Returns a number.

How the value is found:

- Before the first keyframe (or exactly on it) the value is the first keyframe's value; after the last one it stays at
  the last keyframe's value. Nothing is extrapolated.
- Between two keyframes `a` and `b` the value moves from `a.value` to `b.value` along **`b`'s** easing (default
  `"in-out"`), resolved by the motion engine's `ease()`, the same function the engine uses when it plays the animation.
  Two keyframes at the same time make a jump.
- A track with no keyframes returns the neutral value of its property: `1` for `scale` and `opacity`, `0` for the rest.

## Example

```ts
import { sampleTrack, type TimelineTrack } from "march/ui";

const slide: TimelineTrack = {
  id: "logo-x", target: "logo", prop: "x",
  keys: [{ at: 0, value: -120 }, { at: 800, value: 0, easing: "out" }],
};

sampleTrack(slide, -50);  // -120 (before the first key)
sampleTrack(slide, 400);  // somewhere between -120 and 0, shaped by "out"
sampleTrack(slide, 2000); // 0 (after the last key)
```

## Pitfalls

- The easing belongs to the key the segment **ends** at, so the first key's `easing` is never read.
- Easing names that the engine does not know fall back to the engine's `"out"` curve instead of throwing.
- To sample every track of a model at once, use `sample`.
