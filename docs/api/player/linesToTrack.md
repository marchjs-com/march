`linesToTrack(text, lang?)` turns plain text into a `CueTrack`: one cue per non-empty line, 1.8 seconds long, two seconds apart (the first at 0). It is how a pasted poem or lyric becomes something the editor can time by tapping.

## When to use

- The start of a lyrics project: paste the words, then run tap-to-sync over them.
- Turning a script or a list of lines into a track to show or export.
- Not for text that already has times: use the caption parsers of `march/captions`.

## Parameters

- `text`: the text. Lines end at `\n` (`\r` is ignored); each line is trimmed and empty lines are skipped.
- `lang`: an optional language code written on the track.

## Returns

A `CueTrack` with `{ start: i * 2, end: i * 2 + 1.8, text }` for the i-th line, and `lang` when given. The times are placeholders: follow it with `tapStamp()` or edit them in `CaptionEditor`.

## Example

```tsx
import { linesToTrack } from "march/player";

const track = linesToTrack("Roses are red\n\nViolets are blue\nSugar is sweet", "en");
track.cues.length; // 3
track.cues[1]; // { start: 2, end: 3.8, text: "Violets are blue" }
```

## Common mistakes

- Expecting real timing: the two-second spacing is only a placeholder.
- Pasting blank lines to separate stanzas and expecting empty cues: blank lines are dropped.
