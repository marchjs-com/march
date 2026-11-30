`sample(model, t)` evaluates a whole `TimelineModel` at time `t` (ms) and returns the values grouped by target:
`{ logo: { x: 12, opacity: 0.4 }, tagline: { scale: 0.8 } }`. It calls `sampleTrack` for every track and writes the
result under `target` and `prop`. `KeyframeTimeline` calls it on every frame to paint its preview stage; you call it
when you want the same numbers outside the editor, for instance to drive a canvas, a WebGL object or a test.

## Parameters and result

- `model` — `{ duration, tracks }`. Only `tracks` is read; `duration` does not clamp `t`.
- `t` — the time in ms.
- Returns `Record<target, Partial<Record<TimelineProp, number>>>`. A target appears if at least one track names it, and
  holds only the properties that have a track. A property without a track is absent (not `0`), so apply your own
  default for it, or pass the object to `targetVars`, which does.
- If two tracks have the same `target` and `prop`, the later track in the list wins.

## Example

```ts
import { sample, targetVars, type TimelineModel } from "march/ui";

const model: TimelineModel = {
  duration: 1000,
  tracks: [
    { id: "a", target: "logo", prop: "x", keys: [{ at: 0, value: 0 }, { at: 1000, value: 100, easing: "linear" }] },
    { id: "b", target: "logo", prop: "opacity", keys: [{ at: 0, value: 0 }, { at: 500, value: 1, easing: "linear" }] },
  ],
};

const now = sample(model, 250);
// now.logo → { x: 25, opacity: 0.5 }
const vars = targetVars(now.logo ?? {}); // CSS variables for an element
```

## Pitfalls

- `t` is not limited to the duration: a time after the last keyframe returns the last values.
- It returns plain numbers; units and CSS are the job of `targetVars`.
- It allocates a new object per call. Calling it once per animation frame is fine; do not call it for every pixel.
