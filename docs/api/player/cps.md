`cps(cue)` is the reading speed of a cue: how many characters a viewer must read each second. Subtitle guides usually keep it near 17 to 21; above that, people cannot read the line before it disappears. The caption editor draws it as a meter and flags fast cues.

## When to use

- You validate or lint a caption track and want to flag cues that are too quick.
- You show a reading-speed bar beside a cue in your own editor.
- Not for speech rate in words per minute: it counts characters.

## Parameters

- `cue`: a `Cue`; only `start`, `end` and `text` are read.

## Returns

A number, characters per second. Runs of white space count as one space and the ends are trimmed. A cue with no duration (end not after start) returns `Infinity` when it has text and `0` when it is empty.

## Example

```tsx
import { cps } from "march/player";

const cue = { start: 10, end: 12, text: "Bu satır iki saniyede okunmalı." };
cps(cue); // 15.5 characters per second

const tooFast = (track: { cues: { start: number; end: number; text: string }[] }) =>
  track.cues.filter((c) => cps(c) > 21);
```

## Common mistakes

- Comparing against a limit without handling `Infinity`: a zero-length cue is infinitely fast, which is usually what you want to flag.
- Counting speaker names or sound labels you did not put in `text`: only `cue.text` is measured.
