`avoidShift(box, rects, margin?)` answers one question for smart caption placement: how far must the caption box move so it no longer covers any of the rectangles you give (text burned into the picture, a score box, a logo)? `CaptionOverlay` uses it for its "smart position".

## When to use

- You place your own overlay (captions, a lyric line, a watermark) over video and want it to dodge on-screen text.
- You combine it with `detectTextBands()`, which finds the rectangles for you.
- Not for collision of many boxes with each other: it moves one box.

## Parameters

- `box`: a `FracBox`, `{ top, bottom, left, right }`, in fractions (0 to 1) of the overlay's height and width.
- `rects`: the rectangles to stay clear of, `{ x, y, w, h }`, also in fractions (`AvoidRect`).
- `margin`: the gap to leave, as a fraction of the height, default `0.015`.

## Returns

A number: the shift as a fraction of the height. Negative moves the box up, positive down. It is `0` when the box is already clear, and also when there is no place inside the frame where it would be clear. Candidate places are just above or just below each rectangle; the nearest that fits wins, so it tries going up first when distances tie.

## Example

```tsx
import { avoidShift } from "march/player";

// the caption box sits in the bottom tenth; a lower-third title covers 70% to 92% of the height
const box = { top: 0.88, bottom: 0.98, left: 0.1, right: 0.9 };
const rects = [{ x: 0.05, y: 0.7, w: 0.5, h: 0.22 }];

const dy = avoidShift(box, rects); // negative: move up, just above the title
const style = { transform: `translateY(${dy * 100}%)` };
```

## Common mistakes

- Treating the result as pixels: it is a fraction of the overlay height.
- Reading `0` as "clear": it can also mean "no room"; check the box against the rectangles if the difference matters.
