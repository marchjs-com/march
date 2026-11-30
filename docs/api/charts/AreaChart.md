`AreaChart` is a line chart whose lines are filled down to the baseline. The filled area makes volume visible:
visitors per day, storage used, traffic by source. With `stacked` the series are piled on top of each other so the top
edge is the total and each band is one part of it; with `offset="expand"` every x adds up to 100 % and the bands show
shares. It shares its engine, props, motion and keyboard with `LineChart`; this page focuses on what is different.

## When to use

- A quantity over time where the size of the area matters, or parts of a total over time: **AreaChart**.
- Several lines to compare exactly (they cross, they are not parts of a whole): **LineChart**; filled areas hide each
  other.
- Shares at one moment (not over time): **PieChart** or a stacked **BarChart**.
- A flowing, centred stack for many layers (music genres over decades): `offset="wiggle"`, or **StreamGraph**, which
  is built on the same engine.

## How it works

Everything from LineChart applies (data as a signal, x axis detection, legend toggles, zoom, `window`, `navigator`,
`sync`, LTTB downsampling, the hidden data table). The differences:

- Every series defaults to `type: "area"`: a filled shape under its line. A series can still be `type: "line"` (a
  target line over the areas) or `"bar"`.
- An area series always includes 0 in its value axis (unless the offset is a stream), so the fill starts at the
  baseline.
- **Stacking:** with `stacked`, the visible area series of each axis are stacked in the order of `y`. Each series'
  band runs from the top of the previous one to that plus its own value; negative values count as 0 in a stack.
  Hiding a series in the legend closes the gap: the layers above slide down.
- **Offsets** (only with `stacked`): `"zero"` (default) stacks from 0; `"expand"` divides each x by its total so the
  stack fills 0–1 and the value axis is formatted as percent; `"silhouette"` centres the stack around 0; `"wiggle"`
  shifts the baseline to minimise the up-and-down movement of the layers (a streamgraph). With the two stream offsets
  the value axis labels are hidden, because the absolute position has no meaning.
- **Motion:** on a data change the bands morph; a series hidden in the legend sinks to its base and the layers above
  close up. The first draw rises from the baseline.

## Props

All props of LineChart (`data`, `x`, `y`, `series`, `xType`, `xFormat`, `format`, `y2Format`, `yMin`, `yMax`,
`y2Min`, `y2Max`, `zero`, `xTitle`, `yTitle`, `y2Title`, `grid`, `curve`, `markers`, `connectNulls`, `marks`, `window`,
`navigator`, `sync`, `zoom`, `resetLabel`, `maxPoints`, `animate`, `legend`, `tooltip`, `onSelect`, `title`,
`description`, `xLabel`, `empty`, `colors`, `width`, `height`, `export`, `class`), plus:

- `stacked` — stack the visible area series. Default `false`. Reactive.
- `offset` — the stack baseline: `"zero"` (default), `"expand"` (shares of 100 %), `"silhouette"` (centred) or
  `"wiggle"` (streamgraph). Ignored without `stacked`.

`curve="smooth"` usually reads best for areas; it never overshoots, so a band never dips below its neighbour.

## Events

`onSelect(point)` — on click or Enter / Space at the keyboard point. `point.values` holds every series' own value at
that x (not the stacked top), and `point.datum` is your row.

## Example

```tsx
import { AreaChart } from "march/charts";

type Visits = { day: string; web: number; app: number; api: number };

function TrafficBySource(props: { rows: Visits[] }) {
  let $shares = false;
  return <section>
    <label><input type="checkbox" bind:checked={$shares} /> Show shares</label>
    <AreaChart
      data={props.rows}
      x="day"
      y={["web", "app", "api"]}
      series={{ web: "Website", app: "Mobile app", api: "API" }}
      stacked
      // switch between totals and percentages; the bands morph between the two
      offset={$shares ? "expand" : "zero"}
      curve="smooth"
      format="compact"
      height={220}
      title="Visits by source"
    />
  </section>;
}
```

## Accessibility and keyboard

The same as LineChart: an SVG with `<title>` / `<desc>`, a visually hidden table with every value, Tab to reach the
plot, ← → / Home / End / PageUp / PageDown to move between x positions, Enter or Space to select, Escape to reset the
zoom. Legend items are toggle buttons with `aria-pressed`. Stacked colours sit next to each other, so keep the series
few (five or fewer) and give them clear labels; the tooltip lists every series' value at the point.

## Common mistakes

- Expecting `offset` to work without `stacked`: it is ignored.
- Stacking values that are not parts of one total (temperature and humidity): the top edge then means nothing. Use a
  LineChart, or a second axis.
- Negative values in a stack: they are treated as 0. Show them as a separate line series instead.
- Reading the stacked top in the tooltip as the series value: the tooltip shows each series' own value; the top edge
  is the running total.
- Using `"wiggle"` and asking people to read exact values: stream offsets have no meaningful value axis.
