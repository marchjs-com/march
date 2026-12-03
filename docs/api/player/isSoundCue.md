`isSoundCue(cue)` says whether a cue describes a sound rather than speech: `[door slams]`, `(applause)`, or a cue whose `kind` is `"sound"`. Captions for deaf and hard-of-hearing viewers (SDH) carry many of these, and a player may want to style or hide them.

## When to use

- Drawing sound descriptions in italics or a muted colour, as `CaptionOverlay` does.
- A "hide sound descriptions" option, or counting real speech.
- Not for music notes alone: a cue with only `♪` is not recognised unless its `kind` is `"sound"`.

## Parameters

- `cue`: a `Cue`.

## Returns

`true` when `cue.kind === "sound"`, or when the cue has no styled runs and its whole text is one bracketed phrase: square brackets, round brackets, or their full-width forms, with nothing outside them. `false` otherwise.

## Example

```tsx
import { isSoundCue } from "march/player";

isSoundCue({ start: 0, end: 1, text: "[door slams]" }); // true
isSoundCue({ start: 0, end: 1, text: "(alkış)" }); // true
isSoundCue({ start: 0, end: 1, text: "Wait [laughs] what" }); // false
isSoundCue({ start: 0, end: 1, text: "♪", kind: "sound" }); // true

const speech = track.cues.filter((c) => !isSoundCue(c));
```

## Common mistakes

- Expecting `"Wait [laughs] what"` to count: brackets inside speech are part of the line, so it is `false`.
- Relying on it for styled cues: with `spans` present, only `kind` decides.
