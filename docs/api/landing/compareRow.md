`compareRow` scores one row of a comparison table from the point of view of your own product: is it ahead of every other
column, level with the best of them, or behind? `HonestCompare` calls it for every row to decide which rows get an "Ahead"
or "Behind" tag, how the summary counts, and which rows the "only where we are behind" toggle keeps. You can call it
yourself to build your own summary or to test your data.

## When to use

- Reading the verdict of a `CompareRow` outside the table (a headline such as "Behind in 2 areas", a chart): **compareRow**.
- Drawing the table itself: `HonestCompare`.

## How it works

Cell values are scored: `true` = 2, `"partial"` = 1, `false` = 0. Any other value (text, a number, a node, `null`,
`undefined`) is **not scored**.

1. Your own score is the value under the column id `us`. If it is not scored, the row is not scored: `null`.
2. The other columns' scores are collected, ignoring the ones that are not scored. If none are left, the result is `null`.
3. Your score is compared with the **best** of the others: higher gives `1` (ahead), equal gives `0` (even), lower gives
   `-1` (behind).

So being behind one competitor is enough to be "behind", even when you beat the rest.

## Parameters

- `row` — a `CompareRow`: `{ label, values, note? }`; `values` maps column ids to cell values.
- `us` — the id of your own column (in `HonestCompare` it is the `us` prop, default `"us"`).

## Returns

`1`, `0`, `-1` or `null` as described above.

## Example

```tsx
import { compareRow, type CompareRow } from "march/landing";

const offline: CompareRow = { label: "Works offline", values: { us: "partial", a: true, b: false } };
const price: CompareRow = { label: "Free plan", values: { us: true, a: true } };
const support: CompareRow = { label: "Support", values: { us: "24/7 chat", a: "email" } };

console.log(compareRow(offline, "us")); // -1: "a" scores 2, we score 1
console.log(compareRow(price, "us"));   // 0: level with the best
console.log(compareRow(support, "us")); // null: text is not scored
```

## Common mistakes

- Using different ids than your `us` column: the result is `null` for every row because your own cell is missing.
- Expecting text to count: only `true`, `"partial"` and `false` are scored; put a verdict in a boolean and the detail in
  `note`.
- Expecting an average: it compares with the single best competitor, not the mean.
