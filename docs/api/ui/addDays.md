`addDays(iso, n)` moves a calendar date forward or backward by whole days. You give it a date written as an ISO string
(`"2026-11-30"`, the `IsoDate` type) and a number of days, and you get another ISO string. March's date components
(Calendar, DatePicker, Scheduler) store and pass dates in this plain string form, and this is the safe way to do day
arithmetic on it.

## When to use

- "Tomorrow", "next week", "30 days ago" on a date string: `addDays(today, 1)`, `addDays(d, 7)`, `addDays(d, -30)`.
- Months or years: use `addMonths()`, because months have different lengths. `addDays(d, 30)` is not "next month".
- Building a date from parts: `isoOf(2026, 12, 25)`.
- A date that includes a time of day: use a `Date` object or a time library; `addDays` knows only calendar days.

## Parameters

- `iso`: a date as `"YYYY-MM-DD"`. Anything else is not validated and gives an invalid or surprising result; check the text
  yourself when it comes from the user.
- `n`: a number of days; negative goes back; use whole numbers.

## Returns

A new ISO date string. The input is a string, so it is never modified.

## How it works

The date is turned into midnight UTC, the day of month is moved, and the result is written back as `YYYY-MM-DD`. Because
it works in UTC there are no daylight-saving surprises: adding one day across a clock change still lands on the next
calendar date, and month and year boundaries (including leap days) roll over correctly.

## Example

```ts
import { addDays, todayIso } from "march/ui";

const today = todayIso();                 // e.g. "2026-11-30"
addDays(today, 1);                        // "2026-12-01"
addDays("2028-02-28", 1);                 // "2028-02-29" (leap year)
addDays("2026-01-01", -1);                // "2025-12-31"

// A due date two weeks from now, as the string a DatePicker expects
let $due = addDays(todayIso(), 14);
```

## Common mistakes

- Passing a `Date` or a timestamp; it must be the `"YYYY-MM-DD"` string.
- Using `addDays(d, 30)` for "one month later": use `addMonths(d, 1)`.
- Expecting it to keep a time of day. The result is a date only.
