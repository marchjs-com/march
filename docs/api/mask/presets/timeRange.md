`timeRange()` is a mask for two times of day in one field, a start and an end, written `09:00 – 17:30` in 24-hour time.
It makes sure the end comes after the start.

## When to use

- Opening hours, a shift, a booking slot in one field: **timeRange**.
- A single time: `time()` from `march/mask`. A length rather than clock times: **duration**.

## How it works

It is a date mask with the format `HH:mm – HH:mm`. Digits are typed and the colons and the dash with its spaces appear by
themselves; hours are limited to 23 and minutes to 59 while typing, and a single digit that cannot start a field is padded
(`9` as the first hour digit becomes `09`). The raw value is eight digits (`"09001730"`).

When all eight digits are in, `check` compares the two times: the end must be strictly later than the start, otherwise the
message is "The end must be after the start". So `09:00 – 09:00` and ranges across midnight (`22:00 – 02:00`) are errors.

With `maskValue="parsed"` the value is the array `["09:00", "17:30"]`, or `null` until the field is complete. Setting a
value works with such an array too. The hint is `HH:MM – HH:MM`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { timeRange } from "march/mask/presets";

export function Hours() {
  let $hours: string[] | null = ["09:00", "17:30"];
  return (
    <Field label="Opening hours">
      <TextInput bind:value={$hours} mask={timeRange()} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Using it for a night shift that ends after midnight; the end must be later on the same day.
- Reading the raw value; the parsed pair is what you want to store.
