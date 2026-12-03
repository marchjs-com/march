`linesFromCues(track, from?, to?)` collects the text lines of the cues that fall in a time range. It is how a `LyricCard` is filled from a track: choose the moment, get the lines.

## When to use

- A shareable quote from a song or a podcast: the lines between two times.
- Previewing what a chosen range says.
- To get the whole text use the range `0` to `Infinity` (the default).

## Parameters

- `track`: a `CueTrack`, a plain `Cue[]`, or `null` / `undefined` (gives `[]`).
- `from`: the start of the range in seconds, default 0.
- `to`: the end of the range in seconds, default `Infinity`.

## Returns

A `string[]` of lines. A cue counts when it overlaps the range: it ends after `from` and starts before `to` (touching edges do not count). Cue texts are split at line breaks, each line is trimmed and empty lines are dropped, in time order of the cues.

## Example

```tsx
import { LyricCard, linesFromCues } from "march/player";

const track = { cues: [
  { start: 0, end: 4, text: "First verse\nsecond line" },
  { start: 4, end: 8, text: "The chorus" },
  { start: 8, end: 12, text: "Last words" },
] };

linesFromCues(track, 3, 9); // ["First verse", "second line", "The chorus", "Last words"]
linesFromCues(track, 4, 8); // ["The chorus"]

export const Share = () => <LyricCard lines={linesFromCues(track, 4, 8)} title="Song" artist="Band" />;
```

## Common mistakes

- Passing a range that sits between cues: you get an empty array.
- Expecting partial cues to be cut: a cue is included whole even if only a second of it overlaps.
