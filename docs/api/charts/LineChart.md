`LineChart` draws one or more lines from rows of objects: revenue per day, response time per minute, temperature per
hour. You say which field is the x value and which fields are the series; the chart works out the axes, the ticks,
the colours, the legend, the tooltip and a hidden data table for screen readers. It is SVG, fills the width of its
container, follows a signal of data with animation, and adds zoom, reference lines, a live sliding window and a range
navigator when you ask for them.

## When to use

- A value changing over a continuous x (time, distance, a number): **LineChart**.
- The same, with the area under the lines filled or stacked to show a total: **AreaChart**.
- Bars and lines on one x axis (orders as bars, margin as a line on a second axis): **ComboChart**.
- Comparing categories (per product, per country): **BarChart**; a ranked "top N": **BarList**.
- A tiny inline trend without axes (in a table cell or a KPI): **Sparkline**.
- How values are distributed, not how they change: **Histogram**.

## How it works

`LineChart` runs once and builds an SVG whose parts are bound to computed values; nothing re-renders.

- **Data:** `data` is an array, a signal or a function returning an array. When it changes, every derived value
  (scales, ticks, paths) updates.
- **x axis type:** detected from the x values: `Date`s or ISO date strings → a time axis, numbers → a linear axis,
  anything else → categories in order. Every x value decides, not only the first: one text among dates (or among
  numbers) makes the whole axis a band axis. `xType` forces one.
- **Series:** `y` is a key, a getter, a `{ key, … }` object or a list of them. Each series gets a palette colour,
  a legend entry (shown when there are two or more), a tooltip line and a table column. Clicking a legend item hides
  or shows that series.
- **Value axis:** from the visible values in the current x range, rounded to nice ticks; `yMin` / `yMax` fix its ends,
  `zero` includes 0. A series with `axis: "right"` adds a second value axis on the right.
- **Size:** without `width` the chart fills its container and redraws on resize. Default height 240.
- **Many points:** above `maxPoints` (default twice the plot width in pixels) a line is downsampled with LTTB, which
  keeps peaks and dips.
- **Motion:** the chart lives in data space. On a change, the domains and every point tween on the motion engine,
  matched by x: appended live data slides in, values morph in place, a hidden series sinks to the baseline. The first
  draw rises from the baseline left to right. Global motion speed, pause and reduced motion (the chart jumps) apply.
- **Interaction:** hovering shows a crosshair and tooltip at the nearest x. `zoom` lets people drag across the plot to
  zoom into an x range. `sync` links the crosshair of charts with the same name.
- All observers, tweens and listeners belong to the component's owner and stop when it is removed.

## Props

- `data` — rows: array, signal or function. `x` — the x field: a key or `(row, i) => value`. Default: the index.
- `y` — series: a key, a getter, `{ key, value?, label?, type?, axis?, curve?, dash?, marker? }`, or a list. Default
  `"y"`. Per series, `value` reads another field than `key`, `axis: "right"` uses the second axis, `dash` is
  `"dashed"`, `"dotted"` or a dash array.
- `series` — labels for legend, tooltip and table: a list aligned with `y`, `{ key: label }`, or one label.
- `xType` — `"time"`, `"linear"` or `"band"` to force the x scale.
- `xFormat`, `format`, `y2Format` — formats of x labels, left values, right values: a pipe name (`"money"`,
  `"percent"`, `"compact"`), `[pipe, ...args]` (`["money", "EUR"]`) or a function. Default `"number"`; time axes pick a
  date format for the span.
- `yMin`, `yMax`, `y2Min`, `y2Max`, `zero` — value axis ranges.
- `xTitle`, `yTitle`, `y2Title` — axis titles. `xLabel` — header of the x column in the data table.
- `grid` — `true` (horizontal lines, default), `false`, `"x"` (vertical only) or `"both"`.
- `curve` — `"linear"` (default), `"smooth"` (monotone: never overshoots the data), `"step"`, `"step-before"`,
  `"step-after"`.
