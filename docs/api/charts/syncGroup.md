`syncGroup(name)` returns the signal behind a synced crosshair. Charts that are given the same `sync="name"` prop share
this one signal: when the pointer moves over one chart, it writes the x position it is on, and every other chart in the
group draws its own crosshair and tooltip at that same x. This is how you line up a price chart, a volume chart and an
indicator chart that show the same time range.

## When to use

- You only want charts to move together: set the `sync` prop (`<LineChart sync="market" … />`). The charts call
  `syncGroup` themselves; you never need to.
- You want something other than a chart to follow or drive the crosshair (a table that highlights the row of the hovered
  x, a "value at cursor" read-out, a custom chart): call `syncGroup("market")` and read or write the signal.
- One crosshair per page region is enough; use a different name for each independent set of charts.

## How it works

The first call with a name creates the signal (initial value `null`) and keeps it in a module-level map; later calls
with the same name return the same signal, so any two callers meet without wiring them together. The signal's value is
`null` (nobody is hovering) or a `SyncAt`:

- `from` — the id of the chart that moved the crosshair. A chart ignores values whose `from` is its own id, so it does
  not draw a second crosshair on top of the one the pointer already makes.
- `x` — the position: epoch milliseconds for a time axis, a number for a linear axis, or the category name for a band
  axis. Charts of the same group should use the same kind of x.

Charts write the signal while the pointer moves and set it back to `null` when the pointer leaves, if they are the one
that wrote it. Groups live for the life of the page; names are never cleaned up.

## Parameters

- `name` — the group name (any string). Same name, same signal.

## Returns

A `Signal<SyncAt | null>`: call it to read (`syncGroup("a")()`), `.set(…)` to write, `.peek()` to read without
subscribing. Reading inside an effect or JSX makes it follow the crosshair.

## Example

```tsx
import { LineChart } from "march/ui";
import { syncGroup } from "march/charts";

type Row = Record<string, number>;

function Dashboard(props: { price: Row[]; volume: Row[] }) {
  const at = syncGroup("market");
  return <div>
    {/* both charts show a crosshair at the same time */}
    <LineChart data={props.price} x="t" y="close" sync="market" />
    <LineChart data={props.volume} x="t" y="volume" sync="market" />
    {/* a read-out that follows the crosshair: null while nobody hovers */}
    <p>{at() ? new Date(Number(at()!.x)).toLocaleTimeString() : "Hover a chart"}</p>
    <button on:click={() => at.set({ from: "me", x: Date.now() })}>Jump to now</button>
  </div>;
}
```

## Common mistakes

- Giving charts different `sync` names (or one without) and expecting them to follow each other: the name must match
  exactly.
- Writing a `from` that is the id of a chart: that chart will ignore the value. Use your own label.
- Mixing x kinds in one group (a time chart and a category chart): the numbers do not mean the same thing on both axes.
