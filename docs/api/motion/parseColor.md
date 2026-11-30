`parseColor(input, out, i?)` turns a CSS colour string into four numbers in the form the motion engine mixes colours
in: OKLab lightness and two colour axes, each multiplied by the alpha, plus the alpha itself. You hand it an array to
fill, and it returns `true` if it understood the colour or `false` if it did not. It is the entry point of the engine's
colour handling: `mixColor`, colour tracks in `animate` and WebGL uniforms all start here.

It is a building block. In app code you rarely need the numbers; use `mixColor` to blend, or `animate` to animate a
colour.

## When to use

- Ask "is this string a colour the engine can animate?" and get its channels: **parseColor**.
- Blend two colours into a string: **mixColor**.
- Feed a colour to canvas or WebGL: parse it, then convert with the engine's `oklabToRgba` helper (internal).

## How it works

The input is trimmed and lower-cased. These forms are recognised: hex with 3, 4, 6 or 8 digits, `rgb()` / `rgba()`
(numbers 0..255 or percentages, optional alpha after a `/` or a fourth value), `oklab(L a b / alpha)`,
`oklch(L C h / alpha)` (hue in degrees) and the words `transparent`, `black`, `white`. Percentages are scaled against
the channel's range and `none` counts as 0. The colour is converted to OKLab, and then every channel is premultiplied by
the alpha, so a half-transparent red is stored as half of the red's values with `alpha = 0.5`. Premultiplying makes
mixing with a transparent colour fade cleanly instead of passing through grey.

## Parameters

- `input` - the colour string.
- `out` - a `number[]` or `Float64Array` that receives `[L·α, a·α, b·α, α]`. It must have room for four numbers from `i`.
- `i` - where in `out` to start writing (default `0`); lets one array hold several colours (`i = 0, 4, 8, ...`).

## Returns

`true` and `out` filled, or `false` and `out` untouched. Anything else returns `false`: `hsl()`, `hwb()`, `color()`,
`var(--x)`, `currentColor` and colour names other than the three above (`"red"`, `"tomato"`).

## Example

```ts
import { parseColor, mixColor } from "march/motion";

const c = [0, 0, 0, 0];
if (parseColor("#ff000080", c)) {
  // c is [L*α, a*α, b*α, α]; the alpha is 0x80 / 255, about 0.5
  console.log(c[3]); // 0.502
}

// two colours in one array: the second starts at index 4
const two = new Float64Array(8);
parseColor("oklch(0.7 0.15 200)", two, 0);
parseColor("transparent", two, 4);

// before animating, check the colour is one the engine can blend
const ok = parseColor(userColor, [0, 0, 0, 0]);
const shown = ok ? mixColor(userColor, "#ffffff", 0.2) : userColor;
```

## Common mistakes

- Reading `out[0..2]` as plain Lab values: they are multiplied by alpha. Divide by `out[3]` (when it is above 0) first.
- Ignoring the return value: for `"red"` or `hsl(...)` it is `false` and `out` was not written.
- Passing an `out` that is too short: reading past the end of a typed array gives `undefined` and writes are dropped.
