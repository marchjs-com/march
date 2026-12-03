`retimeCues(track, indexes, f)` changes the times of many cues at once by passing every start, end and word time through your function `f`. It is how the editor shifts a selection, scales a track, or converts between frame rates.

## When to use

- Shifting a whole track or a selection later or earlier (`x => x + 0.5`).
- Stretching to a different speed (`x => x * 1.04271` for 25 to 23.976 fps).
- A fixed offset after a trimmed intro.

## Parameters

- `track`: a `CueTrack`.
- `indexes`: the positions of the cues to change, or `null` for all.
- `f`: a function from seconds to seconds, applied to each `start`, `end` and word `start` / `end`.

## Returns

A new `CueTrack`, sorted by start. Every result is rounded to a thousandth and negative results stop at 0, so a track shifted too early piles up at the start instead of getting negative times. Cues outside `indexes` are untouched.

## Example

```tsx
import { retimeCues } from "march/player";

const track = { cues: [{ start: 1, end: 2, text: "A" }, { start: 3, end: 4, text: "B" }, { start: 5, end: 6, text: "C" }] };

const later = retimeCues(track, null, (x) => x + 0.5); // everything half a second later
const part = retimeCues(track, [1, 2], (x) => x - 0.25); // only the last two
const fps = retimeCues(track, null, (x) => x * (25 / 23.976)); // 23.976 to 25 fps
```

## Common mistakes

- Using milliseconds in `f`: times are seconds.
- Shifting back by more than the first cue's start: several cues clamp to 0 and lose their spacing; check the first start first.
