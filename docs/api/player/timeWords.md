`timeWords(track, i, lang?)` gives cue `i` word times when it has none, so it can be timed word by word (karaoke). The text is cut into syllables for Turkish and into words for other languages, and the cue's time is spread over the parts by letter count.

## When to use

- Before the first word-level edit of a cue that came from a plain line-timed file (SRT, LRC).
- Preparing a track for `tapStamp(..., "word")`: the function does this for you on the cue it stamps.
- Not to improve existing word times: a cue that already has `words` is left alone.

## Parameters

- `track`: a `CueTrack`.
- `i`: the cue index.
- `lang`: `"tr"` (the default) splits into syllables; any other value splits into words.

## Returns

A new `CueTrack` whose cue `i` has `words`, or the same track when the cue is missing, already has word times, or has no text or length. The times are rounded to a thousandth and are not capped per part (a held line fills the whole cue), unlike the default of `spreadWords()`.

## Example

```tsx
import { timeWords } from "march/player";

const track = { cues: [{ start: 10, end: 12, text: "araba" }] };

const timed = timeWords(track, 0, "tr");
timed.cues[0].words?.map((w) => w.text); // ["a", "ra", "ba"]

const english = timeWords({ cues: [{ start: 0, end: 2, text: "Hello world" }] }, 0, "en"); // two words
```

## Common mistakes

- Forgetting `lang` for English lyrics: the default `"tr"` would split them into Turkish syllables. Pass `"en"`.
- Calling it to retime: it never changes a cue that already has word times.
