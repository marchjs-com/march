`SankeyChart` shows how a quantity flows from some places to others through several stages: energy from sources to
uses, a budget from income to categories, visitors from channels to pages to outcomes. Nodes are stacked in columns;
links are ribbons between them whose *width* is the amount. A node is as tall as the larger of what goes in and what
comes out. Because a wide ribbon is a big flow, the main routes, the splits and the losses are visible at once.

## When to use

- Amounts that move between stages or categories and split and merge on the way: **SankeyChart**.
- Many-to-many flows inside one set of members (every member can send and receive): **ChordChart**.
- Steps where each is a subset of the one before (conversion): **FunnelChart**.
- Relations without amounts: **NetworkGraph**; plain totals: a bar chart.

## How it works

`SankeyChart` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Links.** `links` is a list of flows `{ source, target, value }`: `source` and `target` (default keys) are node ids,
  `value` (default key `"value"`) the amount. Links with a value of 0 or less, links from a node to itself and links whose
  ends are hidden are ignored. Two links between the same pair stay separate ribbons.
- **Nodes.** `nodes` is optional: rows with an id (`nodeId`, default key `"id"`) and a label (`nodeLabel`, default
  `label`, then `name`, then the id). Node ids that appear only in `links` are added automatically with the id as their
  label. Use `nodes` to give nicer labels or to fix the colour order (the colour of a node follows its position in the
  list of nodes, then in the order of first appearance in `links`).
- **Columns.** A node's column is its longest path from a source. `align` decides where nodes with no outflow go:
  `"justify"` (default; they sit in the last column), `"left"` (as far left as their depth), `"right"` or `"center"`.
  Cycles do not crash the layout, but they make the columns less meaningful.
- **Sizes.** The height scale is chosen so that the busiest column fits in the height, with `nodePadding` px (default 14)
  between nodes; `nodeWidth` (default 14 px) is the node's width. A node's value is the larger of its incoming and
  outgoing totals; it is shown after the name (`valueLabels`).
- **Order.** The nodes of a column are reordered by `iterations` relaxation passes (default 6) to reduce crossings;
  `iterations={0}` keeps the input order.
- **Colour.** `linkColor`: `"gradient"` (default; from the source's colour to the target's), `"source"`, `"target"` or
  `"neutral"`. `colors` sets one colour per node in the order above.
- **Hover.** Pointing at a node lights up its flows; pointing at a ribbon lights up that link and its two ends.
- **Labels.** `labels` (default `true`) puts a node's name beside it: to the right of the nodes in the left half of the
  chart, to the left of the others, so labels stay inside the picture.
- **Legend.** Off by default; `legend` lists nodes and hiding one removes it and its links.
- **Motion.** Ribbons draw in from their source, nodes slide in, values morph (`animate`).

## Props

- `links`, `nodes`, `source`, `target`, `value`, `nodeId`, `nodeLabel` — data.
- `align`, `nodeWidth`, `nodePadding`, `iterations`, `linkColor`, `labels`, `valueLabels` — layout and look.
- `format` — value format for labels, tooltip and table (default `"number"`).
- `tableLabels` — headers of the hidden table: `{ source, target, value }`.
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `legend`, `colors`, `animate`, `title`, `description`, `empty`, `class`, `width` (default 640 until measured), `height`
  (default 320), `export` — shared chart props.

## Events

- `onSelect(point)` — click on a node or a ribbon, or Enter / Space on the focused one. `point.kind` is `"node"` or
  `"link"`; `key`, `label`, `value` (a node's larger total, or a link's value), `incoming`, `outgoing`, `datum` (the node row
  or link row); a link also has `source` and `target` labels.

## Example

```tsx
import { SankeyChart } from "march/charts";

function Budget() {
  let $month = 1;
  const flows = () => [
    { from: "Salary", to: "Income", amount: 3200 },
    { from: "Freelance", to: "Income", amount: 600 * $month },
    { from: "Income", to: "Housing", amount: 1400 },
    { from: "Income", to: "Food", amount: 700 },
    { from: "Income", to: "Savings", amount: 700 + 600 * $month },
    { from: "Savings", to: "Emergency fund", amount: 400 },
    { from: "Savings", to: "Investments", amount: 300 + 600 * $month },
  ];
  return (
    <div>
      <button on:click={() => ($month = $month + 1)}>Next month</button>
      <SankeyChart
        links={flows} source="from" target="to" value="amount" height={340}
        format={["money", "USD", 0]} linkColor="gradient"
        onSelect={(p) => console.log(p.kind, p.label, p.value)}
        title="Where the money goes"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home / End and PageUp / PageDown walk
through the nodes and then the links (the tooltip and the lit flow follow), Enter or Space selects, Escape clears. A hidden
table lists every link (Source, Target, Value), which is the faithful text version of the diagram.

## Common mistakes

- Flows that do not add up (a node sends out more than it receives): the node takes the larger side, and the smaller side
  leaves a gap; check the data if that is not intended.
- Cyclic data (A to B to A): not meaningful in a Sankey; break the cycle or use **ChordChart**.
- Several hundred links: the picture turns to spaghetti; group small flows into "Other".
- Passing names instead of ids in `source` / `target` when `nodes` use ids: they must be the same strings.
