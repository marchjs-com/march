`mix(a, b, t)` blends two colours: at `t = 0` you get `a`, at `t = 1` you get `b`, at `0.5` the colour halfway between.
Each of red, green, blue and alpha moves in a straight line from one colour to the other, in sRGB. `colorAt` uses it to
find the colour of a gradient between two stops, and you can use it for hover tints, a tint scale or a two-colour
heat map.

## When to use

- You need an in-between colour of two known colours, as numbers.
- A colour at a position of a whole gradient: `colorAt`. Animated colour transitions between states: the motion engine
  (it blends in OKLab, which looks smoother).
- To lighten towards white or darken towards black, mix with `{ r: 255, g: 255, b: 255, a: 1 }` or black.

## Parameters

- `a`, `b` — `{ r, g, b, a }` colours (channels 0–255, alpha 0–1), for instance from `parse`.
- `t` — the amount of `b`: 0 gives `a`, 1 gives `b`. It is not clamped: `-0.5` or `1.5` extrapolate past the ends
  and can leave the 0–255 range.

## Returns

A new `{ r, g, b, a }`. The channels are not rounded; `format` rounds them when it writes text.

## Example

```ts
import { mix, parse, format } from "march/ui";

const orange = parse("#f2801f")!;
const purple = parse("#a3338c")!;

format(mix(orange, purple, 0.5));            // "#cb5a56"
const white = { r: 255, g: 255, b: 255, a: 1 };
format(mix(orange, white, 0.8));             // a light tint of the orange
```

## Common mistakes

- Passing colour strings instead of `Rgba` objects: run them through `parse` first.
- Mixing semi-transparent colours and expecting the browser's premultiplied result: alpha is blended as its own channel.
- Using values of `t` outside 0–1 without clamping them yourself.
- The name is generic; `march/ui` also exports `parse` and `format`. Alias on a collision.
