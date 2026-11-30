`parseGradient(css)` reads a CSS gradient string and gives you the same gradient as data: `{ type, angle, stops }`. It
is the inverse of `gradientCss`. It understands what `gradientCss` writes and the usual hand-written forms, so a value
copied from a design tool or an old stylesheet can be loaded into `GradientEditor` or edited in code. If the text is
not a gradient it returns `null` instead of throwing.

## When to use

- You received a gradient as text (a saved setting, user input, a theme file) and want to inspect or change its stops.
- You need to check whether a string is a gradient `GradientEditor` can open: a `null` result says it cannot.
- For the opposite direction use `gradientCss`; for a colour at a position use `colorAt`.

## Parameters

- `css` — the string, such as `linear-gradient(to right, #f00, #00f)`. Surrounding whitespace is fine and the function
  name is case-insensitive.

## Returns

A `Gradient` or `null`.

- `type`: `"linear"`, `"radial"` or `"conic"`. A `repeating-` prefix is kept as `repeating: true`.
- `shape`: radial only, present when the text has one: the shape / size / position text before the stops
  (`"ellipse at 30% 40%"`).
- `angle`: degrees, normalised to 0–360. Linear accepts `deg`, `turn`, `rad` and `to top / right / bottom left` and so
  on; with no direction it is 180 (CSS "to bottom"). Conic reads `from <n>deg`, otherwise 0. Radial gives 0 (its direction is the `shape`).
- `stops`: `{ color, at }` with `at` clamped to 0–100. A stop without a position is spread evenly between its
  neighbours (the first is 0, the last 100). A stop with two positions (`red 10% 30%`) becomes two stops. Stops with a
  colour that does not parse or a position in `px` are skipped. Stops are not sorted.

`null` comes back when the text is not a linear / radial / conic gradient or fewer than two usable stops remain.

## Example

```ts
import { parseGradient, gradientCss } from "march/ui";

const g = parseGradient("linear-gradient(to right, #f2801f, #ffd27a 40%, #a3338c)");
// { type: "linear", angle: 90, stops: [
//   { color: "#f2801f", at: 0 }, { color: "#ffd27a", at: 40 }, { color: "#a3338c", at: 100 } ] }

if (g) {
  g.angle = 45;                // change one thing
  const css = gradientCss(g);  // "linear-gradient(45deg, #f2801f 0%, #ffd27a 40%, #a3338c 100%)"
}
parseGradient("url(photo.png)"); // null
```

## Common mistakes

- Not checking for `null` before reading `.stops`.
- Expecting everything in the text to survive: the type, angle, a radial `shape` and `repeating-` are kept, but colour
  hints and `px` positions are lost.
- Expecting theme tokens to parse: `brand-orange` is not a CSS colour; only colours `parse` understands are kept.
