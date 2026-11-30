`Histogram` shows how values are spread: how many deliveries took 10–15 minutes, how many took 15–20, and so on. You
give it the raw values (a list of numbers, or rows and the field to read), and it cuts the range into equal bins on
round numbers, counts the values in each bin and draws touching bars. It can show running totals (`cumulative`),
normalised heights (`density`), a smooth curve over the bars (a fitted normal curve or a kernel density estimate) and
several groups overlaid in translucent colours on the same bins.

## When to use

- The shape of a distribution (response times, ages, scores, prices): **Histogram**.
- Comparing summaries of several distributions side by side (median, quartiles, outliers): **BoxPlot**.
- Amounts per category you already have counted: **BarChart**.
- Two numeric variables against each other: **ScatterChart**.
- Bins for your own drawing or a table, without the chart: `binsOf` and `countBins`.

## How it works

`Histogram` runs once and builds an SVG from computed values; when `data` (a signal or function) or a binning prop
changes, everything is recomputed and the bars morph.

- **Values:** each row is read with `value` (default: the row itself when it is a number or a string, else its
  `value` field) and converted to a number; non-numeric values are skipped. With `group`, rows are split by that field.
- **Bins:** computed by `binsOf` from all groups' values together, so hiding a group in the legend does not move the
  bins. Without `bins` the count follows Sturges' rule (`log2(n) + 1`); `bins` asks for about that many, rounded to
  nice thresholds; `binWidth` sets the exact width and wins; `domain` fixes the binned range (values outside are
  left out).
- **Heights:** a bin counts values in `[x0, x1)`, the last bin also includes its upper edge. `cumulative` makes every
  bar the total up to its upper edge. `density` divides by `n × width` so bar areas add up to 1; with `cumulative` it
  gives shares from 0 to 1.
- **Curve:** `curve="normal"` draws a bell curve fitted to the mean and standard deviation of each visible group;
  `"kde"` (or `true`) a kernel density estimate with Silverman's bandwidth unless `bandwidth` is given. Both are
  scaled to the bars (counts, densities or running totals), and need at least two values per group.
- **Axes:** a linear x axis whose ticks are the bin edges when they fit; a value axis from 0, rounded to nice ticks
  (`yMax` fixes the top). Default size: container width × 260.
- **Motion:** bars are keyed by group and bin number, so a re-bin morphs each bar's x, width and height; extra bins
  grow from the baseline and removed ones shrink back. The curve rises and morphs. Reduced motion jumps.

## Props

- `data` — raw numbers, or rows; an array, signal or function returning one.
- `value` — the value of a row: a key or getter. `group` — a key or getter that splits rows into overlaid groups;
  `groupLabels` — `{ groupValue: label }` names for legend, tooltip and table.
- `bins` — about how many bins (rounded to nice thresholds). `binWidth` — exact width, wins over `bins`. `domain` —
  `[min, max]` to bin.
- `cumulative`, `density` — see above. Both default `false`.
- `curve` — `"normal"`, `"kde"` (or `true`), or `false` (default). `bandwidth` — the kernel width in x units.
- `marks` — reference marks; `{ x: "average" }`, `"median"`, `"min"`, `"max"` (with `series` to name a group) draw a
  group's statistic (the first visible group without `series`); `{ x: 30, label: "Target" }` a fixed line.
- `xFormat` — format of the bin edges. `format` — format of the heights. Both default `"number"`.
- `yMax`, `grid` (default `true`), `gap` (px between bars, default 1).
- `xTitle`, `yTitle` — axis titles. `xLabel` / `yLabel` — table and tooltip names of the range and the value (default
  "Range", and "Count", "Density" or "Share").
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `animate` — `true` (default spring), `false`, an easing name, an options object or a function per bar.
- `legend` (shown with two or more groups), `title`, `description`, `empty`, `colors`, `width`, `height`, `export`,
  `class` — as on every chart.

## Events

`onSelect(point)` — a click on a bin or Enter / Space on the keyboard one. `point` is `{ index, x0, x1, label, count,
value, counts, values, group }`: `count` the number of values in the bin, `value` the drawn height, `counts` / `values`
per group.

## Example

```tsx
import { Histogram } from "march/charts";

type Delivery = { minutes: number; city: string };

function DeliveryTimes(props: { rows: Delivery[] }) {
  let $byCity = false;
  return <section>
    <label><input type="checkbox" bind:checked={$byCity} /> Compare cities</label>
    <Histogram
      data={props.rows}
      value="minutes"
      group={$byCity ? "city" : undefined}
      binWidth={5}
      curve="kde"
      marks={[{ x: "median", label: "Median" }, { x: 30, label: "Promise", color: "danger" }]}
      xFormat={(v) => `${v} min`}
      xTitle="Delivery time"
      title="Delivery times"
    />
  </section>;
}

// plain numbers: the row itself is the value
<Histogram data={[12, 15, 15, 18, 21, 22, 22, 22, 30, 41]} bins={6} cumulative density />
```

## Accessibility and keyboard

The SVG has a `<title>` and `<desc>`; a visually hidden table lists every bin with its range and its value per group.
Tab reaches the plot; ← → move between bins, Home / End jump to the ends, Enter or Space selects, Escape clears the
highlight. A band behind the active bin and the tooltip follow the keyboard. Legend items are toggle buttons with
`aria-pressed`.

## Common mistakes

- Passing pre-counted data (`[{ bin: "0-5", count: 12 }]`): a Histogram bins raw values. For counts you already have,
  use a BarChart.
- Expecting exactly `bins={7}` bars: the count is rounded to nice thresholds; use `binWidth` for exact control.
- Expecting `domain={[0, 97]}` to end the last bin at 97: bin edges are rounded outward to the bin width, so the last
  bin can reach 100. Values above 97 are still left out of the chart (outside the `domain`), so the last bin is only
  partly filled.
- A curve over a group with a single value: the normal and KDE curves need at least two values, so that group draws
  bars only.
- Reading density heights as counts: with `density`, the area (height × width) is the share, not the height.
