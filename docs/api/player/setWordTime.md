`setWordTime(track, i, w, at)` moves the boundary in front of word `w` of cue `i` to the time `at`: word `w` now starts there and word `w - 1` ends there. It is the drag of a word handle in the editor's karaoke timing.

## When to use

- Fine-tuning karaoke or syllable timings by hand.
- Applying a tap on the word list when the singer reaches the word.
- For the very first stamp of a cue without word times, call `timeWords()` first.

## Parameters

- `track`: a `CueTrack`.
- `i`: the cue index.
- `w`: the word index inside `cue.words`. `0` moves the cue's own start too.
- `at`: the new boundary time, in seconds.

## Returns

A new `CueTrack`. The time is kept between the neighbours: not earlier than the previous word's start plus a few milliseconds, and not later than the end of word `w`. If the cue or word does not exist, the track is returned unchanged.

## Example

```tsx
import { setWordTime } from "march/player";

const track = {
  cues: [{ start: 0, end: 2, text: "Hello big world", words: [
    { text: "Hello ", start: 0, end: 0.7 }, { text: "big ", start: 0.7, end: 1.2 }, { text: "world", start: 1.2, end: 2 },
  ] }],
};

// "big" starts at 0.9: "Hello" now ends at 0.9
const next = setWordTime(track, 0, 1, 0.9);
```

## Common mistakes

- Calling it for a cue without `words`: nothing happens. Give it word times first with `timeWords()`.
- Expecting the next boundary to move: only the boundary before word `w` is changed.
