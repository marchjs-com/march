# BudgetPlanner

A month's income and where it goes. Rows of spending (a name and an amount, each with its colour) are edited in place,
added and removed. A donut shows each row's share of the income with what is left as its own grey slice; a bar fills
with what is spent, warns near the end and turns red past it; the "spent" and "left" figures glide to their new
values. A household page, a student budget, a trip budget.

It is UI only: it adds up what people type. No account is read, no money moves and nothing is recommended.

```tsx
import { BudgetPlanner } from "march/calc";

<BudgetPlanner currency="TRY" />
<BudgetPlanner bind:income={$income} bind:items={$rows} warnAt={0.8} />
<BudgetPlanner income={4200} items={rows} editable={false} chart={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `income` | `number` | `30000` | `bind:income` |
| `items` | `{ id, label, amount, color? }[]` | five example rows | `bind:items`; `color` is a theme token |
| `currency` | ISO 4217 | `"USD"` | |
| `editable` | `boolean` | `true` | inputs, add and remove; false shows the figures only |
| `chart` | `boolean` | `true` | the donut |
| `warnAt` | `number` | `0.9` | share of income from which the bar warns |
| `onSummary` | `({ income, spent, left, share }) => void` | | |
| `labels` | `{ income, spent, left, over, add, newItem, name(n), amount(name), remove(name), chart, share(percent) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | figures glide, slices turn, rows slide in |
| `class` | | | |

## Accessibility

Every input is named ("Name of row 2", "Amount for Rent"), remove buttons say which row. The bar is a progressbar named
"72% of income spent"; over budget the tile says "Over budget" in words, not colour alone. The donut is PieChart with
keyboard slices and a data table.

## Composed of

MoneyInput, TextInput (rows), IconButton (remove), Button (add), PieChart (shares), Progress (spent), StatTile (figures).
