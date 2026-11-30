`rgbToHsv(color, hue)` converts a colour from RGB to HSV (hue, saturation, value), the model a colour picker is built
on: it tells you where the colour sits in the picker's square (saturation, value) and on its hue slider. `ColorPicker`
calls it whenever a new value arrives from outside (a typed hex, a palette swatch, the bound signal) to move its
thumbs to the right place.

## When to use

- You have an RGB colour (from `parse`) and need hue, saturation or value to compute with: build a picker, make a colour
  lighter by raising `v`, rotate the hue for a palette.
- The reverse is `hsvToRgb`.

## Parameters

- `color` — `{ r, g, b, a }`: channels 0–255, alpha 0–1.
- `hue` — optional, default 0. The hue to report when the colour has none of its own. Greys (including black and
  white) have saturation 0 and an undefined hue. Pass the picker's current hue so the hue slider does not jump to 0
  when the user drags to white and back.

## Returns

`{ h, s, v, a }`: `h` in degrees from 0 up to (not including) 360, `s` and `v` from 0 to 1, `a` copied from the input.

## Example

```ts
import { rgbToHsv, hsvToRgb, parse } from "march/ui";

const hsv = rgbToHsv(parse("#f2801f")!);
// about { h: 27.6, s: 0.87, v: 0.95, a: 1 }

// a lighter version of the same colour: lower the saturation
const lighter = hsvToRgb({ ...hsv, s: hsv.s * 0.5 });

// a grey keeps the hue you pass in
rgbToHsv({ r: 128, g: 128, b: 128, a: 1 }, 210).h; // 210
```

## Common mistakes

- Expecting a grey to carry a hue: without the second argument it comes back as `h: 0`.
- Reading `s` and `v` as percentages: they are fractions 0–1.
- Passing the result to CSS `hsl()`: HSV and HSL differ; use `format(rgb, "hsl")` for that notation.
