`addMonths(iso, n)` moves an ISO date (`"YYYY-MM-DD"`) forward or backward by whole calendar months and returns the new
ISO string. It is the right tool for "next month", "in 3 months" or "a year ago" (`n = -12`), because it understands that
months are not the same length.

## When to use

- Month-based steps: a monthly subscription renewal, the "next month" arrow of a calendar, a billing period.
- Day-based steps: use `addDays()`.
- Moving a date by whole weeks: `addDays(iso, 7 * n)`.

## Parameters

- `iso`: a date as `"YYYY-MM-DD"` (not validated: check user text yourself).
- `n`: number of months; negative goes back. Twelve months is a year.

## Returns

A new ISO date. The day of the month is kept when the target month has it; otherwise it is **clamped** to the last day
of that month.

## How it works

The year and month are shifted first (a shift past December or January carries into the neighbouring year), the length
of the target month is looked up, and the day is the smaller of the original day and that length. Everything is done in
UTC, so time zones and daylight saving never change the answer.

## Example

```ts
import { Button, addMonths } from "march/ui";

addMonths("2026-11-30", 1);   // "2026-12-30"
addMonths("2026-12-15", 1);   // "2027-01-15"  (rolls into the next year)
addMonths("2026-01-31", 1);   // "2026-02-28"  (clamped: February has no 31st)
addMonths("2028-01-31", 1);   // "2028-02-29"  (leap year)
addMonths("2026-03-31", -1);  // "2026-02-28"

// Calendar navigation with March JSX
let $month = "2026-11-01";
const Nav = () => (
  <div>
    <Button on:click={() => ($month = addMonths($month, -1))}>Previous</Button>
    <Button on:click={() => ($month = addMonths($month, 1))}>Next</Button>
  </div>
);
```

## Common mistakes

- Chaining it and expecting to come back: `addMonths(addMonths("2026-01-31", 1), 1)` is `"2026-03-28"`, not
  `"2026-03-31"`, because the first step already clamped the day. Add the total once: `addMonths("2026-01-31", 2)`.
- Using `addDays(d, 30)` as "one month": the answer drifts.
