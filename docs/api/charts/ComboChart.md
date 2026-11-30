`ComboChart` draws bars and lines on the same x axis, usually with a second value axis on the right: orders per month
as bars with the profit margin as a line, rainfall as bars with temperature as a line, sessions as bars with the
conversion rate on a percent axis. Each series says what it is (`type`) and which axis it uses (`axis`). It is the
same engine as `LineChart` (data as a signal, legend, tooltip, zoom, reference marks, a hidden data table), set up so
that series are bars unless you say otherwise.

## When to use

- Two measures of different kinds and scales over the same x: **ComboChart**.
- Only bars by category, grouped or stacked: **BarChart** (it has value labels and horizontal bars).
- Only lines (or areas): **LineChart** / **AreaChart**.
- Two lines with different units: a LineChart with one series on `axis: "right"` is enough.

## How it works

- **Series types:** in a ComboChart a series without `type` is drawn as **bars**. Give the others
  `type: "line"` (or `"area"`). Every series may also set `curve`, `dash` and `marker`.
- **Axes:** series use the left axis unless they set `axis: "right"`. As soon as a visible series is on the right, a
  second value axis appears there, with its own range (`y2Min`, `y2Max`), format (`y2Format`, defaults to `format`)
  and title (`y2Title`). Bar series always include 0 on their axis.
- **Bars on an x axis:** when there are bar series, the x domain is padded by half a slot on each side so the first
  and last bars are not cut. On a time or number axis the slot is the smallest gap between x values; several bar
  series stand side by side within a slot.
- **Motion:** bars grow from the baseline when first drawn, lines rise in, and both morph to new data. Everything runs
  on the motion engine (global speed and reduced motion apply).
- Legend items toggle series; hiding the only right-axis series removes the right axis.

## Props

All props of LineChart: `data`, `x`, `y`, `series`, `xType`, `xFormat`, `format`, `y2Format`, `yMin`, `yMax`, `y2Min`,
`y2Max`, `zero`, `xTitle`, `yTitle`, `y2Title`, `grid`, `curve`, `markers`, `connectNulls`, `marks`, `window`,
`navigator`, `sync`, `zoom`, `resetLabel`, `maxPoints`, `animate`, `legend`, `tooltip`, `onSelect`, `title`,
`description`, `xLabel`, `empty`, `colors`, `width`, `height`, `export`, `class`. The `stacked` / `offset` props of
AreaChart are accepted but only stack `area` series.

The series options that matter most here, inside `y`:

- `{ key, type: "bar" | "line" | "area" }` — how the series is drawn. Default `"bar"`.
- `{ key, axis: "left" | "right" }` — which value axis. Default `"left"`.
- `{ key, value }` — read a different field (or a getter) than `key`.
- `{ key, label }` — the legend / tooltip label (or use `series`).
- `{ key, curve, dash, marker }` — the look of a line series.

## Events

`onSelect(point)` — on a click on the plot or Enter / Space on the keyboard point. `point.values` has every visible
series' value at that x; `point.datum` is your row.

## Example

```tsx
import { ComboChart } from "march/charts";

type Month = { month: string; orders: number; margin: number; target: number };

function SalesOverview(props: { months: Month[] }) {
  return <ComboChart
    data={props.months}
    x="month"                                    // text: a category axis
    y={[
      { key: "orders", label: "Orders" },        // bars (the default type here)
      { key: "margin", label: "Margin", type: "line", axis: "right", curve: "smooth", marker: true },
      { key: "target", label: "Margin target", type: "line", axis: "right", dash: "dashed" },
    ]}
    format="compact"
    y2Format="percent"
    y2Min={0}
    yTitle="Orders"
    y2Title="Margin"
    height={280}
    title="Orders and margin per month"
  />;
}
```

## Accessibility and keyboard

The same as LineChart: the SVG has a `<title>` and `<desc>`, a visually hidden table lists every value per series,
Tab reaches the plot, ← → (↑ ↓) move between x positions, PageUp / PageDown jump a tenth, Home / End go to the ends,
Enter or Space selects, Escape resets the zoom. Legend items are toggle buttons with `aria-pressed`. Name both axes
(`yTitle`, `y2Title`): with two scales, a reader must know which number belongs to which axis.

## Common mistakes

- Forgetting `type: "line"`: in a ComboChart every series without a type is a bar.
- Putting a percent series on the left with counts: it flattens to the baseline. Use `axis: "right"` and
  `y2Format="percent"`.
- Giving `y2Format` without any `axis: "right"` series: there is no right axis to format.
- Expecting `labels` (value labels on bars): that is a BarChart prop; ComboChart shows values in the tooltip.
- Too many bar series: they share one slot per x and get thin. Two or three is the useful limit.
