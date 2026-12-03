`retimeCue(track, i, start?, end?)` gives cue `i` a new start, a new end, or both. Edges you leave out stay as they are. It is what dragging the left or right edge of a cue block does.

## When to use

- Dragging a cue edge, or typing a time into the start or end field.
- Making a line last longer or shorter without moving the other edge.
- To move a whole cue keeping its length, use `moveCue()`.

## Parameters

- `track`: a `CueTrack`.
- `i`: the cue index. A missing index returns the track unchanged.
- `start`: the new start in seconds, or `null` / `undefined` to keep it. Negative values stop at 0.
- `end`: the new end, or `null` / `undefined` to keep it.

## Returns

A new `CueTrack`, sorted by start. A cue is never shorter than `MIN_CUE`: when only the start is given, the start is held back from the end by `MIN_CUE`; otherwise the end is pushed out. Word times are clamped so that every word stays inside the new edges.

## Example

```tsx
import { retimeCue } from "march/player";

const track = { cues: [{ start: 5, end: 8, text: "A line" }] };

retimeCue(track, 0, 4.5); // starts earlier, same end
retimeCue(track, 0, null, 9); // same start, ends later
retimeCue(track, 0, 6, 6); // too short: end is pushed to 6.1 (MIN_CUE)
```

## Common mistakes

- Passing `0` to mean "keep": `0` is a real time. Use `null` or `undefined` to keep an edge.
- Expecting overlap checks: neighbours are not changed.
