`format(color, kind)` writes a colour given as numbers back into CSS text: `#f2801f`, `rgb(242 128 31)` or
`hsl(24 87% 54%)`. It is the inverse of `parse`, and it is what `ColorPicker` uses to produce the value you bind to
(its `format` prop picks `"hex"`, `"rgb"` or `"hsl"`). Colours are plain `{ r, g, b, a }` objects, so formatting is
a pure function with no DOM involved.

## When to use

- You have `r g b a` numbers (from `parse`, `mix`, `hsvToRgb`) and need a string for CSS, storage or display.
- You want to convert a colour between notations: `format(parse(text)!, "hsl")`.
- Not for gradients: `gradientCss`. Not for theme tokens: `resolveColor`.

## Parameters

- `c` — `{ r, g, b, a }`: channels 0–255, alpha 0–1. Fractions are fine; they are rounded when written.
- `f` — `"hex"` (default), `"rgb"` or `"hsl"`.
- `hue` — only for `"hsl"`: the hue (0–360) to write for greys, which have none of their own (white, black, grey would
  otherwise always say `hsl(0 …)`). Colours that have a hue ignore it.

## Returns

A string. Alpha is rounded to two decimals and written only when it is below 1:

- `"hex"`: `#rrggbb`, or `#rrggbbaa` with alpha. Channels are clamped to 0–255.
- `"rgb"`: `rgb(r g b)` or `rgb(r g b / a)`, space-separated modern syntax.
- `"hsl"`: `hsl(h s% l%)` or `hsl(h s% l% / a)`, with h, s, l rounded to whole numbers.

## Example

```ts
import { parse, format } from "march/ui";

const c = parse("#f2801f")!;

format(c);                       // "#f2801f"
format(c, "rgb");                // "rgb(242 128 31)"
format(c, "hsl");                // "hsl(28 89% 54%)"
format({ ...c, a: 0.5 }, "hex"); // "#f2801f80"
format({ r: 128, g: 128, b: 128, a: 1 }, "hsl", 210); // "hsl(210 0% 50%)"
```

## Common mistakes

- Forgetting that the return value of `parse` can be `null`; handle it before calling `format`.
- Expecting `rgb()` with commas (`rgb(242, 128, 31)`): the output uses spaces.
- Round-tripping hsl text and expecting identical digits: rounding to whole numbers loses precision.
- The name is generic (`march/ui` also exports `parse` and `mix`); alias it if it collides with your own.
