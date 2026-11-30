`textColumns(text, spacing = 1, own?)` turns a whole string into the dot columns of DotMatrix's 5×7 font: each
character's 5 columns (from `glyphOf`) one after another, with `spacing` empty columns between neighbouring
characters. Every number in the result is one column of 7 dots, bit 0 at the top. It is the "bitmap" DotMatrix draws
and scrolls.

## When to use

It is a building block of DotMatrix, exported for drawing the same dot text somewhere else: a canvas, a hardware LED
matrix you drive over Web Serial or WebUSB, a pixel-art favicon, or a test that checks the width of a message. For a
display on the page use DotMatrix, which also handles the window, alignment, scrolling and transitions.

## Parameters

- `text` — the string. It is split by code points (`[...text]`), so a character outside the Basic Multilingual Plane
  counts as one character (and is a box unless you give a glyph for it).
- `spacing` — empty columns between characters. Default 1. DotMatrix clamps its own `spacing` prop to 0–4; this
  function takes any number.
- `own` — optional custom glyphs (the `glyphs` map of DotMatrix); they win over the font.

## Returns

A new array of numbers (0–127). Its length is `5 × characters + spacing × (characters − 1)`, and 0 for an empty
string. There is no spacing before the first or after the last character.

## Example

```ts
import { textColumns } from "march/data";

const cols = textColumns("HADİ 14:05");
cols.length;   // 59: ten characters of 5 columns and 9 gaps

// draw the text on a canvas, 4 px per dot
function paint(ctx: CanvasRenderingContext2D, text: string) {
  textColumns(text, 1).forEach((col, x) => {
    for (let row = 0; row < 7; row++) if ((col >> row) & 1) ctx.fillRect(x * 4, row * 4, 3, 3);
  });
}
```

## Common mistakes

- Measuring characters instead of columns: a 16-character window is `16 × 6 − 1 = 95` columns with the default
  spacing, not 80.
- Expecting kerning: every character is exactly 5 columns wide; narrow letters such as `I` or `.` keep empty columns.
- Passing a number: convert and format it first (DotMatrix does this with `format`).
