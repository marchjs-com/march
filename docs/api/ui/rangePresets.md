`rangePresets(today?)` returns the list of ready-made periods that DateRangePicker shows by default: Today, Last 7 days,
Last 30 days, Last 90 days and This month. Each item is a `RangePreset` (`{ id, label, range }`) whose range is computed
from the `today` you pass. Call it when you want the built-in presets as a starting point for your own list: add
"Yesterday", drop "Last 90 days", or reorder them, then hand the result to `<DateRangePicker presets={…} />`.

## When to use

- Extending or trimming DateRangePicker's default presets.
- Computing the same periods outside the picker (a dashboard that loads "last 30 days" before the picker is touched, a
  server query with the same bounds).
- When the defaults are exactly what you need, do not call it: DateRangePicker uses them by itself.

## How it works

All ranges end on `today` and are inclusive of both ends, built with UTC day arithmetic on ISO strings (no time zone
shift):

| id | label | from | to |
|---|---|---|---|
| `today` | Today | today | today |
| `7d` | Last 7 days | today − 6 | today |
| `30d` | Last 30 days | today − 29 | today |
| `90d` | Last 90 days | today − 89 | today |
| `month` | This month | the 1st of today's month | today |

Labels go through March's `t` function when the list is built, so they are translated into the current app language.
The function returns a new array each call; nothing is cached.

## Parameters

- `today` — the reference day as `"YYYY-MM-DD"`. Default: `todayIso()`, the current local date.

## Returns

`RangePreset[]`: `{ id: string; label: string; range: { from: IsoDate; to: IsoDate } }` for each period above.

## Example

```tsx
import { DateRangePicker, rangePresets } from "march/ui";
import { todayIso, addDays } from "march/forms";

const today = todayIso();
// keep the short periods, add "Yesterday" at the start
const presets = [
  { id: "yesterday", label: "Yesterday", range: { from: addDays(today, -1), to: addDays(today, -1) } },
  ...rangePresets(today).filter((p) => p.id !== "90d"),
];

function Filter() {
  let $range = presets.find((p) => p.id === "30d")!.range;
  return <DateRangePicker bind:value={$range} presets={presets} />;
}
```

## Common mistakes

- Building the list once at module load in a long-running app: "today" is frozen at that moment. Build it where it is
  used, or pass `today` to DateRangePicker and let it build the defaults.
- Expecting "This month" to reach the end of the month: it stops at `today`.
