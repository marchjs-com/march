`setCue(track, i, patch)` returns a new track in which cue number `i` has changed by `patch`. It is the basic edit of the caption editor: every other edit is written the same way, as a pure function from a track to a track.

## When to use

- Typing in a cue row: change `text`, `speaker`, `start` or `end`.
- Any single-cue change where you do not need split, merge or snapping logic.
- For moving a cue with its words use `moveCue()`; for changing its edges use `retimeCue()`.

## Parameters

- `track`: a `CueTrack`.
- `i`: the index of the cue. An index that does not exist leaves the track as it is.
- `patch`: the `Partial<Cue>` to apply, handled by `patchCue()`.

## Returns

A new `CueTrack` (the same object when nothing changed). When `patch` has a `start`, the cues are sorted again by start, so the list order is always chronological.

## Example

```tsx
import { setCue } from "march/player";

let track = { cues: [{ start: 1, end: 3, text: "First" }, { start: 4, end: 6, text: "Second" }] };

track = setCue(track, 1, { text: "Second line", speaker: "Ece" });
track = setCue(track, 1, { start: 0.5, end: 0.9 }); // now first in the list: order is by start
```

## Common mistakes

- Keeping the old index after changing `start`: the cue may have moved. Find it again by its content or `id`.
- Mutating `track.cues` yourself: every edit returns a new track so that undo can keep the old one.
