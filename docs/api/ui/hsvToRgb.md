`hsvToRgb(color)` converts a colour from HSV (hue, saturation, value) to RGB. HSV is how a colour picker thinks: the
square you drag in is saturation (left to right) and value, i.e. brightness (bottom to top), and the slider next to it is
the hue. `ColorPicker` keeps the colour in that form while you drag and converts to RGB only to paint and to write the
value.

## When to use

- You build your own picker or colour animation and have `h`, `s`, `v` numbers: convert them to show or save the colour.
- The reverse conversion is `rgbToHsv`. To get text, pass the result to `format`.
- To drive a hue-only rainbow you can also use `hsl()` in CSS directly; this function gives you numbers to compute with.

## Parameters

- `color` — an `Hsva` object: `h` hue in degrees 0–360, `s` saturation 0–1, `v` value 0–1, `a` alpha 0–1. Alpha is
  copied through unchanged.

## Returns

An `Rgba` object `{ r, g, b, a }`: `r`, `g`, `b` are numbers 0–255 and are not rounded (`format` rounds when it writes
text).

## Example

```ts
import { hsvToRgb, format } from "march/ui";

// full orange hue, 87% saturated, 95% bright
const rgb = hsvToRgb({ h: 27, s: 0.87, v: 0.95, a: 1 });
format(rgb); // "#f2801f" (about)

hsvToRgb({ h: 0, s: 1, v: 1, a: 1 });   // pure red: { r: 255, g: 0, b: 0, a: 1 }
hsvToRgb({ h: 200, s: 0, v: 0.5, a: 1 }); // a grey: hue does not matter when s is 0
```

## Common mistakes

- Using percentages (`s: 87`) instead of fractions (`s: 0.87`).
- Confusing HSV with HSL: in HSV `v: 1` is the brightest version of the hue, not white. For `hsl()` text use `format(…, "hsl")`.
- Expecting round-trips through `rgbToHsv` to keep the hue of greys: pass the previous hue as its second argument.
