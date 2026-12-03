`splitCue(track, i, at?, caret?)` cuts cue `i` into two. Give it a time (`at`, usually the playhead), a text position (`caret`, the cursor in the text box), or both. With only one, the other is worked out.

## When to use

- A "Split" button or the `S` key in a cue editor: split at the playhead or at the caret.
- Breaking a long subtitle into two readable lines.
- To put two cues back together, use `mergeCues()`.

## Parameters

- `track`: a `CueTrack`.
- `i`: the cue index; a missing cue returns the track and index unchanged.
- `at`: the time to cut at, seconds. With only `caret`, it follows the word times when the cue has them, else the caret's share of the text length. With neither, the middle of the cue.
- `caret`: the character offset in `cue.text`. With only `at`, it follows the word times, else the nearest space to the proportional position.

## Returns

`{ track, index }`: the new track and the index of the second cue. Both halves keep the other fields; `spans` are dropped and `id` is not copied to the second half. The cut time is kept at least half of `MIN_CUE` from each edge. Word times are divided between the two cues when both have words.

## Example

```tsx
import { splitCue } from "march/player";

const track = { cues: [{ start: 0, end: 4, text: "Good evening everyone, welcome back" }] };

// at the playhead (2 s): the text is cut at the nearest space
const a = splitCue(track, 0, 2);
a.track.cues.length; // 2, the second cue is a.track.cues[a.index]

// at the caret in the text box
const b = splitCue(track, 0, null, 21);
```

## Common mistakes

- Using the old index for the second half: use the returned `index` (the old index plus one).
- Passing both `at` and a `caret` that disagree: both are honoured as given, the text and the time may not fit; give one and let the other follow.
