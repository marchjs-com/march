`Pager` is the Previous / Next page control under a list or table: "‹ Previous · 21–40 of 134 · Next ›". It is the
older name of `<Pagination variant="simple">` kept for apps written before Pagination existed, so it is `Pagination`
with the simple look and a few extra class names. In new code use **Pagination** directly; it has more options (numbered
pages, custom labels, `status`, `gap`).

## When to use

- Maintaining code that already uses `Pager` (its `.m-pager`, `.m-pager-info`, `[data-prev]` and `[data-next]` hooks
  keep working).
- New code: **Pagination** (`variant="simple"` gives the same thing, `variant="numbers"` shows page numbers).
- Infinite scroll or "load more": a **Button** that loads the next page is simpler.

## How it works

It calls `Pagination` with `variant: "simple"`, passes all your props through unchanged (so accessors stay live), adds
the class `m-pager` to the `<nav>`, adds `m-pager-info` to the range text and puts `data-prev` / `data-next`
attributes on the first and last button. There are two modes:

- **Offset mode** (you know the total): give `page` (1-based), `total` and `size`. The control shows "21–40 of 134" and
  "Page 2 of 7", disables Previous on the first page and Next on the last, and calls `onPage(newPage)`. A `sizes` list
  adds a "Rows per page" select that calls `onSize`.
- **Cursor mode** (the server gives "next cursor", no total): give `hasPrev`, `hasNext`, `onPrev`, `onNext`. The
  buttons are enabled by those booleans and call those handlers instead of `onPage`.

## Props

- `page` — current page, 1-based (offset mode). A value, signal or accessor. `bind:page={$page}` works.
- `total` — number of rows; with `size` it gives the page count and the range text.
- `size` — rows per page (Pagination's default is 20).
- `onPage(page)` — called with the new page.
- `sizes` — the rows-per-page choices, for example `[20, 50, 100]`; shows the select. `onSize(size)` is called with the
  pick; you must update `size` yourself.
- `hasPrev`, `hasNext` — cursor mode: is there a page before / after?
- `onPrev`, `onNext` — cursor mode handlers.
- `class` — extra class on the root.

Every other Pagination prop can be passed too (they are forwarded).

## Example

```tsx
import { Pager, Table } from "march/ui";

function OrdersTable(props: { orders: { id: number }[]; total: number }) {
  let $page = 1;
  let $size = 20;
  return <section>
    <Table rows={props.orders} columns={[{ key: "id", label: "Order" }]} />
    {/* offset mode: the page lives in a signal; the data is loaded for it elsewhere */}
    <Pager bind:page={$page} total={props.total} size={$size} sizes={[20, 50]} onSize={(n) => { $size = n; $page = 1; }} />
  </section>;
}
```

## Accessibility and keyboard

It is a `<nav aria-label="Pagination">` with real buttons (Tab, Enter / Space). The range text is a polite live region,
so a screen reader announces "41–60 of 134" after a page change. Previous and Next are truly disabled when they cannot
be used.

## Common mistakes

- Not resetting to page 1 when the page size or the filter changes: the old page may no longer exist.
- Giving `hasNext` in cursor mode but leaving `onNext` out: the button enables and does nothing.
- Starting `page` at 0: pages are 1-based.
