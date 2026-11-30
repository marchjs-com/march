`DateTimeInput` edits a moment in time, such as when a meeting starts or when a post goes live, as two fields side by
side: a DatePicker for the day and a TimeInput for the hour and minute. The person sees and types **local** time; the
value your code gets is one ISO timestamp in **UTC**, exactly like `new Date().toISOString()`
(`"2026-03-14T08:30:00.000Z"`), ready to send to a server or store in a database.

## When to use

- A single point in time that the server stores as a timestamp (event start, scheduled publish, reminder):
  **DateTimeInput**.
- A calendar date with no time (birthday, due date): **DatePicker**. Storing a date-only value as a timestamp shifts
  it across time zones.
- A time of day with no date (opening hours): **TimeInput**.
- A start and an end: two DateTimeInputs, or **DateRangePicker** when whole days are enough.

## How it works

The component runs once and keeps two internal signals, the local date (`"YYYY-MM-DD"`) and the local time
(`"HH:MM"`):

- **Value in.** Whenever the bound value changes it is read with March's `toDate` (an ISO string, a `Date`, a number
  of seconds or milliseconds, or a Firestore-like `{ seconds }` object) and split into the local date and time. An
  empty value clears both fields.
- **Value out.** When either field changes, the two are joined in the **local** time zone
  (`new Date(y, m - 1, d, hh, mm)`) and written as `toISOString()`. If there is no date, `null` is written. If there
  is a date but the time field is empty, `defaultTime` is used (default `"00:00"`).
- Seconds and milliseconds are not edited: a value set with seconds shows hours and minutes, and the next edit writes
  `:00` seconds.
- `disabled` and `readonly` are live on both fields; `min`, `max`, `firstDay` and `picker` are passed to the
  DatePicker when the component is created.

## Props

- `value` / `bind:value` — the ISO timestamp (UTC) or `null`. Default `null`. On input it also accepts a `Date` or a
  number; on output it always writes an ISO string.
- `defaultTime` — the time used when only a date is entered, `"HH:MM"`. Default `"00:00"`.
- `min`, `max` — earliest / latest **date** (ISO day) for the date part. There is no time limit.
- `firstDay` — first day of the week in the calendar.
- `timeLabel` — accessible name of the time field. Default "Time".
- `picker` — extra props for the DatePicker (`icon`, `labels`, `calendar`, `locale`, `placeholder`).
- `id` — id of the date field (default: the Field's id), so a Field label points at the date.
- `aria-label` — name of the date field outside a Field (default "Date").
- `disabled`, `readonly`, `onBlur` (date field), `class` — the common control props.

## Events

`onChange(iso | null)` after the date or the time changes to a complete value.

## Example

```tsx
import { DateTimeInput } from "march/ui";
import { Field, todayIso } from "march/forms";

function SchedulePost(props: { publish: (at: string) => void }) {
  let $at: string | null = null;
  return <form on:submit|prevent={() => $at && props.publish($at)}>
    <Field label="Publish at" help="Your local time">
      {/* a date alone means 09:00; no dates in the past */}
      <DateTimeInput bind:value={$at} defaultTime="09:00" min={todayIso()} timeLabel="Publish time" />
    </Field>
    {/* the stored value is UTC: show it back in local time */}
    <p>{$at ? new Date($at).toLocaleString() : "Not scheduled"}</p>
  </form>;
}
```

## Accessibility and keyboard

Two ordinary inputs in the Tab order. Inside a Field the date part takes the Field's label; outside a Field it is named
by `aria-label` or "Date". The time part is named by `timeLabel` ("Time"). Each part has its own keyboard: the
DatePicker opens its calendar with Alt+ArrowDown, the TimeInput takes typed digits.

## Common mistakes

- Treating the value as local time: it is UTC (`…Z`). Convert with `new Date(value)` for display, never by slicing the
  string.
- Comparing the value with a date-only string (`$at > "2026-03-14"`): compare `Date` objects or full timestamps.
- Expecting `min` / `max` to limit the time of day: they limit the date only.
- Using it for a date-only field: a birthday stored at local midnight may read as the previous day in another time
  zone. Use DatePicker.
