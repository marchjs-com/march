`createVirtual(options)` makes a reactive window over a long list of fixed-height rows. You tell it how many rows there
are, how tall each is and how tall the visible area is; it keeps a `range` of which rows to render and how tall
the spacers above and below are, and updates it whenever you report the container's scroll position with `onScroll`. Rendering only that range
keeps a table of tens of thousands of rows light. `<Table>` uses it in virtual mode; `windowRange()` is the pure maths
inside.

## When to use

- A custom list or table of fixed-height rows that must stay fast with many rows: **createVirtual**.
- A normal `<Table>`: set `virtual: true` or `"auto"`; the table creates this itself.
- A one-off calculation or a non-reactive setting: `windowRange()`.
- Rows of varying height, or a 2-D window over rows and columns: not this; use the table package's grid (`DataGrid`).

## Parameters

- `count` - a function returning the current number of rows. It is read reactively, so adding rows moves the range.
- `rowHeight` - the height of each row, px. Must be exact.
- `height` - the initial visible height, px, used until the container reports its real size.
- `overscan` - rows rendered beyond the visible ones (default 6).

## Returns

An object:

- `range()` - a computed `{ start, end, top, bottom }`. It only changes when one of those four numbers changes, so
  scrolling inside the same window does not re-render.
- `scrollTop`, `viewport` - the two signals behind it.
- `rowHeight` - echoed back.
- `onScroll(el)` - call it from the container's `scroll` event: it stores `scrollTop` and the container's `clientHeight`.

## Example

```tsx
import { For } from "march";
import { createVirtual } from "march/table";

const items = Array.from({ length: 50_000 }, (_, i) => `Item ${i}`);
const v = createVirtual({ count: () => items.length, rowHeight: 32, height: 320 });

export default () => (
  <div style="height: 320px; overflow: auto" on:scroll={(e) => v.onScroll(e.currentTarget)}>
    <div style={() => `height: ${v.range().top}px`} />
    <For each={() => items.slice(v.range().start, v.range().end)}>
      {(item) => <div style="height: 32px">{item()}</div>}
    </For>
    <div style={() => `height: ${v.range().bottom}px`} />
  </div>
);
```

## Common mistakes

- Not calling `onScroll`: the range never moves. Attach it to the scrolling element, not a child.
- A `rowHeight` that is not the real row height (borders, padding): the content drifts from the scrollbar.
- Creating it where it is recreated often: create it once per list, in the component body.
