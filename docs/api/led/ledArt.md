`ledArt(rows, palette?)` turns pixel art written as text into an `LedFrame`. Each string is one row of LEDs; `"."` or a
space is an unlit LED and every other character is lit. A `palette` maps characters to colors, so one drawing can hold
several colors: `"rr.gg"` with `{ r: "#f33", g: "#3d8" }`. It is the quickest way to make icons, sprites and logos
you then place with `blit`.

## When to use

- A small fixed picture you can type: **ledArt**, then `blit` it into a bigger frame or pass it to `LedMatrix`.
- Showing the art as it is on its own screen: you can skip `ledArt` and give the rows straight to
  `<LedMatrix frame={[…]} palette={…} />`.
- An animated drawing with several frames: a sprite for **PixelSprite** (`{ fps, palette, frames }`).
- Drawing computed shapes (meters, plots): `ledFrame` + `setLed`.

## How it works

The frame is as wide as the longest row and as tall as the number of rows; shorter rows are padded with unlit LEDs.
Rows are split into Unicode code points, so a character like `"ş"` counts as one LED. Lit LEDs get full brightness
(255). A character found in `palette` gets that color (converted with `ledColor`); any other lit character gets 0, the
screen's color. The result is a new frame every call: make it once (at module level or outside the drawing function)
and reuse it.

## Parameters

- `rows` — the drawing, one string per row.
- `palette` — optional `{ character: color }`, the color as `"#rgb"`, `"#rrggbb"` or a `0xRRGGBB` number.

## Returns

A new `LedFrame` of `longest row` × `rows.length` LEDs.

## Example

```tsx
import { LedMatrix, ledFrame, ledArt, blit } from "march/led";

// made once: the art does not change
const INVADER = ledArt([
  "..g.....g..",
  "...g...g...",
  "..ggggggg..",
  ".gg.ggg.gg.",
  "ggggggggggg",
  "g.ggggggg.g",
  "g.g.....g.g",
  "...gg.gg...",
], { g: "#3ddc84" });

function Invaders() {
  const f = ledFrame(40, 8);
  for (let i = 0; i < 3; i++) blit(f, INVADER, 1 + i * 13, 0);
  return <LedMatrix frame={f} pitch={8} label="Three space invaders" />;
}
```

## Common mistakes

- Using `"#"` for an unlit LED out of habit: only `"."` and space are off.
- Palette keys longer than one character: they never match, since each row is read one character at a time.
- Calling `ledArt` inside a function that runs every animation frame: it builds a new frame each time.
