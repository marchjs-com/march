`presence` keeps marks on screen while they leave. When a chart's data loses a row, the matching bar should shrink away
instead of vanishing. `presence` takes a list and returns the same list plus the items that have just left, flagged
`leaving: true` and kept at their old position, until their exit animation has finished.

It is used by the built-in charts for exit animations. In application code you control it through the chart's
`animate` prop (`{ exit: false }` turns it off).

## When to use

- A custom chart whose marks must play an exit before they are removed: `presence` together with **tween**'s `onSettle`.
- Marks may simply disappear: no need; render the list directly.

## How it works

`presence(list, key, how)` creates an effect on the list. On each change it compares the previous items with the new ones by
`key`. Items that are no longer in the list are re-inserted at their old index with `leaving: true`, as long as the chart is
animated (`how` is not `false`, reduced motion is off, and the `exit` phase is not switched off by `motionOf`). Without
animation they are dropped at once.

`done(key)` removes a leaving item. The mark's tween calls it when the exit has played (`onSettle`). As a safety net, each
leaving item is also dropped after 2.5 seconds, and all timers are cleared when the owner is disposed. If an item comes back
while it is leaving, it is simply the current item again.

## Parameters

- `list` — accessor returning the current items.
- `key` — function returning a unique string key per item.
- `how` — accessor returning the `animate` prop.

## Returns

`{ items, done }`: `items()` is a signal-like accessor of `Present<T>[]` (items plus optional `leaving`), `done(k)` removes
a leaving item.

## Example

```tsx
import { For } from "march";
import { presence, tween } from "march/charts";

function Bars(props: { rows: () => { id: string; v: number }[] }) {
  const p = presence(props.rows, (r) => r.id, () => true);
  return (
    <g>
      <For each={p.items()}>
        {(row) => {
          // `row` is an accessor; the leaving flag decides the exit phase of the tween
          const h = tween(() => ({ h: row().v * 10 }), ["h"], () => true, () => ({ h: 0 }), {
            leaving: () => !!row().leaving,
            onSettle: () => row().leaving && p.done(row().id),
          });
          return <rect y={() => 100 - h().h} height={() => h().h} width="12" />;
        }}
      </For>
    </g>
  );
}
```

## Common mistakes

- Forgetting to call `done`: the item stays for 2.5 seconds, then disappears without finishing its exit.
- Using unstable keys (array index): items that move are mistaken for items that left.
