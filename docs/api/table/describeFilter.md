`describeFilter(col, value)` writes a filter as a short piece of text a person can read: `10 – 50`, `≥ 10`, `Open, Late`,
`“ada”`. `<Table>` shows it in the removable chips under the toolbar ("Price: 10 – 50"). Use it when you show
active filters yourself, for example in a summary line or a tooltip.

## When to use

- Showing a filter's value in words: **describeFilter**.
- Listing which filters are on, with their column labels: `table.activeFilters()` returns `{ key, label, value, text }`
  already, where `text` comes from this function.
- Whether a filter is on at all: `isEmptyFilter()`.

## Parameters

- `col` - the column, or any object with `filter` (the kind) and `options`. The kind decides the wording.
- `value` - the filter value, which must not be empty (check with `isEmptyFilter` first).

## Returns

A string, by kind:

- `range` and `dateRange`: both ends give `a – b` (an en dash); only a lower bound gives `≥ a`; only an upper bound gives
  `≤ b`. Range keys are `min` / `max`, date range keys `from` / `to`.
- `select`: the labels of the chosen options, joined with commas. A value that is not among the options is shown as is.
- `bool`: "Yes" or "No" (translated).
- anything else (text): the text in curly quotes, such as `“ada”`.

## Example

```ts
import { describeFilter } from "march/table";

describeFilter({ filter: "range" }, { min: 10, max: 50 });        // "10 – 50"
describeFilter({ filter: "range" }, { min: 10 });                 // "≥ 10"
describeFilter({ filter: "dateRange" }, { to: "2025-12-31" });    // "≤ 2025-12-31"
describeFilter({ filter: "bool" }, true);                         // "Yes"
describeFilter({ filter: "select", options: [{ value: "o", label: "Open" }, { value: "l", label: "Late" }] }, ["o", "l"]); // "Open, Late"
describeFilter({ filter: "text" }, "ada");                        // "“ada”"
```

## Common mistakes

- Calling it with an empty value: a range with no ends reads "≤ undefined". Skip empty filters.
- Expecting localized dates: the range ends are printed as stored (ISO date text); format them yourself if you need to.
