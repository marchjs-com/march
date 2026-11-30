`ScatterChart` plots every row of data as a point at (x, y), so you can see whether two numbers are related: height and
weight, price and rating, ad spend and sales. Add a third number with `size` and the points become bubbles whose area is
proportional to it. Colour and shape the points by a `group` (one series per group, with a legend that toggles it) and
draw a least-squares `trend` line with its r² to see how strong the relation is. The x axis can also be time.

## When to use

- Two numeric measures per item, looking for a relationship, clusters or outliers: **ScatterChart**.
- A third measure on top of that (population, revenue): give it `size` for a bubble chart.
- A value that changes over an ordered x (a time series of one measure): a line chart; many tiny trends: **Sparkline**.
- Counts or sums per category: a bar chart; the spread inside a category: **BoxPlot**.

## How it works

`ScatterChart` runs once and returns an element; every prop accepts a plain value or a signal / function. Each row is a
point, drawn from a keyed list: new points grow in, points glide to new positions and sizes when the data changes, and
points that disappear shrink away.

- **Data.** `data` is a list of rows; `x` and `y` (default keys `"x"` and `"y"`) read the numbers (a key or a getter).
  Rows where x or y is not a finite number are skipped. A time axis is detected when the x of the first 20 rows are all dates
  (`xType` forces `"linear"` or `"time"`).
- **Identity.** A point's identity decides which point moves where when data changes. Give `key` (a key or getter),
  or `label`, or it falls back to the row index. Equal identities get a `#1`, `#2` suffix.
- **Bubbles.** With `size`, the radius is chosen so that *area* follows the value, between the radii in
  `sizeRange` (default `[4, 26]` px); a row without a size gets the smallest radius, and if all sizes are equal the middle
  one. Without `size`, every point has `radius` (default 5).
- **Groups.** `group` assigns each point to a series; every value gets a colour from the palette (or `colors`) and a
  toggle in the legend (shown when there are two or more groups, or `legend={true}`; `legend={false}` hides it).
  `groupLabels` maps group values to display names. `shape` sets the symbol: `"circle"` (default), `"square"`,
  `"diamond"`, `"triangle"`, a list by group, or `"auto"` to cycle through the four so groups differ by shape as well
  as by colour.
- **Axes.** Both axes are rounded to nice ticks that cover the data; `xMin`, `xMax`, `yMin`, `yMax` fix an end. The
  `grid` shows lines both ways by default, or only `"x"` / `"y"`. `xTitle` and `yTitle` label the axes.
- **Trend.** `trend` (or `"linear"`) fits an ordinary least-squares line `y = slope × x + intercept` to the visible points of
  each group and draws it across their x range, with the r² at its end (`trendLabel`: `false` hides, or
  `(fit) => text`). See `linearFit`.
- **Marks.** `marks` draws reference lines and bands: `{ x: 50 }`, `{ y: 100 }`, `{ y: "average" }`, or a note on a
  point `{ at: [x, y], label }`: useful for quadrants and targets.
- **Hover.** The pointer picks the point nearest to it (distance to the edge of each point), so small points are easy to
  hit.

## Props

- `data`, `x`, `y`, `size`, `sizeRange`, `radius`, `group`, `groupLabels`, `label`, `key`, `shape`, `xType` — data and look (above).
- `xFormat` — x labels (a pipe name, `[pipe, ...args]` or a function). `format` — y values (default `"number"`);
  `sizeFormat` — size values.
- `xMin`, `xMax`, `yMin`, `yMax`, `grid`, `xTitle`, `yTitle` — axes.
- `trend`, `trendLabel`, `marks` — as above.
- `xLabel`, `yLabel`, `sizeLabel` — headers in the tooltip and the hidden table (default: the keys you passed).
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `animate`, `title`, `description`, `empty`, `legend`, `colors`, `class`, `width`, `height`, `export` — shared chart props.

## Events

- `onSelect(point)` — click, or Enter / Space on the focused point. `point` is
  `{ index, key, datum, x, y, size, group, label }`: `index` is the row's position in `data`, `datum` the row, `x`
  the original x value (a `Date` for time rows), `group` is `null` when you gave no `group`.

## Example

```tsx
import { ScatterChart } from "march/charts";

function Countries() {
  let $trend = true;
  const countries = [
    { name: "Aland", gdp: 12, life: 71, pop: 10, region: "North" },
    { name: "Borea", gdp: 25, life: 76, pop: 40, region: "North" },
    { name: "Cabo", gdp: 8, life: 66, pop: 25, region: "South" },
    { name: "Dara", gdp: 31, life: 79, pop: 80, region: "South" },
    { name: "Elmo", gdp: 18, life: 73, pop: 15, region: "South" },
  ];
  return (
    <div>
      <label><input type="checkbox" checked={$trend} on:change={(e) => ($trend = e.currentTarget.checked)} /> Trend lines</label>
      <ScatterChart
        data={countries} x="gdp" y="life" size="pop" group="region" label="name" shape="auto" trend={$trend}
        xTitle="GDP per person (k$)" yTitle="Life expectancy" xLabel="GDP" yLabel="Life" sizeLabel="Population (M)"
        marks={[{ y: "average", label: "Average" }]}
        onSelect={(p) => console.log(p.label, p.x, p.y)}
        title="Wealth and life expectancy"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home / End and PageUp / PageDown move
through the points in order along the x axis (a ring marks the focused point and the tooltip follows), Enter or Space
selects, Escape hides the tooltip. A hidden table lists name, group, x, y and size (the columns you used). Groups differ by shape too if you
use `shape="auto"`, so colour is not the only cue.

## Common mistakes

- Reading `size` as radius: it is area, so a value twice as big is a bubble about 1.4 times as wide.
- Strings as numbers (`"12,5"`): values must be numbers or strings that `Number()` accepts (`"12.5"`), otherwise the row is skipped.
- Expecting `trend` to include hidden groups: it fits the visible points of each group.
- Forgetting `key` for live data without `label`: points are matched by row index, so inserting a row in the middle
  makes other points glide to new positions.
