`isEmptyFilter(value)` answers "does this filter value mean no filter at all?". A filter box that has been cleared can
hold `""`, `null`, an empty list of checked options, or a range whose two ends are both blank; all of them mean the
person is not filtering. The table uses this to decide which filters are active, to show the chips, to build the URL and
to send only real filters to the server. You use it when you read `table.filters()` yourself or build your own filter UI.

## When to use

- Deciding whether to apply a filter value, or to show a "clear" button for it: **isEmptyFilter**.
- Listing the filters currently in use: `table.activeFilters()` already skips empty ones.
- Testing a row against a filter: `matchFilter()`; call this first and skip empty values.

## Parameters

- `value` - a filter value as the table stores it: a string (text), a boolean (bool filter), an array (select), or an
  object (`{ min, max }`, `{ from, to }`).

## Returns

`true` when the value means "no filter":

- `null`, `undefined` or `""`;
- an empty array;
- an object whose values are all `null`, `undefined` or `""`.

Everything else is `false`, including `0`, `false` and an array of choices. `false` is a real filter: a bool filter set to
"No" must not be treated as empty.

## Example

```ts
import { isEmptyFilter } from "march/table";

isEmptyFilter("");                         // true
isEmptyFilter(null);                       // true
isEmptyFilter([]);                         // true
isEmptyFilter({ min: "", max: null });     // true
isEmptyFilter({ min: 10, max: null });     // false (a lower bound is a filter)
isEmptyFilter(false);                      // false (bool filter "No")
isEmptyFilter(0);                          // false

// keep only the filters worth sending to a server
const active = Object.fromEntries(Object.entries(table.filters()).filter(([, v]) => !isEmptyFilter(v)));
```

## Common mistakes

- Using `!value` to test for emptiness: it treats `false` and `0` as empty and drops legitimate filters.
- Calling `matchFilter` with an empty value: a range with no bounds still rejects rows whose value is missing, and a text
  filter matches everything. Check emptiness first.
