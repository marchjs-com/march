`Treemap` draws a hierarchy as nested rectangles: the area of each tile is its value, and groups carry a header with
their own tiles inside. Because rectangles tile the whole space, it shows a lot of data in little room and makes size
differences easy to compare: files by folder, a budget by department and line, a portfolio by sector and stock. Click a
group to zoom into it; its tile grows to fill the chart and its children lay out again. Tiles are coloured by branch, or
by a second number on each row (for example "change today") through a colour scale.

## When to use

- Many items whose sizes you want to compare, grouped into categories: **Treemap**.
- The same nested data when the shape of the hierarchy (rings, depth) matters more than comparing sizes:
  **SunburstChart**.
- A flat ranking of a few values: a bar chart.
- A hierarchy you only browse, with names and no sizes: **TreeView**.

## How it works

The chart runs once. `data`, `value`, `format` and the rest can be signals or getters; when they change every tile glides
to its new rectangle.

- **Reading the tree.** `data` is one root row or a list of top rows. Children come from `childrenOf` (default
  `children`), a leaf's number from `value` (default `value`) and a group's value is the sum of its leaves. Names come from
  `label` (default `label`, then `name`). `id` is a row's stable identity (default: its path of labels); tiles keep their
  identity across data changes by it.
- **Layout.** `depth` is how many levels are drawn below the current root: `1` gives flat tiles, `2` (default) gives
  groups with a header and their tiles inside. `padding` (default 2), `radius` (default 4) and `headerHeight` (default
  20) are in px. A label that does not fit its tile is hidden; `labels` and `valueLabels` (both default `true`) turn names
  and the value under each name on or off.
- **Colour.** By default each top branch takes a series colour. With `colorValue` (a key or getter of a number on each
  row) tiles are coloured through `colorScale` instead: `"sequential"` (default), `"diverging"` or two or three colours
  or tokens; `colorMid` is the middle of a diverging scale. A small colour scale under the chart (`colorLegend`, default
  on with `colorValue`) uses `colorFormat` (default `format`) for its ends.
- **Zoom.** With `drill` (default `true`) a click or Enter on a group zooms into it. Going up: the breadcrumb row
  (`breadcrumbs`, default `true`, first crumb named by `rootLabel`, default "All"), a click on the background, Escape or
  Backspace. `focus` lets you set the root from outside (a node key) and `onDrill` is called with the new root (`null` at
  the top).
- **Selection.** `onSelect` is called for a leaf on click or Enter / Space; a group drills instead. The point object of
  `onSelect`, `onDrill` and the tooltip is `{ key, label, value, share, depth, path, leaf, datum, node }`; `datum` is your
  own row.

## Props

- `data`, `childrenOf`, `value`, `label`, `id` — the tree.
- `depth`, `padding`, `radius`, `headerHeight`, `labels`, `valueLabels` — layout and text on tiles.
- `colorValue`, `colorScale`, `colorMid`, `colorLegend`, `colorFormat`, `colors` — colouring.
- `format` — pipe name, `[pipe, ...args]` or function; default `"number"`.
- `drill`, `breadcrumbs`, `rootLabel`, `focus`, `onDrill` — zoom.
- `legend` — `true`, `"bottom"` or `"right"`: one toggle per top branch. Off by default, because tiles carry the names.
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `onSelect`, `animate` — selection and motion (`true` default, `false`, an easing name,
  `{ duration, easing, stagger, delay, enter, update, exit }` or `(ctx) => …`).
- `title`, `description`, `empty`, `xLabel`, `yLabel`, `width`, `height`, `class`, `export` — accessible name, no-data
  content, headers of the data table (defaults "Path" and "Value"), size, extra class and export buttons.

## Example

```tsx
import { Treemap } from "march/charts";

type Stock = { label: string; value?: number; change?: number; children?: Stock[] };

function Market(props: { sectors: Stock[] }) {
  let $picked = "";
  return <section>
    {/* area = market value; colour = today's change on a scale centred on zero */}
    <Treemap data={props.sectors} colorValue="change" colorScale="diverging" colorMid={0}
      format="compact" colorFormat="percent" title="Market map"
      onSelect={(p) => { $picked = p.path.join(" / "); }} />
    <p>{$picked ? `Selected: ${$picked}` : "Click a stock; click a sector to zoom"}</p>
  </section>;
}
```

## Accessibility and keyboard

The SVG has a title and description, and a hidden table lists every node with its path and value. Tab reaches the chart;
the arrow keys move between tiles (groups, then their tiles), Enter or Space selects a leaf or zooms into a group,
Escape or Backspace goes up a level (Escape at the top clears). The tooltip follows the keyboard tile, which gets a
visible ring. The breadcrumb row is a `nav` of buttons; the current level has `aria-current`. `animate={false}` and
reduced motion place tiles at once.

## Common mistakes

- Using `colorValue` without a sensible scale: for values that go both ways (gain and loss) use `"diverging"` with
  `colorMid={0}`, otherwise zero is not the neutral colour.
- Expecting a label on every tile: names that do not fit are hidden by design; use the tooltip, or zoom in.
- Putting numbers on groups: a group's value is the sum of its leaves; give numbers on leaves only.
- Too many tiny leaves in one group: they become slivers; group them (an "Other" row) or lower `depth`.
