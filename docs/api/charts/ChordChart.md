`ChordChart` shows how things flow between the members of one group, all drawn on a single circle. Each member
(a country, a team, a department) is an arc on the rim, as long as the total it exchanges. Ribbons pass through the middle
and join two arcs; a ribbon is as wide at each end as the amount that flows that way. At a glance you see who exchanges
the most, who is mostly a sender or a receiver, and which pairs are strongly linked. Typical data: trade between
countries, migration between regions, calls between teams, transitions between pages.

## When to use

- Many-to-many flows inside one set of members, where every member can be both source and target: **ChordChart**.
- Flows that go through stages from left to right (visits → sign-ups → payments): **SankeyChart**.
- Relations with no amounts (who knows whom): **NetworkGraph**.
- A plain comparison of totals: a bar chart; parts of one whole: **PieChart**.

## How it works

`ChordChart` runs once and returns an element; every prop accepts a plain value or a signal / function. When the data
changes, arcs and ribbons turn to their new angles; new ones open from zero and removed ones collapse.

- **Input, option 1: a matrix.** `matrix[i][j]` is the amount group `i` gives group `j`. It must be square; the
  diagonal (a group to itself) is allowed and draws a loop. `names` gives the member names in matrix order (default
  "1", "2", …).
- **Input, option 2: rows.** `data` is a list of flows like `{ source: "Ankara", target: "Izmir", value: 40 }`;
  `source`, `target` and `value` choose the fields (keys or getters). Members are created in order of first appearance
  (or in the order of `names`, if you give it); rows with the same pair are added up. If `data` is given, `matrix` is
  ignored.
- Zero, negative and non-numeric amounts are ignored; a member with no flow is not drawn.
- **Undirected (default).** An arc is as long as the sum of what the member gives. Between two members there is one
  ribbon, as wide at each end as the amount in that direction (`matrix[i][j]` at `i`, `matrix[j][i]` at `j`). The
  tooltip names both directions.
- **Directed** (`directed`). An arc holds what the member gives and what it receives. Each flow is its own ribbon from
  the source to the target and ends in an arrow at the target. The group tooltip shows "Out" and "In".
- **Colours.** A ribbon takes the colour of its source (`ribbonColor="source"`, default), its target (`"target"`) or of
  the end that gives more (`"larger"`). `colors` replaces the palette, one entry per member in input order.
- **Hover.** Pointing at an arc highlights its member's ribbons and dims the rest.
- **Sizing.** Without `width` the chart fills its container (default 420 × 360 until measured); the circle is as large as
  fits, leaving room for the names.

## Props

- `matrix`, `names`, `data`, `source`, `target`, `value` — the input (above).
- `directed` — directed flows with arrows (default `false`).
- `padAngle` — gap between arcs in radians (default 0.04).
- `thickness` — arc thickness in px (default 14, never more than a third of the radius).
- `ribbonColor` — `"source"` (default), `"target"` or `"larger"`.
- `labels` — member names around the rim (default `true`).
- `ticks` — value ticks on the rim: `true` for a nice step, or a number as the step in value units (default `false`).
- `format` — value format for ticks, tooltip and table (default `"number"`).
- `tableLabels` — headers of the hidden table: `{ source, target, value }`.
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `legend` — off by default; `true` shows a toggle per member. Toggling a member removes it, and the circle is shared
  among the others.
- `animate`, `title`, `description`, `empty`, `class`, `colors`, `width`, `height`, `export` — shared chart props.

## Events

- `onSelect(point)` — click on an arc or a ribbon, or Enter / Space on the focused chart. `point.kind` is `"group"` or
  `"ribbon"`; `key`, `label`, `value` and `back`; for a ribbon also `source`, `target` and, when you used `data`,
  `datum`. For an undirected ribbon `value` is `source → target` and `back` is the opposite direction; for a directed
  group `value` is what it gives and `back` what it gets.

## Example

```tsx
import { ChordChart } from "march/charts";

function Trade() {
  let $directed = true;
  // Who sells to whom (millions)
  const flows = [
    { from: "Turkey", to: "Germany", amount: 22 },
    { from: "Germany", to: "Turkey", amount: 31 },
    { from: "Turkey", to: "UK", amount: 14 },
    { from: "UK", to: "Germany", amount: 18 },
    { from: "Germany", to: "UK", amount: 25 },
  ];
  return (
    <div>
      <label>
        <input type="checkbox" checked={$directed} on:change={(e) => ($directed = e.currentTarget.checked)} /> Show direction
      </label>
      <ChordChart
        data={flows} source="from" target="to" value="amount" directed={$directed}
        ticks format={["compact"]} ribbonColor="larger" legend
        onSelect={(p) => p.kind === "ribbon" && console.log(p.source, "→", p.target, p.value)}
        title="Trade between three countries"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home and End walk through the arcs and
then the ribbons, Enter or Space selects the active one, Escape clears it; the tooltip follows. A hidden table lists
every flow (Source, Target, Value).

## Common mistakes

- A non-square or mismatched `matrix`: `names` must be as long as the matrix, otherwise missing names become "4", "5"…
- Expecting arcs to show only what a member receives: in the undirected mode the arc is the member's outgoing total.
- Passing rows with negative or zero values to show "no flow": those rows are dropped, not drawn as thin ribbons.
- Many members with tiny totals: arcs thinner than about 1 degree lose their label; group the smallest ones.
