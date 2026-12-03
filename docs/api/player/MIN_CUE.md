`MIN_CUE` is the shortest cue the caption editor leaves behind, in seconds: `0.1`. A drag, a retime or a tap-to-sync stamp never makes a cue shorter than this.

## When to use

- You write your own editing step on a `CueTrack` and want the same floor as `retimeCue`, `insertCue` and `tapStamp`.
- You validate input: `end - start >= MIN_CUE`.
- Not a reading-speed rule: see `cps()` for how fast a cue is read.

## How it works

It is a plain number constant. The edit functions use it as the lowest length of a cue (and half of it as the margin when splitting), so a cue can always be selected and dragged again.

## Example

```tsx
import { MIN_CUE, retimeCue } from "march/player";

const track = { cues: [{ start: 1, end: 3, text: "Hello" }] };

// ask for a 10 ms cue: the editor keeps it at MIN_CUE (0.1 s)
const shorter = retimeCue(track, 0, 2, 2.01);
const length = shorter.cues[0].end - shorter.cues[0].start; // 0.1

const valid = (c: { start: number; end: number }) => c.end - c.start >= MIN_CUE;
```

## Common mistakes

- Treating it as a recommended duration: it is a floor, not a good length. Two seconds is typical for a line.
- Comparing with milliseconds: the unit is seconds.
