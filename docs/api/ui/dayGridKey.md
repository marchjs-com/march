`dayGridKey(e, iso, firstDay, forward)` answers: "the person pressed this key while focused on this day; which day should
focus move to?" It is the keyboard map of a month grid, shared by `Calendar` and the Scheduler's month view so both behave the
same. It is a plain calculation: it moves nothing and touches no DOM.

## When to use

- You build your own day grid (a booking calendar, a heat-map of days) and want standard calendar keyboard navigation.
- You only need a ready calendar: use `Calendar` or `DatePicker`, which already use it.
- Focus movement within a list or table rather than days: that is a different helper, not this one.

## Parameters

- `e`: anything with a `key` and optional `shiftKey` (a `KeyboardEvent`).
- `iso`: the day that currently has focus, as `"YYYY-MM-DD"`.
- `firstDay`: the first column of your week, `0` = Sunday … `6` = Saturday (take it from `firstDayOf(locale)`).
- `forward`: `1` (default) when columns run left to right; `-1` for right-to-left layouts, which swaps the meaning of the
  left and right arrows.

## Returns

The target day as an ISO string, or `null` when the key is not a navigation key (so you can ignore it and not
`preventDefault`).

| Key | Moves to |
|---|---|
| ArrowLeft / ArrowRight | previous / next day (reversed when `forward` is -1) |
| ArrowUp / ArrowDown | same weekday, previous / next week |
| Home / End | first / last day of the week containing `iso`, per `firstDay` |
| PageUp / PageDown | one month back / forward (Shift: one year); the day is clamped to the shorter month |

## Example

```tsx
import { dayGridKey, firstDayOf } from "march/ui";

let $focused = "2026-11-30";
const first = firstDayOf("tr");   // 1 = Monday

const onKeyDown = (e: KeyboardEvent) => {
  const next = dayGridKey(e, $focused, first);
  if (!next) return;              // not a navigation key
  e.preventDefault();
  $focused = next;                // then focus the cell for `next`
};
```

## Common mistakes

- Calling `e.preventDefault()` before checking for `null`: you would block Tab and typing.
- Using a Sunday-first `firstDay` for a Monday-first grid: Home and End would land on the wrong ends of the row.
- Forgetting `forward: -1` in right-to-left locales, so the arrows move the wrong way.
