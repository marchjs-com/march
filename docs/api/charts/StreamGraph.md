`StreamGraph` shows how several categories share a total over time as smooth layers that flow around a moving centre
line, instead of piling up from a flat baseline. It is a good fit when the shape of the whole matters more than exact
numbers: topics in the news, genres in a playlist, traffic sources across a year. It is `AreaChart` with a different
default look: layers are stacked, the baseline "wiggles" to keep the layers as straight as possible, the curve is
smooth and there is no value axis. Exact values are always available in the tooltip and in the hidden data table.

## When to use

- Many categories over time where the overall rhythm and the rise and fall of each theme is the story: **StreamGraph**.
- Stacked areas that must be read against a zero baseline and a value axis: **AreaChart** with `stacked`.
- Exact comparison of a few series: **LineChart**; of values per category: a bar chart.
- Shares of 100 % over time: **StreamGraph** with `offset="expand"` or an `AreaChart` with the same `offset`.

## How it works

`StreamGraph` runs once and delegates to the same x/y engine as `AreaChart`, so every `AreaChart` prop works and
reactive props stay reactive. Only a few defaults differ, and they are applied through getters so a signal you pass
still wins:

- `stacked` is always on (it cannot be turned off).
- `offset` defaults to `"wiggle"`. `"silhouette"` centres the stack on a horizontal line; `"expand"` stretches every x
  to the full height, so layer thickness becomes a share of 100 %.
- `curve` defaults to `"smooth"` (a curve that never overshoots the data); `"step"` and `"linear"` also work.
- `grid` defaults to `"x"` (vertical lines only). Because the baseline moves, horizontal lines are not drawn unless you
  ask for `grid="both"`.
- `legend` defaults to `"bottom"`; legend items are toggle buttons that hide a layer, and the others flow together.
- `edges` adds an outline to each layer; without it the layers are soft fills only.

Data is a list of rows, one per x position, with one column per category: `x` names the column of the x value (dates
become a time axis) and `y` lists the category columns, as in any AreaChart.

## Props

Everything from `AreaChart` (`data`, `x`, `y`, `series`, `xType`, `xFormat`, `format`, `curve`, `markers`, `marks`,
`window`, `navigator`, `sync`, `zoom`, `tooltip`, `onSelect`, `export`, `colors`, `title`, `description`, `width`,
`height`, `animate`, …), plus:

- `offset` — `"wiggle"` (default, least shear between layers), `"silhouette"` (centred) or `"expand"` (shares of 100 %).
- `edges` — `true` draws an edge line on every layer (default `false`).

`stacked` is fixed by the component. `title` becomes the accessible name of the chart; always give one.

## Example

```tsx
import { StreamGraph } from "march/charts";

function Listening(props: { weeks: { week: string; pop: number; rock: number; jazz: number; rap: number }[] }) {
  let $edges = false;
  return <section>
    {/* weeks are text, so the x axis lists them as categories; y lists one column per layer */}
    <StreamGraph data={props.weeks} x="week" y={["pop", "rock", "jazz", "rap"]}
      series={["Pop", "Rock", "Jazz", "Rap"]} edges={$edges} title="What we listened to" />
    <label><input type="checkbox" bind:checked={$edges} /> Outline layers</label>
    {/* shares of 100 % instead of a floating stream */}
    <StreamGraph data={props.weeks} x="week" y={["pop", "rock", "jazz", "rap"]} offset="expand" title="Share per genre" />
  </section>;
}
```

## Accessibility and keyboard

The SVG has a title and a description, and a visually hidden table lists every value. Tab reaches the plot; ← and →
move between x positions, Enter selects (calls `onSelect`), and the tooltip lists every layer at that x. Legend items
are buttons with `aria-pressed`. Hovering a layer fades the others. Motion (layers rising from the centre, swelling when
data changes) runs on the motion engine, so `animate={false}` and reduced motion show everything at once.

## Common mistakes

- Expecting a value axis: a stream has none by design; read exact values from the tooltip, or use `AreaChart`.
- Passing `stacked={false}`: it is ignored; use `AreaChart` for overlapping areas.
- Using a stream for few, similar categories: with two or three layers the wiggle adds noise. Use a plain stacked area.
- Expecting the layer order to follow the values: layers stack in the order of `y`, so list them in the order you want
  them read.
