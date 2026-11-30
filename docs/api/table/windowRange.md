`windowRange(input)` answers one question for a long list of equally tall rows: given how far the container is scrolled
and how tall it is, which rows should exist in the DOM, and how tall must the empty spacers above and below be so the
scrollbar still looks right? It is the pure maths behind virtual scrolling: render only a few dozen rows of ten thousand,
and the page stays fast.

## When to use

- You build your own virtual list of fixed-height rows and keep the scroll position yourself: **windowRange**.
- You want a signal-driven window bound to a scroll container: `createVirtual()` wraps this function.
- Rows with different heights: not supported here; the table's virtual mode needs a fixed `rowHeight`.
- A normal `<Table>`: set `virtual` on it; you never call this.

## Parameters

One object:

- `count` - the total number of rows.
- `scrollTop` - how far the container is scrolled, px (default 0; negative values are treated as 0).
- `height` - the visible height of the container, px.
- `rowHeight` - the height of every row, px.
- `overscan` - extra rows to render above and below the visible ones so fast scrolling does not show blanks (default 6).

## Returns

`{ start, end, top, bottom }`. Render the rows with index from `start` up to but not including `end`. `top` is the
height in px of the spacer to put above them (`start * rowHeight`), `bottom` the spacer below (`(count - end) *
rowHeight`, never negative). With 1 000 rows of 40 px in a 400 px box, scrolled to 2 000 px, you get rows 44 to 66 (the 10 visible
rows are 50 to 59, plus 6 of overscan on each side), a top spacer of 1 760 px and a bottom spacer of 37 320 px.

## Example

```ts
import { windowRange } from "march/table";

const rows = Array.from({ length: 1000 }, (_, i) => `Row ${i}`);
const box = document.querySelector<HTMLElement>("#list")!;

function draw() {
  const { start, end, top, bottom } = windowRange({
    count: rows.length,
    scrollTop: box.scrollTop,
    height: box.clientHeight,
    rowHeight: 40,
  });
  // spacers keep the scrollbar the size of all 1000 rows
  box.innerHTML = `<div style="height:${top}px"></div>${rows.slice(start, end).map((r) => `<div style="height:40px">${r}</div>`).join("")}<div style="height:${bottom}px"></div>`;
}
box.addEventListener("scroll", draw, { passive: true });
draw();
```

## Common mistakes

- Rows that are not exactly `rowHeight` tall (wrapped text, padding outside the row): the spacers drift and the list
  jumps while scrolling. Keep the height fixed.
- Forgetting `end` is exclusive: use `slice(start, end)`.
- Passing the container's total scroll height as `height`: pass the visible height (`clientHeight`).
