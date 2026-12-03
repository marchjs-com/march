`snapTo(t, targets, within)` is the magnet of the caption editor's timeline: it returns the target time closest to `t`, but only when it lies within `within` seconds. Otherwise it returns `null` and the drag stays free.

## When to use

- A drag handler that should stick to the playhead, to neighbouring cue edges or to beat times.
- Any time-based UI where a value should jump to nearby marks.
- Not for rounding to a grid: it picks from a list you give, it does not compute steps.

## Parameters

- `t`: the time being dragged, in seconds.
- `targets`: the times to snap to: for example the playhead, the starts and ends of other cues, and `beats(...)`.
- `within`: the reach in seconds. Convert from pixels first (`6 / pixelsPerSecond`) so the magnet feels the same at every zoom level.

## Returns

The nearest target at a distance of `within` or less, else `null`. On a tie the first one in the list wins.

## Example

```tsx
import { beats, snapTo } from "march/player";

const pxPerSec = 80; // zoom of the timeline
const targets = [playhead, ...otherCues.flatMap((c) => [c.start, c.end]), ...beats(96, 240)];

// while dragging a cue edge at time `t`: stick to a mark within 6 px
const place = (t: number) => snapTo(t, targets, 6 / pxPerSec) ?? t;
```

## Common mistakes

- Using a reach in pixels: the unit is seconds, so divide by the zoom.
- Forgetting that `null` means "no snap": use `snapTo(...) ?? t`.
