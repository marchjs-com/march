`time(options?)` is a `date()` mask for a clock time: `HH:mm` (24 hours), or `HH:mm:ss` with `seconds: true`. Hours stop
at 23 and minutes at 59 while the person types, a lone `3` in the hour field becomes `03`, and the bound value is the
ISO time text `"09:30"`.

## When to use

- Opening hours, alarms, durations of a day: **time**.
- A date too: `dateTime()`. A date alone: `date()`.
- The 12-hour clock with AM/PM is not provided: this mask is 24 hours.

## Parameters

- `seconds` — add seconds. Default `false`.
- `min`, `max` — limits as `"HH:mm"` text (`"08:00"`, `"18:30"`); compared as text.
- `locale`, `template`, `autocomplete`, `name` — as in `date()` (the hint letters follow the locale: `SS:DD` in Turkish).

## Returns

A `Mask` of kind `"date"` whose `toValue` gives `"HH:mm"` (`"HH:mm:ss"` with seconds) or `null` until complete.

## Example

```tsx
import { time } from "march/mask";
import { TextInput } from "march/ui";

function OpeningHours() {
  let $from = "";   // "09:00"
  let $to = "";
  return <div class="row">
    <TextInput aria-label="Opens" bind:value={$from} mask={time({ max: "12:00" })} maskValue="parsed" />
    <TextInput aria-label="Closes" bind:value={$to} mask={time({ min: "12:00" })} maskValue="parsed" />
  </div>;
}
```

## Common mistakes

- Expecting `"9:5"` to be accepted: minutes need two digits; the hour's lone digit is padded.
- Passing `format`: it is set by the function.
