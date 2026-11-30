`symbolPath(shape, r)` returns the SVG path (the `d` attribute) of a point symbol: a circle, square, diamond or triangle,
centred on `0,0`. The size is chosen so that every shape has the same area as a circle of radius `r`, so a diamond and a
circle with the same `r` look equally big. `ScatterChart` draws each point with it (and the ring around the focused
point). Use it when you draw your own markers or a legend that must match the chart's symbols.

## Parameters

- `shape` — `"circle"`, `"square"`, `"diamond"` or `"triangle"` (the `PointShape` type). Any other value draws a circle.
- `r` — the radius of the circle with the same area, in the units of your SVG. A value that is not greater than 0 (0,
  negative, `NaN`) returns an empty string, which draws nothing.

## Returns

A path string with coordinates rounded to two decimals. Put it on a `<path d=...>` and move the symbol with `transform`
(`translate(x, y)`): the path is centred on the origin so that translating places its centre.

- circle: a circle of radius `r`.
- square: side about `1.77 × r`.
- diamond: a square turned 45°, half-diagonal about `1.25 × r`.
- triangle: an upright equilateral triangle whose centre of mass sits at the origin.

## Example

```tsx
import { For } from "march";
import { symbolPath, type PointShape } from "march/charts";

// A hand-made legend that matches a ScatterChart with shape="auto"
const shapes: PointShape[] = ["circle", "square", "diamond", "triangle"];
const labels = ["Cats", "Dogs", "Birds", "Fish"];

function Legend() {
  return (
    <ul>
      <For each={shapes}>
        {(shape, i) => (
          <li>
            <svg width="16" height="16" viewBox="-8 -8 16 16" aria-hidden="true">
              <path d={symbolPath(shape(), 5)} fill="currentColor" />
            </svg>
            {labels[i()]}
          </li>
        )}
      </For>
    </ul>
  );
}
```

## Common mistakes

- Forgetting to translate: all symbols are drawn around `0,0`, so without `transform="translate(x, y)"` or a
  `viewBox` centred on the origin only a quarter is visible.
- Expecting equal side lengths: the shapes are matched by area, not by width.
- Passing `r = 0` for a hidden point: it gives `""`, which is what you want for "draw nothing".
