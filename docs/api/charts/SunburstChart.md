`SunburstChart` draws a hierarchy as concentric rings. The top level is the ring around the middle, each deeper level is
one ring further out, and every arc is as wide as its value, so you see at a glance which branches are big and what they
are made of: a budget by department and line, disk usage by folder, a company by team. Click an arc to zoom into that
branch: its span opens to the full circle and the levels below it follow. The middle shows the name and total of what you
are looking at, and a breadcrumb path above the chart takes you back up.

## When to use

- Parts of a whole that are nested, when the proportion of each part matters: **SunburstChart**.
- The same data when you need to compare sizes precisely or read many small labels: **Treemap** (rectangles are easier
  to compare than angles).
- One level only (categories and their shares): a pie or donut style chart, or a bar chart.
- A hierarchy you only want to browse, not measure: **TreeView**.

## How it works

The chart runs once; `data`, `value`, `format` and the other props can be signals or getters and the arcs animate to
the new state.

- **Reading the tree.** `data` is one root row or a list of top rows. A row's children come from `childrenOf`
  (default the `children` key). A leaf's value comes from `value` (default `value`); a parent's value is the sum of its
  children, so you only give numbers on leaves. The label comes from `label` (default `label`, then `name`). `id` is the
  stable key of a row (default: the path of labels), which keeps an arc's identity when data changes.
- **Rings and colours.** At most `maxDepth` levels (default 3) are drawn below the zoomed node. Each top branch takes a
  series colour; its children are lighter shades of it. `innerRadius` (0 to 0.8, default 0.3) sets the size of the
  middle, `padAngle` the gap between arcs in radians (default 0.006).
- **Zoom.** With `drill` (default `true`) a click, or Enter, on a node that has children zooms into it. Escape or
  Backspace, a click on the middle, or the breadcrumb path (`breadcrumbs`, default `true`) goes back. `focus` lets you
  zoom from outside by node key, and `onDrill` is called with the new zoomed node (or `null` at the top).
- **Labels and middle.** `labels` (default `true`) writes names on arcs wide enough, along the arc or across it. The
  middle shows the zoomed node's name and total, or whatever you give as `center`: any value, a function
  `(node) => content`, or `false` for nothing. `rootLabel` names the whole tree (default "All", or the root row's label).
- **Node object.** `onSelect`, `onDrill` and the tooltip get a node: `{ key, label, value, depth, path, share, total,
  hasChildren, datum }`; `datum` is your original row.
- **Legend.** Shown with two or more top branches (`legend`: `true`, `false`, `"bottom"` or `"right"`); items toggle
  branches.

## Props

- `data`, `childrenOf`, `value`, `label`, `id` — the tree and how to read it (see above).
- `maxDepth`, `innerRadius`, `padAngle` — geometry.
- `labels`, `center`, `rootLabel`, `format` — texts. `format` is a pipe name, `[pipe, ...args]` or a function
  (default `"number"`) used in the middle, the tooltip and the data table.
- `drill`, `breadcrumbs`, `focus`, `onDrill` — zoom control.
- `tooltip` — `true` (default), `false` or `(node) => content`.
- `onSelect` — called with the node on click or Enter / Space, before the zoom happens.
- `animate` — `true` (default, a spring), `false`, an easing name, `{ duration, easing, stagger, delay, enter, update,
  exit }` (`stagger` runs ring by ring) or `(ctx) => …`.
- `legend`, `title`, `description`, `empty`, `colors`, `width`, `height`, `class`, `export` — the same as every March
  chart: accessible name, no-data content, per-branch colours, size and export buttons.

## Example

```tsx
import { SunburstChart } from "march/charts";

type Row = { label: string; value?: number; children?: Row[] };

function Budget(props: { tree: Row[] }) {
  let $zoomed: string | null = null;
  return <section>
    {/* parents sum their children; click an arc to zoom, Escape to go back */}
    <SunburstChart data={props.tree} format={["money", "USD"]} title="Budget by department"
      onDrill={(node) => { $zoomed = node ? node.path.join(" / ") : null; }} />
    <p>{$zoomed ? `Looking at ${$zoomed}` : "Whole budget"}</p>
  </section>;
}
```

## Accessibility and keyboard

The SVG has a title and description, and a visually hidden table lists every node with its path, value and share. Tab
reaches the chart; ← → move along a ring, ↓ goes to the first child, ↑ to the parent, Enter or Space selects and zooms
in, Escape or Backspace zoom out (Escape at the top clears the selection). The tooltip follows the keyboard node, which
is outlined while nodes off its path dim. The path above the chart is a `nav` of buttons; legend items are buttons with
`aria-pressed`. `animate={false}` and reduced motion draw every change at once.

## Common mistakes

- Computing parent totals yourself: a parent is the sum of its children, so give numbers on leaves only.
- Relying on labels as identity when two siblings share a name or labels change with the data: give each row a stable
  `id`, so the zoom state and the animation follow the right node.
- Too many levels or thin arcs: raise `maxDepth` only when arcs stay readable; otherwise zoom is the way to see detail.
- Expecting exact comparison of sizes: angles are hard to compare precisely; prefer **Treemap** or a bar chart for that.
