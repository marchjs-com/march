`dayLabel(value, now?)` turns a date into the word a chat shows on a day separator: "Today", "Yesterday", or otherwise
the date in the `medium` format of the active locale. `ChatThread` uses it to label each day; it is exported so your own
lists (an activity feed, a notification centre, a custom `days` renderer) can use exactly the same wording.

## Parameters

- `value` — a `Date`, an ISO string or a timestamp in milliseconds. It is passed to `new Date(value)`.
- `now` — the moment treated as "today"; default `new Date()`. Pass it to test the function, or to render a list
  relative to a fixed time.

## Returns

A string. The comparison is by **calendar day in the local time zone**, not by 24-hour distance: 23:50 yesterday is
"Yesterday" even if it was ten minutes ago. "Today" and "Yesterday" go through March's translation (`t`), so they follow
the active language; any other day is formatted with the `date` pipe (`medium`), which also follows the locale.

## Example

```ts
import { dayLabel } from "march/ui";

dayLabel(Date.now()); // "Today"
dayLabel(new Date(Date.now() - 86_400_000)); // "Yesterday"
dayLabel("2026-03-04T10:00:00Z"); // e.g. "Mar 4, 2026" (depends on the locale)

// A custom separator for ChatThread that keeps the same wording and adds the weekday
<ChatThread messages={$messages} days={(date) => `${dayLabel(date)} · ${date.toLocaleDateString(undefined, { weekday: "long" })}`} />;
```

## Common mistakes

- Calling it once and storing the text: "Today" is only true today. Call it where the text is drawn.
- Expecting "Tomorrow" or "Last week": only today, yesterday and everything else exist. Write your own function when
  you need more cases.
- Passing a date-only string such as `"2026-03-04"`: JavaScript reads it as UTC midnight, which can land on the previous
  local day in time zones west of UTC.
