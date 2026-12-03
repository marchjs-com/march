`heatPath(values, width?, height?, area?)` draws a smooth SVG path through a list of numbers between 0 and 1. `Seekbar` uses it for its "most played" heat line; you can use it for any small sparkline, such as audience level over time.

## When to use

- A smooth line or filled shape for a series with few points (replay counts, loudness per minute).
- Custom decorations for a timeline.
- Not for axes, labels or interaction: it only returns the `d` string of a path.

## Parameters

- `values`: numbers from 0 to 1 (clamped); the first value is at the left edge and the last at the right. An empty list returns `""`; one value draws a flat line.
- `width`: the width of the drawing box, default 1000.
- `height`: the height, default 40. The highest value reaches 92 % of the height, so the line never touches the top.
- `area`: when `true`, the path continues along the bottom and closes, so you can fill it.

## Returns

A string for the `d` attribute of an SVG `<path>`. The curve passes through every point as a Catmull-Rom spline written as cubic Béziers, with numbers rounded to one decimal and control points kept inside the box (so it does not overshoot).

## Example

```tsx
import { heatPath } from "march/player";

const plays = [3, 8, 20, 14, 30, 12, 5];
const max = Math.max(...plays);
const values = plays.map((n) => n / max);

export const Heat = () => (
  <svg viewBox="0 0 1000 40" preserveAspectRatio="none" width="100%" height="40">
    <path d={heatPath(values, 1000, 40, true)} fill="currentColor" opacity="0.25" />
    <path d={heatPath(values, 1000, 40)} fill="none" stroke="currentColor" />
  </svg>
);
```

## Common mistakes

- Passing raw counts: normalise to 0 to 1 first (divide by the largest).
- Forgetting a `viewBox` equal to the width and height you used: the path then does not scale.
