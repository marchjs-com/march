`PROP_RANGE` is a lookup table of the values a person may type for each animated property of a `KeyframeTimeline`. It is
keyed by `TimelineProp` (`"x"`, `"y"`, `"scale"`, `"rotate"`, `"opacity"`) and each entry is a `[min, max]` pair:

| Property | Range |
|---|---|
| `x` | -200 to 200 (px) |
| `y` | -120 to 120 (px) |
| `scale` | 0 to 3 |
| `rotate` | -360 to 360 (deg) |
| `opacity` | 0 to 1 |

## Who uses it

`KeyframeTimeline` reads it in its keyframe inspector: the value field's `min` / `max` come from here, and a typed
number is clamped to the range. It is exported so your own tooling around the editor (a validator for imported models,
a numeric field of your own, a "randomize" button) can stay inside the same limits. In app code that only displays
a timeline you do not need it.

## Example

```ts
import { PROP_RANGE, type TimelineProp } from "march/ui";

// keep an imported value inside what the editor itself would accept
function clampValue(prop: TimelineProp, value: number): number {
  const [min, max] = PROP_RANGE[prop];
  return Math.min(max, Math.max(min, value));
}

clampValue("opacity", 1.4); // 1
clampValue("rotate", -720); // -360
```

## Pitfalls

- It is a limit of the **inspector**, not of the model or of playback. A model you pass in may hold a value outside
  the range, and the lanes, the stage and `sample` will use it as it is.
- The entries are `[min, max]` only; the step the inspector uses (1, or 0.05 for `scale` and `opacity`) is not part of
  the table.
- Do not mutate it: it is shared by every timeline on the page.
