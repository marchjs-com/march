`BulletChart` shows one measure against its goal in a very small space. A thick bar is the actual value (revenue so
far), a short tick across it is the target, an optional thin marker is a comparison (last quarter), and shaded bands
behind the bar mark qualitative ranges ("poor", "satisfactory", "good"). Stack several rows and you get a dashboard of
KPIs that can be read at a glance: is the bar past the tick, and in which band does it end.

## When to use

- Progress of a metric against a target, many metrics in a list: **BulletChart**.
- A single percentage as a ring: **ProgressRing**. A simple filled bar with no target or ranges: **Progress**.
- The same measure over time: **Sparkline** or a line chart.
- Several series compared by size: a bar chart.

## How it works

`BulletChart` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Rows.** `data` is an array (or signal / function returning one), or a single object for one row. Each row is one
  measure. Fields are read with `label`, `subtitle`, `value`, `target`, `previous` and `ranges` (keys or getters; the
  defaults are the same words). A missing or non-numeric `target` / `previous` / `value` simply draws nothing for that
  part. Rows with equal labels get a `#2`, `#3` suffix internally so that they stay distinct.
- **Ranges.** `ranges` are the band ends in ascending order: `[50, 80, 100]` makes three bands, 0–50, 50–80 and
  80–100. They come from each row (`"ranges"` key / getter) or one array applies to every row (`ranges={[50, 80, 100]}`).
  Band names come from `rangeLabels`; the default is "Poor", "Satisfactory", "Good" when there are exactly three bands,
  otherwise "Range 1", "Range 2"… A value belongs to the first band whose end is at least the value (beyond the last end
  it counts as the last band); the tooltip, the data table and `onSelect` report it. `rangeTone="traffic"` colours the
  bands as bad / warning / good instead of grays.
- **Scale.** Every row has its own scale from `min` (default 0) to its own `max`. Without `max` the top is the largest
  of the ranges, value, target and previous, rounded up to a nice tick. `max` can be a number or a field per row.
  `sharedScale` gives all rows one scale (use it when the rows share a unit and should be comparable).
- **Layout.** `orientation="horizontal"` (default) is one row per measure, names on the left and the value at the end;
  `"vertical"` is one column per measure. Height defaults to `rows × rowHeight + 8` (horizontal) or 260 (vertical);
  `rowHeight` defaults to 58, 42 without `axis`, 26 in `compact`. Width fills the container (560 px until measured).
- **Motion.** Bars fill, targets slide, ranges resize, new rows fade in with a stagger and removed rows shrink away
  (`animate`).

## Props

- `data`, `label`, `subtitle`, `value`, `target`, `previous`, `ranges`, `rangeLabels`, `rangeTone` — described above.
- `min` / `max` / `sharedScale` — the scale (above).
- `orientation` — `"horizontal"` (default) or `"vertical"`.
- `compact` — thin rows with no subtitles and no tick labels, for tables and lists.
- `axis` — tick values along each scale (default `true`, always off in `compact`).
- `showValue` — the formatted value beside the bar (default `true`). `names` — row names and subtitles (default `true`).
- `rowHeight` — px per row.
- `color` — bar colour: a theme token (`"primary"`, `"success"`, `"brand-blue"`…), a CSS custom property name
  (`"--my-var"`) or any CSS colour. `colors` is `[bar, target, previous]` and `color` wins for the bar.
- `format` — formatter for ticks, labels, tooltip and table (default `"number"`).
- `xLabel` — header of the name column in the hidden table (default "Measure").
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `legend` — off by default; `true` shows toggles for Value, Target and Previous (only for marks that exist), which
  hide that mark.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — the shared chart props.

## Events

- `onSelect(point)` — click on a row, or Enter / Space on the focused chart. `point` has `index`, `datum` (your row),
  `label`, `subtitle`, `value`, `target`, `previous`, `ranges` (ascending ends) and `range` (the band name or `null`).

## Example

```tsx
import { BulletChart } from "march/charts";

function Kpis() {
  let $quarter = 1;
  const rows = () => [
    { label: "Revenue", subtitle: "US$ thousands", value: 270 * $quarter, target: 250, previous: 220 },
    { label: "Gross profit", subtitle: "US$ thousands", value: 160, target: 200, previous: 140 },
    { label: "Net profit", subtitle: "US$ thousands", value: 60, target: 50, previous: 45 },
  ];
  return (
    <div>
      <button on:click={() => ($quarter = $quarter + 0.1)}>Next quarter</button>
      <BulletChart
        data={rows} rangeTone="traffic" ranges={[150, 225, 300]}
        format={(v: number) => v.toLocaleString()}
        onSelect={(p) => console.log(p.label, p.range)}
        title="Quarterly KPIs"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home and End move between rows,
Enter or Space selects, Escape hides the tooltip; hovering a row shows its tooltip (value, target, previous, range). A
hidden table lists Measure, Value, Target, Previous and Range for every row.

## Common mistakes

- Giving `ranges` unsorted: they are sorted for you, but a band that ends beyond `max` is clipped.
- Expecting `ranges={[…]}` and a per-row `ranges` field to combine: an array on the component replaces the field for
  every row. Use one or the other.
- Comparing rows with different scales: bars of equal length then mean different amounts; set `sharedScale` or one
  `max`.
- Passing percentages as 0..1 and a `max` of 100: values and `max` must use the same unit.
