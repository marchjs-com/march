`Grid` lays its children out in rows and columns that adapt to the space they have and never overflow sideways. You
either ask for a number of columns (`cols={3}`), which steps down on tablets and phones and never gets narrower than a
minimum column width, or for automatic columns of at least a given width (`min="16rem"`), which fit as many as the box
allows. On top of that it can tidy the last row (`fill`, `balance`) and make every row as tall as the tallest
(`equal`). All of it is CSS (grid, flex-wrap, container and `:has()` rules); no script measures anything.

## When to use

- Cards, tiles, products, photos, dashboard widgets: anything that reads as a set of similar boxes. **Grid**.
- Items in one line or one column: **Stack**.
- A table of data with headers and sorting: **DataGrid** / the table module.
- Very long lists (thousands of items): **VirtualList**, which renders only what is visible.

## How it works

`Grid` runs once and returns a `<div class="m-grid">` with classes chosen from its props. There are four modes:

- **Columns** (`cols`, the default): a CSS grid with up to `cols` equal columns. At 1024 px and below, 4–6 columns
  become 2; at 640 px and below every grid becomes 1 column. Before that, if the box is too narrow for `cols` columns of
  at least `minCol` (default 9rem), it uses fewer.
- **Automatic** (`min`): as many columns of at least `min` as fit, filling the row.
- **Flex** (`fill` or `balance` without the next mode): items wrap in a flex row whose basis is a column fraction, so a
  short last row can grow (`fill`) and `balance` can pick a better column count for the item count, using `:has()`
  rules (5 items in 4 columns become 3 + 2 instead of 4 + 1).
- **Span** (`cols` with `fill` or `equal`, and no `min` or `balance`): a grid where the last row's items span the free
  columns, so the last row is filled **and** all rows can be equally tall. Here `minCol` is rounded to the nearest of
  9rem, 13rem or 17rem, the sizes the generated container queries exist for.

The mode, `cols`, `min`, `minCol`, `fill` and `balance` are read once at creation; `gap`, `equal` and `class` live in
the class binding and may change. Other props (`id`, `role`, `aria-*`, `data-*`, `style`) go to the element. A card
that is the only child of a cell still fills the cell, so cards in a row line up.

## Props

- `cols` — number of columns, 1–6 (values outside are clamped). Default `2`.
- `min` — a CSS length (`"16rem"`, `"240px"`): automatic columns of at least this width instead of a fixed count.
- `gap` — a spacing token step 0–8 between cells (0 = none … 4 = 1rem, the default … 8 = 4rem).
- `fill` — what the last row does with free space: `"stretch"` (its items share it equally) or `"last"` (only the last
  item grows). Without it the columns stay aligned and the row ends with a gap.
- `balance` — `true` picks a column count that spreads the items more evenly over the rows.
- `minCol` — the narrowest a column may get before fewer columns are used. Default `"9rem"`.
- `equal` — `true` makes every row as tall as the tallest one in the whole grid. Items in one row are always equally
  tall.
- `class` — extra class on the root (`.m-grid`).
- `children` — the cells.

## Example

```tsx
import { Grid, Card, Button } from "march/ui";
import { For } from "march";

type Plan = { id: string; name: string; price: string };

function PlanPicker(props: { plans: Plan[]; choose: (id: string) => void }) {
  // 3 columns on desktop, 1 on phones; the last row fills, all rows equally tall
  return <Grid cols={3} gap={5} minCol="17rem" fill="stretch" equal>
    <For each={props.plans} key="id">{(plan) =>
      <Card title={plan().name} subtitle={`${plan().price} / month`}>
        <Button variant="primary" on:click={() => props.choose(plan().id)}>Choose {plan().name}</Button>
      </Card>}
    </For>
  </Grid>;
}
```

## Accessibility and keyboard

Grid is a plain `div` with no role: it only places things, and the reading and Tab order follow the source order of
the children (the layout never reorders them). When the cells form a list, give the grid `role="list"` and each cell
`role="listitem"`, or render list items inside. It has no keyboard behaviour of its own.

## Common mistakes

- Expecting 6 columns on a laptop and getting fewer: `minCol` (9rem) wins when the box is too narrow; lower it, or let
  fewer columns through.
- Changing `cols` from a signal: the column classes are set once. Render another Grid with `<If>`, or use `min`
  so the count adapts by itself.
- Combining `min` with `fill="last"`: automatic columns already grow to fill the row, so `"last"` changes something
  only with `cols`.
- Using `gap="1rem"`: `gap` is a token step (0–8), not a CSS length.
