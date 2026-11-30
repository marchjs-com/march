`BoxPlot` shows how a set of numbers is spread out, one box per category: where the middle half of the values sit, where
the median is, how far the "normal" values reach, and which values are strange enough to be called outliers. You give it
the raw values (response times per day, salaries per team, test scores per class) and it does the statistics itself. The
result is an SVG chart with axes, a grid, a tooltip, keyboard navigation and a hidden data table for screen readers.

A box is read like this: the box spans the first quartile (Q1, a quarter of the values are below it) to the third
quartile (Q3); the line inside is the median; the two "whiskers" reach the lowest and highest value that are not
outliers; dots beyond the whiskers are outliers; the small diamond is the mean.

## When to use

- You have many measurements per group and care about the spread, not just the average: **BoxPlot**.
- You want the shape of the distribution (two humps, a long tail): `mode="violin"` or `"both"`.
- Only one number per category (a total, a count): **BarChart** or **Sparkline** are simpler.
- Two numeric variables against each other: **ScatterChart**.
- You already know the five numbers and just want to compute them in code: call **boxStats** yourself.

## How it works

`BoxPlot` runs once and returns an element. Every prop accepts a plain value or a signal / function, and the chart
recomputes only what depends on it.

- **Data.** `data` is an array, a signal or a function returning an array. A row can hold one value
  (`{ label: "Mon", value: 12 }`) or a list (`{ label: "Mon", value: [12, 15, 9] }`). Rows with the same category are
  merged, in order of first appearance; values that are not finite numbers are skipped; a category with no valid value
  is not drawn. `x` and `y` choose the fields (a key or a getter; defaults `"label"` and `"value"`).
- **Statistics.** Each category goes through `boxStats` (quartiles use linear interpolation between ranks, as
  spreadsheets do). `whisker` sets how far the whiskers reach.
- **Modes.** `"box"` (default) draws the box. `"violin"` draws a mirrored kernel density silhouette (a smoothed
  histogram) with a thin median mark and a line from Q1 to Q3. `"both"` draws the violin with a slim box inside. All
  violins share one density scale, so their widths are comparable.
- **Scale.** The value axis spans the smallest and largest value of the visible categories, widened to round tick
  values. `yMin` / `yMax` fix an end. Hiding a category from the legend rescales the axis.
- **Animation.** Each box is a keyed mark: it grows out of its median, morphs when the data changes and collapses into
  the median when its category disappears (`animate`).
- **Size.** Without `width` the chart fills its container and follows its size (it starts at 640 px wide, 280 px tall
  when nothing is measured yet). `height` overrides the 280.

## Props

- `data` — rows (array, signal or function). See above.
- `x` / `y` — the category and the value (or list of values): a key or a getter.
- `mode` — `"box"` (default), `"violin"` or `"both"`.
- `whisker` — `"iqr"` (default: whiskers reach the furthest value within 1.5 × IQR of the box), `"minmax"` (reach the
  minimum and maximum, so there are no outliers) or a number, the IQR multiple (a negative number falls back to 1.5).
- `outliers` — dots for values beyond the whiskers (default `true`).
- `mean` — a diamond at the mean, and a Mean row in the tooltip (default `true`).
- `showPoints` / `jitter` — draws every raw value as a dot beside the box. The scatter is deterministic (the same data
  always gives the same picture). `jitter` is its width as a share of the box (0..1, default 0.7).
- `horizontal` — categories on the vertical axis, boxes lie down.
- `bandwidth` — violin smoothing in value units. Default: Silverman's rule, computed per category.
- `boxWidth` — box width as a share of the category band (0.1..1, default 0.6).
- `format` / `xFormat` — formatter for values and for category labels: a pipe name (`"number"`), `[pipe, ...args]` or
  a function. Default `"number"` for values.
- `yMin` / `yMax` — fix the ends of the value axis. `grid` (default `true`), `yTitle` — the axis title.
- `marks` — reference marks across the categories: `{ y: 40, label: "Target" }`, a band `{ y: [30, 50] }`, or a statistic
  of all values `{ y: "average" }`. On a horizontal plot they are drawn along the horizontal value axis.
- `legend` — off by default here; `true` / `"bottom"` / `"right"` shows one toggle per category, which hides it.
- `title`, `description`, `empty` (text shown without data, default "No data", translated), `colors` (one per category, otherwise
  the theme palette), `class`, `width`, `height`, `export` (PNG / SVG / CSV buttons) — the shared chart props.
- `xLabel` — header of the category column in the hidden table (default "Category").
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `animate` — `true` (default), `false`, an easing name, an options object or a function.

## Events

- `onSelect(point)` — click on a category, or Enter / Space on the focused chart. `point` is
  `{ index, key, label, stats, values }`: `stats` is the `BoxStats` of the category and `values` its raw values.

## Example

```tsx
import { BoxPlot } from "march/charts";

function WaitTimes() {
  let $mode: "box" | "violin" | "both" = "both";
  let $picked = "";
  // One row per category with a list of measurements
  const waits = [
    { day: "Mon", minutes: [4, 6, 7, 7, 9, 11, 14, 38] },
    { day: "Tue", minutes: [3, 5, 6, 8, 9, 10, 12] },
    { day: "Wed", minutes: [5, 8, 9, 12, 15, 21, 22, 25] },
  ];
  return (
    <div>
      <button on:click={() => ($mode = $mode === "box" ? "both" : "box")}>Toggle shape</button>
      <BoxPlot
        data={waits} x="day" y="minutes" mode={$mode} showPoints
        format={(v: number) => `${v} min`} yTitle="Waiting time"
        marks={[{ y: 15, label: "Target", color: "danger" }]}
        onSelect={(p) => ($picked = `${p.label}: median ${p.stats.median}`)}
        title="Waiting times by day"
      />
      <p>{$picked}</p>
    </div>
  );
}
```

## Accessibility and keyboard

The SVG has `role="img"` with your `title` and `description`, and is focusable. Arrow keys move between categories,
Home / End jump to the first / last, PageUp / PageDown skip ten percent of them, Enter or Space selects, Escape hides the
tooltip. A visually hidden table lists Count, Min, Q1, Median, Q3, Max and Mean for every category.

## Common mistakes

- Passing already-summarised numbers (one value per category): a box needs several values. Use another chart for
  pre-computed summaries.
- Expecting a legend: it is off by default; pass `legend`.
- Reading the whiskers as min and max: with the default `whisker="iqr"` values beyond 1.5 × IQR are drawn as dots
  instead. Use `whisker="minmax"` to reach the extremes.
- Using `"violin"` for a handful of values: the density estimate of three points is mostly the smoothing, not the data.
