`dateTime(options?)` is a `date()` mask for a date and a time in one field: the locale's date order, a space, then
`HH:mm` (`DD.MM.YYYY HH:mm` in Turkish). With `seconds: true` it ends in `HH:mm:ss`. The bound value is an ISO string
`"2026-03-14T09:30"`.

## When to use

- One field for a moment in time (an appointment, a log time): **dateTime**.
- A date only: `date()`. A time only: `time()`.
- Two separate fields (a date and a time): two masks, and join the ISO values yourself.

## Parameters

Everything of `date()` except `format` (it is built for you):

- `seconds` — add `:ss`. Default `false`.
- `locale` — the order of the date part and the hint letters (default: the app locale).
- `min`, `max` — ISO limits such as `"2026-03-01T08:00"`.
- `template`, `autocomplete`, `name` — as in `date()`.

## Returns

A `Mask` of kind `"date"`. Its `toValue` gives `"YYYY-MM-DDTHH:mm"` (`:ss` with seconds) or `null` while unfinished.

## Example

```tsx
import { dateTime } from "march/mask";
import { TextInput } from "march/ui";

function Appointment() {
  let $when = "";    // "2026-03-14T09:30"
  return <TextInput
    aria-label="Appointment"
    bind:value={$when}
    mask={dateTime({ min: "2026-03-01T08:00", locale: "tr" })}   // "DD.MM.YYYY HH:mm"
    maskValue="parsed"
  />;
}
```

## Common mistakes

- Passing `format`: it is ignored (type does not allow it). Use `date({ format })` for a custom layout.
- Comparing the ISO value with `new Date(...)` without a time zone: the value has none; it is the text the person typed.
