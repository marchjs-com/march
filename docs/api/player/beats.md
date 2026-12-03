`beats(bpm, span, offset?)` lists beat times: one every `60 / bpm` seconds, starting at `offset`, up to `span`. The caption editor draws them as a grid and snaps cues to them when you give it a tempo.

## When to use

- Timing lyrics to music with a known tempo.
- Building a snap list for `snapTo()` or drawing grid lines on a timeline.
- Not for beat detection: it only multiplies a tempo you already know.

## Parameters

- `bpm`: beats per minute. Zero, negative or not-a-number gives an empty list.
- `span`: the last time to include, in seconds (usually the media duration).
- `offset`: where the first beat falls, default 0. Use it when the music starts after some silence.

## Returns

An array of seconds, each rounded to a thousandth. The list stops at `span` or after 20,000 beats, whichever comes first.

## Example

```tsx
import { beats } from "march/player";

beats(120, 3); // [0, 0.5, 1, 1.5, 2, 2.5, 3]
beats(60, 4, 0.25); // [0.25, 1.25, 2.25, 3.25]

const grid = beats(96, duration, introSeconds); // a song at 96 bpm that starts after an intro
```

## Common mistakes

- Passing the bar length instead of the tempo: `bpm` counts beats, so a 4/4 bar at 120 bpm is two seconds of 4 beats.
- Forgetting `offset` for a song with an intro, so the grid is off by the intro length.
