`clampIso(iso, min, max)` keeps an ISO date (`"2026-03-14"`) inside an allowed window: a date before `min` becomes
`min`, a date after `max` becomes `max`, anything else comes back unchanged. Calendar uses it to keep its keyboard
cursor and the month it shows inside the `min` / `max` you gave it; it is exported so your own date code can apply the
very same rule.

## When to use

- You hold a date that came from somewhere else (a URL parameter, a saved filter, "today") and must keep it inside a
  booking window before you hand it to a Calendar or DatePicker.
- You step a date with your own buttons ("next week") and the result must not leave the allowed range.
- To *validate* a date (tell the user it is out of range) do not clamp: compare and show an error, since clamping
  silently changes what the user meant.

## How it works

The comparison is a plain string comparison. That is correct for ISO dates because `"YYYY-MM-DD"` sorts the same way as
the dates it stands for (four-digit years, zero-padded months and days). Nothing is parsed, so there is no time zone
and no daylight-saving effect.

## Parameters

- `iso` — the date to keep in range, `"YYYY-MM-DD"`.
- `min` — earliest allowed date, or `null` / `undefined` for no lower limit.
- `max` — latest allowed date, or `null` / `undefined` for no upper limit.

## Returns

A string: `min`, `max` or `iso`. When `min > max` (a broken window), a date before `min` still returns `min`.

## Example

```ts
import { clampIso } from "march/ui";
import { todayIso, addDays } from "march/forms";

const today = todayIso();
const last = addDays(today, 30);
// a date read from the address bar may be anything: keep it inside the next 30 days
const start = clampIso(new URL(location.href).searchParams.get("day") ?? today, today, last);
```

## Common mistakes

- Passing non-ISO text such as `"14.03.2026"` or a `Date`: the string comparison then gives meaningless results. Parse
  first (`parseDate` from DatePicker) and clamp the ISO result.
- Passing a date-time (`"2026-03-14T10:00"`) against date-only limits: `"2026-03-14T10:00" > "2026-03-14"`, so it is
  clamped to `max` on the last day. Slice to the first 10 characters first.
