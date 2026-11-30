`gradientCss(gradient)` turns a gradient described as data into the CSS string a browser understands. The object has
a `type` (`"linear"`, `"radial"` or `"conic"`), an `angle` in degrees and a list of colour `stops`; the function writes
`linear-gradient(120deg, #f2801f 0%, #a3338c 100%)` or the radial / conic equivalent. `GradientEditor` calls it on every
change to paint its preview and to produce the value you bind to.

## When to use

- You keep a gradient as a `Gradient` object (to edit it, animate its angle, add stops) and need CSS for a `background`
  or a CSS variable.
- You have a CSS string and want the object: `parseGradient`. A colour at a point: `colorAt`.
- If the gradient is written once and never changes, just write the CSS string yourself.

## Parameters

- `g` — a `Gradient`: `{ type, angle, stops }`. Each stop is `{ color, at }`: `color` is any CSS colour string and `at`
  is a percentage.

## Returns

A CSS image string:

- `linear`: `linear-gradient(<angle>deg, stops)`.
- `radial`: `radial-gradient(circle, stops)`. The angle is ignored; the shape is always a centred circle.
- `conic`: `conic-gradient(from <angle>deg, stops)`.

Stops are written as `color position%`, sorted by position (the input array is not changed), and the numbers are
rounded to one decimal (`33.3%`).

## Example

```tsx
import { gradientCss, type Gradient } from "march/ui";

let $angle = 120;

function Banner() {
  const spec = (): Gradient => ({
    type: "linear",
    angle: $angle,
    stops: [{ color: "#f2801f", at: 0 }, { color: "#a3338c", at: 100 }],
  });
  return <div style={{ background: gradientCss(spec()), height: "8rem" }} />;
}
```

## Common mistakes

- Putting a theme token such as `"brand-orange"` in `color`: the string is written as is, so the browser sees invalid
  CSS and drops the whole `background`. Use real CSS colours, or turn tokens into colours with `resolveColor` first.
- Expecting `repeating-*` gradients or a radial shape other than a circle: only the three forms above are written.
- Expecting the angle to matter for `radial`: it does not.
