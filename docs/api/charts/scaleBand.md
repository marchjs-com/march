`scaleBand` places categories on an axis. For a bar chart of "Mon, Tue, Wed" you need an x position and a width for each
bar, with a little space between bars and at the ends. `scaleBand` computes them from the list of categories and the pixel
range.

## When to use

- The category axis of bar charts, grouped bars, heatmap rows and columns, box plots.
- Numbers: **scaleLinear**. Dates: **scaleTime**.

## How it works

`scaleBand(domain, range, { paddingInner, paddingOuter })` divides the range into one equal step per category. Each step
holds a band (the drawn width) and a gap:

- `paddingInner` (default 0.2) — the share of a step that is empty space between bands.
- `paddingOuter` (default 0.1) — space before the first and after the last band, in steps.

Members:

- `s(value)` — the left (start) edge of the band; `NaN` for a value that is not in the domain.
- `s.bandwidth` — the width of each band.
- `s.step` — the distance from one band start to the next.
- `s.center(value)` — the middle of the band (where to put a label or a dot).
- `s.invert(px)` — the category nearest to a pixel position, clamped to the first/last one; `undefined` for an empty
  domain.
- `s.domain`, `s.range`.

With `["a", "b", "c"]` on `[0, 300]` and the defaults, `step` is 100, `bandwidth` is 80 and the bands start at 10, 110 and
210. Domain values are compared by identity, so use strings or numbers.

## Parameters

- `domain` — the categories in display order.
- `range` — `[start, end]` in pixels.
- `options` — `{ paddingInner?, paddingOuter? }`.

## Returns

A `BandScale`.

## Example

```tsx
import { scaleBand, scaleLinear } from "march/charts";

const sales = { Mon: 12, Tue: 30, Wed: 22 };
const days = Object.keys(sales) as (keyof typeof sales)[];
const x = scaleBand(days, [0, 300], { paddingInner: 0.3 });
const y = scaleLinear([0, 40], [140, 0]);

export const Columns = () => (
  <svg viewBox="0 0 300 160">
    {days.map((d) => (
      <g>
        <rect x={x(d)} width={x.bandwidth} y={y(sales[d])} height={140 - y(sales[d])} fill="var(--m-accent)" />
        <text x={x.center(d)} y="156" text-anchor="middle">{d}</text>
      </g>
    ))}
  </svg>
);
```

## Common mistakes

- Using `s(value)` as the centre: it is the left edge; use `center`.
- Duplicate values in the domain: only the last occurrence is found.
- Looking up a value that is not in the domain: `NaN` (draws nothing, silently).
