`glyphOf(ch, own?)` returns the dot pattern of one character in DotMatrix's 5×7 font: an array of 5 numbers, one per
column from left to right, where bit 0 is the top row and bit 6 the bottom row. A set bit is a lit dot. For example
`glyphOf("A")` is `[0x7e, 0x11, 0x11, 0x11, 0x7e]`: the two sides of the A are lit from the second row down, and the
middle columns light the top and the crossbar.

## When to use

It is a building block of DotMatrix, exported for people who draw dot-matrix text elsewhere (a canvas, an LED strip
over Web Serial, a favicon) and want the same letters, or who want to check how a custom glyph comes out. To show text
on a page, use DotMatrix itself; to turn a whole string into columns, use `textColumns`.

## Parameters

- `ch` — one character (a single UTF-16 code unit for the built-in font).
- `own` — optional custom glyphs, the same map DotMatrix takes as `glyphs`. They win over the font. Each glyph is
  either 7 strings of 5 characters (any character other than a space or `.` is lit) or 5 column numbers (only the low
  7 bits are used).

## Returns

A new array of 5 numbers (0–127). Lookup order: your glyph for `ch`, then printable ASCII (32–126), then the extra
characters `ÇĞİÖŞÜçğıöşü°`. Anything else returns a hollow box, `[0x7f, 0x41, 0x41, 0x41, 0x7f]`.

## Example

```ts
import { glyphOf } from "march/data";

const heart = { "♥": [".#.#.", "#####", "#####", ".###.", "..#..", ".....", "....."] };

// print a glyph as text, one row per line, to check its shape
function preview(ch: string): string {
  const cols = glyphOf(ch, heart);
  return Array.from({ length: 7 }, (_, row) => cols.map((c) => ((c >> row) & 1 ? "#" : ".")).join("")).join("\n");
}
preview("♥");
preview("Ş");
```

## Common mistakes

- Reading the array as rows: it is 5 columns; rows are the bits.
- Writing a custom glyph with fewer than 7 strings: missing rows are simply unlit, which shifts nothing but may cut
  descenders you meant to draw.
- Passing a whole string: a text longer than one code unit is not in the font and comes back as a box (unless it is
  a key of `own`). Use `textColumns` for strings.
