`timeTicks(start, stop, count)` chooses where the labels of a time axis go. Instead of dividing the range into equal
pieces (which would give labels like "13:47:21"), it picks moments that people recognise: whole seconds, minutes, hours,
midnights, Mondays, the first of a month, the first of a year.

## When to use

- A chart axis or a grid you draw yourself over a time range and you want sensible tick positions.
- You use `scaleTime(domain)`: its `ticks(n)` calls this function, so you usually get it for free.
- The axis is numbers or categories: use `niceTicks` / a band scale instead.

## How it works

It takes the span `stop − start` and walks a fixed list of steps (1, 5, 15, 30 seconds; 1, 5, 15, 30 minutes; 1, 3, 6,
12 hours; 1, 2 days; a week; 1 and 3 months; 1 year) and uses the first one that gives at most `count` ticks. Beyond
that it uses a whole number of years chosen by a nice-number rule. Then it lists every boundary of that step inside
`[start, stop]`:

- seconds, minutes, hours: multiples of the step, counted in local time (so a 6-hour step lands on local 00:00, 06:00…
  even where the time zone is not a whole number of hours from UTC);
- days: local midnights; the 7-day step starts on **Mondays**;
- months and quarters: the first of the month, aligned to multiples (quarters start in January, April, July, October);
- years: January 1st, aligned to the step.

Ticks outside the range are not returned. The result may have fewer ticks than `count`; it is a goal, not a promise. If
`stop` is not greater than `start`, you get `[start]` (or `[]` when `start` is not finite).

## Parameters

- `start`, `stop` — the range as `Date`s or epoch milliseconds.
- `count` — the most ticks you want (default 6).

## Returns

An array of epoch milliseconds, ascending. It does not format them: use `Intl.DateTimeFormat` or your chart's tick
format.

## Example

```ts
import { timeTicks } from "march/charts";

const from = new Date(2026, 10, 1).getTime();
const to = new Date(2026, 11, 1).getTime();

// about 6 ticks across November: every Monday
const marks = timeTicks(from, to, 6);
const labels = marks.map((t) => new Date(t).toLocaleDateString("en", { month: "short", day: "numeric" }));

// a one-hour range gives clean 15-minute marks
timeTicks(Date.now() - 36e5, Date.now(), 5);
```

## Common mistakes

- Formatting with one fixed format for every range: a label like "Nov 3" is wrong for a one-hour axis. Pick the format
  from the step (the distance between two ticks).
- Expecting the first tick to equal `start`: ticks are boundaries, so the first one is the first boundary at or after
  `start`.
- Assuming UTC: day and larger steps follow the viewer's local time zone.
