`todayIso()` returns today's date as a plain text string in the form `"2026-11-30"` (year-month-day), using the visitor's
local calendar. March date inputs, the scheduler, the Gantt chart and tables all store dates in this ISO format, so this
is the value to use for "today": a default date, a `min`, a highlight.

## When to use

- A date field should start on today, or must not allow earlier days: `initial={{ due: todayIso() }}`, `min: todayIso()`.
- Comparing a stored date with today: ISO dates sort like text, so `item.due < todayIso()` means "overdue".
- Moving from today: `addDays(todayIso(), 7)` and its siblings in the same module (`addMonths`, `startOfWeek`,
  `diffDays`).
- A moment with a time of day: use a `Date` or `DateTimeInput`'s `"YYYY-MM-DDTHH:mm"` value; `todayIso` has no time.

## How it works

It creates a `new Date()` and builds the string from its **local** year, month and day (`getFullYear`, `getMonth`,
`getDate`), zero-padded: `isoOf(y, m, d)`. It takes no arguments and has no state. Every call reads the clock again, so
it is not reactive: it does not change at midnight on its own.

The "local" part matters. `new Date().toISOString().slice(0, 10)` is the date in **UTC**, which at 23:30 in Istanbul
(UTC+3) already says tomorrow, and at 01:00 in New York still says yesterday. `todayIso()` gives the date on the
visitor's wall clock, which is what a person calls "today". The other helpers of the module work in UTC on ISO strings
only for arithmetic (so a daylight-saving change never shifts a day).

## Returns

An ISO date string `"YYYY-MM-DD"`.

## Example

```tsx
import { todayIso, Form } from "march/ui";

const Task = {
  title: { type: "text", required: true },
  // cannot be set in the past
  due: { type: "date", min: todayIso(), required: true },
};

export function NewTask(props: { save: (t: { title: string; due: string }) => Promise<void> }) {
  return <Form schema={Task} initial={{ due: todayIso() }} onSubmit={props.save} submitLabel="Add task" />;
}

// "overdue" check against a stored ISO date: call todayIso() where you need it
export const isOverdue = (due: string) => due < todayIso();
```

## Common mistakes

- Using `toISOString().slice(0, 10)` for "today": it is the UTC date, wrong around midnight for most of the world.
- Computing it once at module level for a page that stays open past midnight: call it where you need it.
- Parsing it with `new Date("2026-11-30")`: that is UTC midnight; use `utcDate(iso)` / `ymd(iso)` from the same module's
  helpers, or format with `formatIso`.
