`mergeCues(track, i)` joins cue `i` with the cue after it. The result starts at the earlier start and ends at the later end, and the two texts are joined with one space.

## When to use

- A "Merge with next" button or the `M` key in an editor.
- Fixing lines that were split too eagerly.
- To cut a cue in two, use `splitCue()`.

## Parameters

- `track`: a `CueTrack`.
- `i`: the index of the first of the two cues. If there is no cue `i` or no following cue, the track is returned unchanged.

## Returns

A new `CueTrack` with one cue in place of the two. The fields of the first cue (speaker, position, kind…) are kept; `spans` are dropped. Word times are kept, with the last word of the first cue gaining a trailing space, only when both cues have words; otherwise `words` is dropped.

## Example

```tsx
import { mergeCues } from "march/player";

const track = { cues: [
  { start: 0, end: 1.5, text: "Good evening" },
  { start: 1.6, end: 3, text: "everyone" },
] };

const merged = mergeCues(track, 0);
merged.cues[0]; // { start: 0, end: 3, text: "Good evening everyone" }
```

## Common mistakes

- Expecting to merge with the previous cue: it merges with the next one. Pass `i - 1` for the previous.
- Merging cues of different speakers: only the first cue's speaker survives.
