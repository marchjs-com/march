`tapStamp(track, state, t, mode, lang?)` is one tap of tap-to-sync: while the media plays, each tap (Space in the editor) stamps the next line, or the next word, with the time `t`. You call it on every tap with the state it returned last time.

## When to use

- Timing lyrics or a transcript by ear: paste the lines (see `linesToTrack()`), play, and tap as each line starts.
- Karaoke timing word by word (`mode: "word"`).
- For one-off adjustments use `moveCue()`, `retimeCue()` or `setWordTime()`.

## Parameters

- `track`: a `CueTrack`.
- `state`: `{ cue, word }`: the cue to stamp next and, in word mode, its word. Start with `{ cue: 0, word: 0 }`.
- `t`: the time of the tap, in seconds (usually the player's current time).
- `mode`: `"line"` or `"word"`.
- `lang`: language for the syllable split when word times must be made (default `"tr"`).

## Returns

`{ track, next }`. `next` is the state for the following tap, or `null` after the last line (or word of the last line). In line mode, the cue starts now and keeps its length, the cue before it ends now, and later cues that would overlap slide along. In word mode, the word starts now, the word before it ends now, and the first word starts the cue; a cue without word times gets them first (`timeWords()`).

## Example

```tsx
import { type TapState } from "march/ui";
import { linesToTrack, tapStamp } from "march/player";

let track = linesToTrack("First line\nSecond line\nThird line");
let state: TapState | null = { cue: 0, word: 0 };

// call on every tap while the media plays
const onTap = (nowSeconds: number) => {
  if (!state) return;
  const r = tapStamp(track, state, nowSeconds, "line");
  track = r.track;
  state = r.next; // null after the last line
};
```

## Common mistakes

- Not keeping `next`: stamping the same state again re-times the same line.
- Using it with the editor's own tap mode on: the `CaptionEditor` already calls it for you.