- `markers` — point markers: `true` (circles), `"circle"`, `"square"`, `"diamond"`, `"triangle"`, or `"auto"` (only
  when the points are few).
- `connectNulls` — draw across `null` values. Default `false`: a missing value leaves a gap.
- `marks` — reference lines, bands and notes: `{ y: 100 }`, `{ y: [a, b] }`, `{ y: "average" | "median" | "min" |
  "max", series }`, `{ x }`, `{ x: [from, to] }`, `{ at: [x, y] }`; each with `label`, `color` (theme token), `dash`,
  `axis`, `class`.
- `window` — live data: show the last N rows (`window={100}` or `{ last: 100 }`) or a time span (`{ ms: 60_000 }`)
  while the data keeps growing. Needs x values in ascending order.
- `navigator` — a range navigator under the chart (`true` or its height in px).
- `sync` — a group name; charts with the same name share the crosshair position.
- `zoom` — drag across the plot to zoom; double click, Escape or the reset button resets. `resetLabel` — the button
  text (default "Reset zoom").
- `maxPoints` — downsampling threshold.
- `animate` — `true` (default spring), `false`, an easing name, `{ duration, easing, stagger, delay, enter, update,
  exit }` or a per-series function.
- `legend` — `true`, `false`, `"bottom"`, `"right"`. `tooltip` — `true` (default), `false` or `(point) => content`.
- `title` (SVG title and table caption, default "Chart"), `description`, `empty` (no-data content, default "No
  data"), `colors` (CSS colours per series), `width`, `height`, `export` (`true` for PNG, SVG and CSV buttons, or a
  list / options object), `class`.

## Events

`onSelect(point)` — called on a click on the plot or Enter / Space on the keyboard point. `point` is
`{ index, datum, x, label, values, series, y }`: `datum` is your row, `values` the value of every series at that x.

## Example

```tsx
import { LineChart } from "march/charts";

type Day = { day: string; income: number; spend: number };

function Cashflow(props: { days: Day[]; openDay: (d: Day) => void }) {
  return <LineChart
    data={props.days}
    x="day"                                   // ISO dates: a time axis
    y={["income", { key: "spend", dash: "dashed" }]}
    series={{ income: "Income", spend: "Spending" }}
    format={["money", "USD"]}
    curve="smooth"
    markers="auto"
    zoom
    title="Income and spending"
    marks={[{ y: 5000, label: "Target", color: "success" }, { y: "average", series: "spend" }]}
    onSelect={(p) => p.datum && props.openDay(p.datum as Day)}
  />;
}

// live data: keep the last minute, link the crosshair with a second chart
<LineChart data={$ticks} x="t" y="price" window={{ ms: 60_000 }} navigator sync="market" animate="out" />
```

## Accessibility and keyboard

The SVG carries a `<title>` and `<desc>`; a visually hidden table lists every row and series, so screen readers get
the numbers, not a picture. Tab reaches the plot; ← → (and ↑ ↓) move between points, PageUp / PageDown jump a tenth of
the range, Home / End go to the ends, Enter or Space selects, Escape resets the zoom and hides the tooltip. The tooltip
follows the keyboard point. Legend items are toggle buttons with `aria-pressed`; the navigator's handles are sliders.

## Common mistakes

- Dates as `"01/03/2026"` strings: they are not ISO, so the axis becomes categories. Pass `Date`s or ISO strings
  (`"2026-03-01"`).
- Epoch milliseconds as x (`Date.now()`): numbers give a linear axis with raw numbers. Use `Date`s or set
  `xType="time"`.
- Unsorted x values with `window`: the window only applies to ascending x. Sort first.
- Mutating `data` in place (`$rows.push(r)`): assign a new array so the chart sees the change.
- Expecting `yMin={3}` to give exactly 3: the axis is still rounded outwards to nice ticks.
- Several series with very different ranges on one axis: put the second one on `axis: "right"`.
- Passing a theme token to `colors`: it takes CSS colours (`"#e11d48"`, `"var(--m-chart-3)"`); tokens go to `marks`.
