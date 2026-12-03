`moveCue(track, i, start)` moves cue `i` so that it starts at `start` and keeps its length. Word times (karaoke) move with it by the same distance. The result is sorted by start.

## When to use

- Dragging a whole cue block along the timeline.
- Shifting one line of lyrics later or earlier without touching how long it lasts.
- To change only one edge, use `retimeCue()`; to shift many cues use `retimeCues()`.

## Parameters

- `track`: a `CueTrack`.
- `i`: the cue index. A missing index returns the track unchanged.
- `start`: the new start in seconds. Negative values stop at 0. Times are rounded to a thousandth.

## Returns

A new `CueTrack`. The end becomes `start + length`, and every `words[k].start` and `end` shifts by the same amount. Neighbours are not pushed away, so cues may overlap afterwards; `validateCues` of `march/captions` reports it.

## Example

```tsx
import { moveCue } from "march/player";

const track = { cues: [{ start: 10, end: 12.5, text: "Sing", words: [{ text: "Sing", start: 10, end: 12.5 }] }] };

const later = moveCue(track, 0, 11);
// cue: start 11, end 13.5; the word is shifted by one second too
```

## Common mistakes

- Expecting later cues to slide: only this cue moves. Use `retimeCues()` for a range, or `tapStamp()` for tap-to-sync, which does push neighbours.
- Passing the new end: the second argument is the start.
