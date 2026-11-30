`parse(input)` reads a CSS colour string and gives you its red, green, blue and alpha numbers, or `null` when the text
is not a colour it understands. It is the entry point of the colour maths behind `ColorPicker` and `GradientEditor`:
everything the user types or pastes goes through it before it becomes a position in the picker. Use it when you need the
numbers of a colour (to compute a contrast, to mix, to format it differently) or just to ask "is this a valid colour?".

## When to use

- You have a colour as text and need `{ r, g, b, a }`: for `contrastOf`, `mix`, `rgbToHsv` or `format`.
- You validate user input: `parse(text) !== null`.
- To go the other way (numbers to text) use `format`. To turn a theme token such as `brand-orange` into a colour first,
  use `resolveColor`.

## Parameters

- `input` — the text. Understood forms: hex with 3, 4, 6 or 8 digits (`#f80`, `#f2801f`, `#f2801f80`), `rgb()` /
  `rgba()`, `oklab()`, `oklch()`, `hsl()` / `hsla()` (comma or space separated, optional `/ alpha`), and the three
  keywords `black`, `white` and `transparent`, and any other CSS colour name (`red`, `rebeccapurple`), which the
  browser's canvas resolves. Case and surrounding spaces do not matter.

## Returns

`{ r, g, b, a }` with `r`, `g`, `b` as numbers 0–255 (not rounded; out-of-range OKLab / OKLCH colours are clamped) and
`a` from 0 to 1. `null` for anything else. Without a canvas (server-side rendering, a test without a DOM) only the
three keywords above work as names.

## Example

```ts
import { parse } from "march/ui";

parse("#f2801f");              // { r: 242, g: 128, b: 31, a: 1 }
parse("hsl(24 87% 54% / 50%)"); // about { r: 240, g: 117, b: 36, a: 0.5 }
parse("white");                // { r: 255, g: 255, b: 255, a: 1 }

const ok = parse(userText) !== null;
```

## Common mistakes

- Relying on a colour name where there may be no DOM: names go through the browser's canvas, so on the server
  `parse("red")` is `null` (only `black`, `white` and `transparent` are built in). Use hex for values that must
  parse everywhere.
- Passing a theme token (`"primary"`, `"brand-blue"`): not a colour, so `null`. Use `resolveColor(token, element)`.
  A token that is also a CSS name (`"gold"`) is read as the name by `parse`; `resolveColor` asks the theme first.
- Passing `var(--x)`, `color-mix()` or `currentColor`: not supported, `null`.
- The name is generic and it is exported from `march/ui` next to `format` and `mix`; import it under an alias if
  your module already has a `parse`.
