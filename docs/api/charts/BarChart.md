`BarChart` compares amounts across categories with bars: sales per weekday, users per language, tickets per team. One
series gives one bar per category; several series stand side by side (grouped) or on top of each other (`stacked`);
`horizontal` lays the bars down, which suits long category names. Data can be a signal: when it changes, bars glide to
their new size, new categories grow in from the baseline and removed ones sink away. Axes, legend, tooltip, value
labels and a hidden data table come with it.

## When to use

- Amounts per category (a handful to a few dozen categories): **BarChart**.
- A ranked "top N" list with labels and values, no axes: **BarList** (lighter, readable on phones).
- Values along time or a continuous x: **LineChart** / **AreaChart**; bars and lines together: **ComboChart**.
- Shares of one whole: a stacked BarChart, or **PieChart** for a few parts.
- How raw values are distributed: **Histogram** (it bins the values for you).

## How it works

`BarChart` runs once and builds an SVG. Bars are a keyed list (`category|series`): each bar's position and size are
computed values, so a data change only writes the attributes of bars whose geometry changed.

- **Categories** come from `x` (a key or getter; default the row index), in the order of the rows. They are always a
  band scale: numbers or dates are treated as labels.
- **Series** come from `y` (a key, a getter or a list); `series` names them. With two or more series a legend appears;
  its items toggle series.
- **Value axis:** from 0 to the largest (and down to the smallest negative) value, or to the largest stacked total;
  rounded to nice ticks. `yMin` / `yMax` fix its ends. Negative values go below the zero line (in a stack, negatives
  stack downwards).
- **Layout:** vertical bars by default; `horizontal` (or `orientation="horizontal"`) puts categories on the y axis.
  Category labels thin out when they do not fit.
- **Size:** fills the container width unless `width` is set; default height 260.
- **Motion:** bars grow from the baseline (one category after another with `stagger`), glide to new values and sink
  before they are removed; value labels ride on the bar ends. On the motion engine clock: global speed, pause and
  reduced motion apply.

## Props

- `data` — rows: an array, signal or function returning one.
- `x` — the category: a key or `(row, i) => value`. Default: the index.
- `y` — a series key or getter, or a list of them. Default `"y"`.
- `series` — series labels: a list aligned with `y`, `{ key: label }`, or one label.
- `stacked` — stack the visible series in one bar per category.
- `horizontal` / `orientation` — categories on the y axis, bars grow to the right (`"vertical"` is the default).
- `labels` — value labels on the bars: `true` / `"outside"` (past the end), `"inside"` (inside the bar) or `false`
  (default).
- `marks` — reference lines, bands and statistics on the value axis (vertical bars): `{ y: 100 }`, `{ y: [a, b] }`,
  `{ y: "average", series }`, `{ x: ["Mar", "May"] }`; with `label`, `color` (theme token), `dash`.
- `xFormat` / `format` — formats of the category labels and of the values: a pipe name, `[pipe, ...args]` or a
  function. `format` defaults to `"number"`.
- `yMin` / `yMax` — value axis range (still rounded to nice ticks).
- `grid` — grid lines along the value axis. Default `true`.
- `animate` — `true` (default spring), `false`, an easing name, `{ duration, easing, stagger, delay, enter, update,
  exit }` or `({ index, key, phase }) => …`.
- `legend` — `true`, `false`, `"bottom"` or `"right"`; shown by default with two or more series.
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `title` (default "Chart"), `description`, `xLabel` (table header of the category column), `empty` (default "No
  data"), `colors` (CSS colours per series), `width`, `height`, `export`, `class`.

## Events

`onSelect(point)` — a click on a category, or Enter / Space on the keyboard one. `point` is
`{ index, datum, x, label, values, series, y }`: `datum` is your row, `values` every series' value there.

## Example

```tsx
import { BarChart } from "march/charts";

type Week = { day: string; shop: number; online: number };

function WeeklySales(props: { week: Week[]; openDay: (d: Week) => void }) {
  let $stacked = false;
  return <section>
    <button on:click={() => { $stacked = !$stacked; }}>{$stacked ? "Group" : "Stack"}</button>
    <BarChart
      data={props.week}
      x="day"
      y={["shop", "online"]}
      series={{ shop: "In store", online: "Online" }}
      stacked={$stacked}                // bars glide between grouped and stacked
      format={["money", "USD"]}
      labels={$stacked ? false : "outside"}
      marks={[{ y: "average", series: "online", label: "Avg online" }]}
      title="Weekly sales"
      onSelect={(p) => p.datum && props.openDay(p.datum as Week)}
    />
  </section>;
}

// long names read better lying down
<BarChart data={langs} x="name" y="users" horizontal legend={false} height={320} />
```

## Accessibility and keyboard

The SVG has a `<title>` and `<desc>`, and a visually hidden data table carries every value, so screen readers get the
numbers. Tab reaches the plot; ← → (also ↑ ↓) move between categories, PageUp / PageDown jump a tenth, Home / End go to
the first / last, Enter or Space selects; the tooltip follows the keyboard. Legend items are toggle buttons with
`aria-pressed`. Do not rely on colour alone to tell series apart in print: keep the legend and the labels.

## Common mistakes

- Expecting a time axis for dates in `x`: categories are labels; for many dates use a LineChart or a ComboChart.
- Dozens of categories in a vertical chart: labels thin out and bars get thin. Use `horizontal`, a BarList, or
  aggregate first.
- Stacking series that are not parts of one total: the stacked height then means nothing.
- `marks` on a horizontal chart: reference marks are drawn for vertical bars.
- Mutating `data` in place: assign a new array so the bars glide to the new values.
