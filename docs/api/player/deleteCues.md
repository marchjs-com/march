`deleteCues(track, indexes)` returns a track without the cues at the given indexes. The remaining cues keep their order and fields.

## When to use

- The Delete key or a trash button over the selected rows of an editor.
- Cleaning a track of empty or sound cues you filtered out by index.
- To remove by a condition, `track.cues.filter(...)` is just as short.

## Parameters

- `track`: a `CueTrack`.
- `indexes`: the positions to drop, in any order, duplicates allowed. Positions that do not exist are ignored.

## Returns

A new `CueTrack`. The indexes refer to the track you passed in, all at once, so you do not need to delete from the end. The other track fields (`meta`, `chapters`, `lang`…) are kept.

## Example

```tsx
import { deleteCues } from "march/player";

const track = { cues: [
  { start: 0, end: 1, text: "keep" },
  { start: 2, end: 3, text: "[noise]" },
  { start: 4, end: 5, text: "keep too" },
  { start: 6, end: 7, text: "" },
] };

const drop = track.cues.flatMap((c, i) => (!c.text || c.text.startsWith("[") ? [i] : []));
const clean = deleteCues(track, drop); // two cues left
```

## Common mistakes

- Deleting one at a time with stale indexes: pass all of them in one call instead.
- Expecting it to renumber `id`s: ids are not touched.
