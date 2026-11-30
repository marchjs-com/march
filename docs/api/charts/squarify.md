`squarify` computes a treemap layout: it divides a rectangle into one smaller rectangle per value, with areas proportional
to the values, trying to keep every rectangle as close to a square as possible (the "squarified" algorithm), because
squares are easier to compare by eye than long slivers.

## When to use

- Laying out the children of one hierarchy node into the space of their parent: `squarify(children.map(c => c.value), rect)`,
  then repeat inside each child for nested treemaps.
- Showing parts of a whole by angle instead: **partition**.

## How it works

It sorts the values from largest to smallest internally, but returns the rectangles in the order of your `values`
(`result[i]` belongs to `values[i]`). It then fills the rectangle row by row: along the shorter side it adds items to the
current row as long as the worst aspect ratio in the row keeps improving, then starts a new row in the remaining space.
Negative values count as 0. A zero-value item gets a rectangle of zero width and height at the origin of `r`.

If all values are 0, or the rectangle has no width or height, every result is an empty rect `{ x, y, w: 0, h: 0 }` at the
rectangle's origin. The total area of the results equals the area of `r`; no padding or gaps are added (inset the results
yourself for gutters). Values are not rounded.

## Parameters

- `values` — one number per item.
- `r` — `{ x, y, w, h }`: the area to fill.

## Returns

`Rect[]` (`{ x, y, w, h }`), same order and length as `values`.

## Example

```tsx
import { squarify } from "march/charts";

const items = [
  { name: "Rent", value: 1200 },
  { name: "Food", value: 600 },
  { name: "Travel", value: 300 },
  { name: "Other", value: 100 },
];
const rects = squarify(items.map((i) => i.value), { x: 0, y: 0, w: 400, h: 240 });

export const Tiles = () => (
  <svg viewBox="0 0 400 240">
    {rects.map((r, i) => (
      <g>
        <rect x={r.x + 1} y={r.y + 1} width={Math.max(0, r.w - 2)} height={Math.max(0, r.h - 2)} fill={`var(--m-cat-${i + 1})`} />
        <text x={r.x + 6} y={r.y + 18}>{items[i]!.name}</text>
      </g>
    ))}
  </svg>
);
```

## Common mistakes

- Expecting the result sorted by size: it follows your input order.
- Hiding labels: tiny rectangles still get a rectangle; hide text when `w` or `h` is small.
- Passing nodes instead of numbers.
