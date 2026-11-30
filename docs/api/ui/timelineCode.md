`timelineCode(model)` writes a `TimelineModel` as the motion-engine code that plays it, as a string. It is what an
editor's "Code" tab shows: the animation the person just built, ready to copy into an app. The string is source text, not
a function; nothing is run or evaluated.

## Parameters and result

- `model` — a `TimelineModel`. Only `tracks` is read.
- Returns a string that starts with `timeline()` and then has one `.add(...)` line per **segment** (each pair of
  neighbouring keyframes of a track, keys sorted by time):

```
timeline()
  .add("#logo", [{ translate: "-120px 0" }, { translate: "0px 0" }], { at: 0, duration: 800, easing: "out" })
  .add("#logo", [{ opacity: 0 }, { opacity: 1 }], { at: 0, duration: 600, easing: "in-out" })
```

The target name becomes an id selector (`#logo`), `at` is the earlier key's time, `duration` the gap to the later key and
`easing` the later key's easing (default `"in-out"`). `x` and `y` use `translate`, `scale` uses `scale`, `rotate` uses
`rotate` in degrees and `opacity` uses `opacity`. A track with one keyframe produces no lines.

## Example

```ts
import { timelineCode, type TimelineModel } from "march/ui";

const model: TimelineModel = {
  duration: 1200,
  tracks: [{ id: "t1", target: "card", prop: "scale", keys: [{ at: 0, value: 0.8 }, { at: 400, value: 1, easing: "back" }] }],
};

timelineCode(model);
// timeline()
//   .add("#card", [{ scale: 0.8 }, { scale: 1 }], { at: 0, duration: 400, easing: "back" })
```

## Pitfalls

- The result is a starting point: `timeline()` is created paused, so the app code still has to call `.play()` on it, and
  the elements must have ids equal to the target names.
- `x` and `y` both write the CSS `translate` property, each with a zero for the other axis. If one target has an `x` and a `y`
  track, the two `translate` animations override each other when played from this code, whereas the editor's own
  preview combines them.
- Overlapping segments of the same property are not merged; the code plays them as written.
