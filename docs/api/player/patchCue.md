`patchCue(cue, patch)` returns a copy of a cue with new fields, and keeps the rich data honest. If the new `text` differs, the styled runs (`spans`) are dropped, and the word times (`words`) are dropped when their texts no longer spell the new text.

## When to use

- You change one cue yourself, outside a track, and want the same safety as the editor.
- Building your own edit commands: `setCue()` calls it for the cue at an index.
- When you only change times, you can spread the cue yourself; use this when the text may change.

## Parameters

- `cue`: the `Cue` to copy.
- `patch`: a `Partial<Cue>` of fields to set.

## Returns

A new `Cue`; the original is not changed. When `patch.text` is a different string the result has no `spans`, and it keeps `words` only if their joined texts equal the new text (ignoring line breaks and outer spaces).

## Example

```tsx
import { patchCue } from "march/player";

const cue = {
  start: 4, end: 6, text: "Hello world",
  words: [{ text: "Hello ", start: 4, end: 5 }, { text: "world", start: 5, end: 6 }],
};

patchCue(cue, { end: 7 }); // words are kept
patchCue(cue, { text: "Hello there" }); // words no longer spell the text: dropped
```

## Common mistakes

- Spreading `{ ...cue, text }` yourself and keeping stale karaoke timings: the old `words` no longer match the text.
- Expecting it to re-sort a track: it handles one cue. Use `setCue()` for the track.
