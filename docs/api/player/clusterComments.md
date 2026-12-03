`clusterComments(comments, duration, width, gap)` groups time-pinned comments whose pins would overlap on a track of a given width. `TimedComments` uses it so that crowded moments become one pin with a count instead of a pile of avatars.

## When to use

- Your own comment markers along a seekbar, waveform or timeline.
- Re-clustering when the track width changes (a resize, a zoom).
- For the ready-made component, use `TimedComments`.

## Parameters

- `comments`: a `TimedComment[]` (`{ id?, time, text, name, avatar?, color? }`). Items with a non-finite `time` are ignored; the order does not matter.
- `duration`: the media length in seconds. With 0 or less every position is the same, so all comments fall into one cluster.
- `width`: the track width in pixels. With 0 or less every comment stands alone.
- `gap`: the minimum distance between pins, in pixels; a comment closer than this to the pin before it joins it. `0` or less keeps every comment separate.

## Returns

An array of clusters `{ key, time, items }` sorted by time. `time` is the time of the first comment of the group, and `items` are its comments in time order. The key is the comment `id`, or `time:name` when it has none, so keys are stable between runs.

## Example

```tsx
import { clusterComments } from "march/player";

const comments = [
  { time: 10, text: "Nice intro", name: "Ada" },
  { time: 10.4, text: "Yes!", name: "Ece" },
  { time: 120, text: "The solo", name: "Mert" },
];

// a 245 s track drawn 600 px wide: pins closer than 24 px join
const clusters = clusterComments(comments, 245, 600, 24);
clusters.map((c) => [c.time, c.items.length]); // [[10, 2], [120, 1]]
```

## Common mistakes

- Measuring `width` before the element has a size: you get one cluster per comment or none; measure after layout.
- Comparing to the last item instead of the first pin: a long chain stays in one group only while each step passes the check against the group's first pin.
