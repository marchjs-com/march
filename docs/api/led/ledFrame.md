`ledFrame(cols, rows)` creates an empty LED picture: a grid of `cols` × `rows` LEDs with every LED off. It is the
canvas you draw on before handing the result to `LedMatrix`. Every LED part works on this same structure: PixelFont
lays text into one, PixelSprite and LedEyes draw into one, LedBoard mixes two for its transitions.

## When to use

- You draw your own picture LED by LED (a meter, a game, a small chart): create one frame with `ledFrame`, then use
  `setLed` and `blit`.
- Your picture is fixed and easy to type: `ledArt([".#.", "###"])` builds the frame from text, or pass the text rows
  straight to `LedMatrix frame`.

## How it works

The result is a plain object, no class and no signal:

- `cols`, `rows` — the size (floored; negative values become 0).
- `lit` — a `Uint8ClampedArray` of `cols × rows` brightness values, row by row: index `y * cols + x`. 0 is off, 255 is
  full; values in between dim the LED. Writing 300 stores 255 (the array clamps).
- `rgb` — a `Uint32Array` of the same length with one color per LED, stored as `0xRRGGBB + 1` (see `ledColor`). 0
  means "use the screen's color".

Because it is a plain typed array pair, you can reuse one frame for every picture: no allocation per animation frame.

## Parameters

- `cols` — LEDs across.
- `rows` — LEDs down.

## Returns

A new `LedFrame` with every LED off and no colors.

## Example

```tsx
import { onCleanup } from "march";
import { LedMatrix, ledFrame, setLed } from "march/led";

function Diagonal() {
  let $tick = 0;
  const f = ledFrame(8, 8);
  const id = setInterval(() => { $tick = ($tick + 1) % 8; }, 200);
  onCleanup(() => clearInterval(id));       // stop when the component is removed
  // the function reads $tick, so LedMatrix repaints on each step
  return <LedMatrix frame={() => { f.lit.fill(0); setLed(f, $tick, $tick); return f; }} color="green" pitch={12} />;
}
```

## Common mistakes

- Changing a frame in place and expecting the screen to notice by itself: frames are not reactive. Return the frame
  from a function that reads a signal, or set a signal to a new frame.
- Indexing `lit[x * rows + y]`: the layout is row by row, `y * cols + x`. Prefer `setLed`, which also skips LEDs
  outside the frame.
