`setLed(frame, x, y, lit?, rgb?)` sets one LED of an `LedFrame`: how bright it is and, optionally, its own color. It is
the smallest drawing step of the LED family, the "put a pixel here" of `march/led`. Coordinates count from the top-left
corner, `x` to the right and `y` down.

## When to use

- Drawing LED by LED: meters, plots, a game board, a cursor, sparkles.
- Copying a whole shape at a position is faster and shorter with `blit`; a fixed drawing is easier as text with
  `ledArt`.

## How it works

`x` and `y` are truncated to integers. If the point is outside the frame (negative, or `>= cols` / `>= rows`) the call
does nothing, so you can draw shapes that run past an edge without checks. Otherwise it writes `lit` into
`frame.lit[y * cols + x]` and `rgb` into `frame.rgb` at the same index. It returns nothing and changes the frame in
place; the screen only repaints when LedMatrix is told the picture changed (see `ledFrame`).

## Parameters

- `frame` — the `LedFrame` to change.
- `x`, `y` — the LED's column and row, from 0.
- `lit` — brightness 0–255. Default 255 (full). 0 turns the LED off; values above 255 are clamped.
- `rgb` — the LED's color as stored in a frame, from `ledColor("#ff8800")`. Default 0: the screen's color (the
  `color` prop of the screen, or the theme accent). Only shown when the screen's `color` is `"rgb"` (the default).

## Example

```tsx
import { LedMatrix, ledFrame, setLed, ledColor } from "march/led";

// a small bar chart: one column per value, from the bottom up
function Spark(props: { values: number[] }) {
  const ORANGE = ledColor("#ff8a00");
  const picture = () => {
    const f = ledFrame(props.values.length, 8);
    props.values.forEach((v, x) => {
      for (let y = 0; y < Math.min(8, v); y++) setLed(f, x, 7 - y, 200 + y * 7, ORANGE);
    });
    return f;
  };
  return <LedMatrix frame={picture} shape="square" gap={0.1} pitch={8} label="Recent activity" />;
}
```

## Common mistakes

- Passing a CSS color string as `rgb` (`"#f80"`): `rgb` is the stored number. Convert with `ledColor` once and reuse it.
- Passing `0xff8800` directly: stored colors are `0xRRGGBB + 1`, so the raw number is one step off and 0x000000 would
  read as "no color". Always go through `ledColor`.
