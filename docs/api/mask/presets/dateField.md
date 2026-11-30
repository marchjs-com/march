`dateField()` is the general date mask: the day, month and year in the order of the app's language, checked while you
type. It is the same mask as `date()` from `march/mask`, exported next to the presets so a form file can import all its
masks from one place.

## When to use

- A date input of any kind (an appointment, a start date): **dateField**.
- A date of birth (not in the future, `bday` autofill): **birthDate**.
- Card expiry `MM/YY`: **cardExpiry**. A time of day or a date with time: `time()` / `dateTime()` from `march/mask`.

## How it works

Options are those of `DateMaskOptions`: `format` (letters D M Y, for example `"DD.MM.YYYY"`; default the locale's
order), `locale`, `min` and `max` (ISO text), `template` (the hint letters), `autocomplete` and `name`. The Turkish
hint is `GG.AA.YYYY`. Typing is corrected as it goes: month 13 and 31 February are refused, a digit that cannot start
a day or month is padded with a zero (`4` becomes `04`), and 29 February needs a leap year. A pasted ISO text
(`2026-03-14`) is read in any order.

The raw value is the digits (`"14032026"`); with `maskValue="parsed"` the value is the ISO text `"2026-03-14"`, or
`null` until the field is complete. `check` reports "Too early" / "Too late" against `min` / `max`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { dateField } from "march/mask/presets";

export function Booking() {
  let $start = "";
  return (
    <Field label="Start date">
      <TextInput
        bind:value={$start}
        mask={dateField({ min: "2026-01-01", max: "2026-12-31" })}
        maskValue="parsed"
      />
    </Field>
  );
}
```

## Common mistakes

- Giving `min` / `max` in the display order; they are ISO (`"2026-01-01"`).
- Calling it once at module level and expecting it to follow a later language change: the order is read when the
  mask is created.
