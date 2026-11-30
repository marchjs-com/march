`colorAt(gradient, position)` answers "what colour does this gradient have at 37%?". It reads the gradient's colour stops,
finds the two stops around the position and blends them linearly, so the result is the colour you would see if you
sampled the painted gradient at that point. `GradientEditor` uses it when you click the stop bar: the new stop starts
with exactly the colour that was already there, so adding a stop does not change how the gradient looks.

## When to use

- You hold a `Gradient` object (see `parseGradient`) and need a plain colour from it: a stop you insert, a swatch that
  samples a gradient, a legend or a heat-map scale built from two or three stops.
- To get the CSS of the whole gradient, use `gradientCss`. To turn a CSS string into the object, use `parseGradient`.

## Parameters

- `g` — a `Gradient`: `{ type, angle, stops }`, where every stop is `{ color, at }` and `at` is a percentage 0–100. The
  stops may come in any order; `colorAt` sorts a copy. `type` and `angle` do not matter here, only the stops.
- `at` — the position in percent. Below the first stop you get the first stop's colour, above the last one the last
  stop's colour.

## Returns

A colour string: `#rrggbb`, or `#rrggbbaa` when the blended alpha is below 1. The blend is done per channel in sRGB
(red, green, blue and alpha each move in a straight line), the same maths as `mix`, not in OKLab like the motion engine.
A gradient with no stops gives `"transparent"`. A stop whose colour cannot be parsed counts as opaque black. Two stops at the same position are fine (no division by zero): exactly there the
earlier one's colour is returned, just after it the later one's.

## Example

```ts
import { colorAt, parseGradient } from "march/ui";

const g = parseGradient("linear-gradient(90deg, #000000 0%, #ffffff 100%)")!;

colorAt(g, 0);   // "#000000"
colorAt(g, 50);  // "#808080": halfway between black and white
colorAt(g, 150); // "#ffffff": past the last stop, the last colour holds

// Insert a stop that looks exactly like the gradient at 30%
const withStop = { ...g, stops: [...g.stops, { color: colorAt(g, 30), at: 30 }] };
```

## Common mistakes

- Passing a gradient with no stops: `parseGradient` never returns one (it needs at least two), but a hand-built
  object with `stops: []` gives `"transparent"`, not a colour you may have expected.
- Giving a theme token (`"brand-orange"`) as a stop colour: it does not parse and counts as black. Resolve it with
  `resolveColor` first.
- Expecting the blend to look like the browser's gradient when the colours have alpha: the channels are blended
  without premultiplying alpha, so semi-transparent stops can differ slightly from the painted result.
