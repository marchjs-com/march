`Pagination` lets people move through a list that is split into pages: search results, a table of orders, a feed with
"Older" and "Newer". It has two looks. The default draws numbered page buttons with Previous / Next arrows, keeping the
first page, the last page and the pages around the current one, and folding the rest into "…". `variant="simple"`
draws only Previous / Next with optional texts ("21–40 of 134", "Page 2 of 7") and a rows-per-page select; it also
works when the number of pages is unknown, as with cursor-based APIs. Pages are counted from 1.

## When to use

- Results that people browse in pages, where jumping to a page by number helps: **Pagination**.
- A table with built-in paging: **Table** (with `urlKey`) or `crud()` already draw their own pager.
- A feed where the next page is fetched by cursor (`after=…`): **Pagination** with `variant="simple"` and
  `hasPrev` / `hasNext`, or an infinite list.
- A few slides or onboarding screens: **PageDots**.

## How it works

Pagination runs once and renders a `<nav>`. It never stores the page: it reads `page` and, when a button is pressed,
calls `onPage(p)` and `setPage(p)` (what `bind:page` uses). You keep the page in a signal, usually the same signal your
`query()` key reads, so the data reloads when it changes.

- **Page count.** `pages` if given; otherwise `Math.ceil(total / size)` when `total` is given (`size` defaults to
  20); always at least 1. Without either, the count is unknown: only the simple variant makes sense then.
- **Which numbers show.** Page 1, the last page, and `siblings` pages on each side of the current one (default 1).
  Near either end a few more are shown so the row keeps the same length; every gap becomes one "…" mark.
- **Previous / Next** are disabled on the first / last page. In cursor mode `hasPrev` / `hasNext` decide instead, and
  `onPrev` / `onNext` are called in place of `onPage`.
- **Simple variant.** The range text "21–40 of 134" is shown when `total` is known (a polite live region, so screen
  readers hear the change); "No results" when `total` is 0. The "Page 2 of 7" status between the buttons is shown
  when the page count is known. `sizes` adds a rows-per-page `Select` that calls `onSize(n)`.
- Every value (`page`, `pages`, `total`, `size`, `hasPrev`, `hasNext`) may be an accessor or signal and stays live.

## Props

- `page` — current page, 1-based. Default `1`. Use `bind:page={$page}` for two-way binding.
- `pages` — page count; or give `total` (+ `size`).
- `onPage` / `setPage` — `(p) => void`, called with the chosen page.
- `total` — number of rows; gives the page count and the range text.
- `size` — rows per page. Default `20`.
- `siblings` — pages shown on each side of the current one. Default `1`.
- `variant` — `"numbers"` (default) or `"simple"`.
- `sizes`, `onSize` — simple variant: the choices of the rows-per-page select and its callback.
- `hasPrev`, `hasNext`, `onPrev`, `onNext` — cursor mode (simple variant, no page count).
- `info` — simple: the range text; `false` hides it, a function `({ from, to, total }) => content` replaces it.
- `status` — simple: the "Page 2 of 7" text; `false` hides it, `(page, pages) => content` replaces it.
- `controls` — `false` removes the Previous / Next buttons.
- `prev`, `next` — content of those buttons: an icon or a short text (defaults: chevrons; simple adds "Previous" /
  "Next").
- `gap` — the mark for skipped pages: dots (default), your own icon or text, or `false` for none.
- `label` — accessible name of the `<nav>`. Default "Pagination".
- `labels` — `{ previous?, next?, page?(n), sizes? }`: names of the buttons, a page button and the select.
- `class` — extra class on the `<nav>`.

## Example

```tsx
import { Pagination } from "march/ui";
import { query } from "march/data";

function Orders() {
  let $page = 1;
  let $size = 20;
  // the key reads $page and $size: changing them loads that page
  const orders = query(({ signal }) => api.orders({ page: $page, size: $size }, { signal }), { key: () => ["orders", $page, $size] });
  return <section>
    <OrderList rows={orders()?.rows ?? []} />
    <Pagination bind:page={$page} total={orders()?.total ?? 0} size={$size} />
    {/* the compact form under a mobile list, with a rows-per-page select */}
    <Pagination variant="simple" bind:page={$page} total={orders()?.total ?? 0} size={$size}
      sizes={[20, 50, 100]} onSize={(n) => { $size = n; $page = 1; }} />
  </section>;
}
```

Cursor mode: `<Pagination variant="simple" hasPrev={!!$before} hasNext={!!$after} onPrev={older} onNext={newer} />`.

## Accessibility and keyboard

A `<nav>` landmark named "Pagination" (or `label`). Each page is a native button in the Tab order, activated with
Enter or Space; the current one has `aria-current="page"`. By default a page button is named by its number; give
`labels.page` (`(n) => "Page " + n`) for a fuller name. Previous / Next have accessible names and are disabled at the
ends; the "…" is hidden from assistive technology. In the simple variant the default buttons carry visible text, your
own content gets the accessible name, and the range text is a polite live region.

## Common mistakes

- Treating `page` as 0-based: the first page is `1`.
- Forgetting to reset the page when the filter or `size` changes: page 7 of the old result may not exist.
- Passing `pages={0}` for an empty list: the count is never below 1, so one page shows; hide the pager when there are
  no rows if you prefer.
- Using the numbered variant in cursor mode: without a page count it shows a single page; use `variant="simple"`.
