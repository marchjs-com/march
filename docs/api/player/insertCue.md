`insertCue(track, at, options?)` adds a new cue at the time `at`. The cue lasts two seconds by default and is shortened so that it ends where the next cue starts. It returns the new track and the index of the new cue so you can select it for typing.

## When to use

- An "Add line" button or the Insert key in an editor.
- Starting a track from nothing: insert at the playhead and type.
- To add many timed lines from plain text use `linesToTrack()`.

## Parameters

- `track`: a `CueTrack`.
- `at`: start time in seconds (negative values stop at 0).
- `options.duration`: length in seconds, default 2.
- `options.text`: starting text, default empty.
- `options.speaker`: a speaker name.

## Returns

`{ track, index }`. The cue is placed in order by start, and `index` is where it landed. Its length is at least `MIN_CUE`, and it never runs into the next cue that starts later than `at + MIN_CUE`.

## Example

```tsx
import { insertCue } from "march/player";

let track = { cues: [{ start: 0, end: 2, text: "One" }, { start: 5, end: 7, text: "Three" }] };

const r = insertCue(track, 3, { text: "Two", speaker: "Ece" });
track = r.track;
r.index; // 1: the new cue sits between the others, 3 s to 5 s
```

## Common mistakes

- Assuming the new cue is last: it is sorted in, so use `index`.
- Inserting inside another cue and expecting a split: the cues overlap. Use `splitCue()` to cut one.
