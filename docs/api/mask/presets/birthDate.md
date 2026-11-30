`birthDate()` is a date mask for a date-of-birth field. It is `date()` with two settings filled in for you: the browser
autofill hint `bday` (so a saved birthday can be offered) and a latest allowed value of today, so a date in the future
is reported as an error.

## When to use

- A date of birth or any date that cannot lie ahead: **birthDate**.
- A date in any range you choose (an appointment, a deadline): **dateField** or `date({ min, max })`.

## How it works

The field order follows the app locale (`GG.AA.YYYY` in Turkish, `MM/DD/YYYY` in English); pass `locale` or `format` to
change it. While typing, each field is checked: a month above 12 or a day the month does not have is refused, and a
single digit that cannot start a field is padded (`4` in the day becomes `04`). When all fields are filled the mask
checks the whole date against `max`; a later date gives the message "Too late". `min` is still available through the
options (everything of `DateMaskOptions` except `max`).

The parsed value (`maskValue="parsed"`) is the ISO text `"1990-04-23"`; the raw value is the digits `"23041990"`.
"Today" is taken once, when `birthDate()` is called, so create the mask when the form opens, not at module load of a
long-running page.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { birthDate } from "march/mask/presets";

export function Profile() {
  let $born = ""; // ISO date because of maskValue="parsed"
  return (
    <Field label="Date of birth">
      <TextInput bind:value={$born} mask={birthDate({ min: "1900-01-01" })} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Reading the raw value and sending it to a server: it is only digits in the locale's order. Use `maskValue="parsed"`
  for the ISO date.
- Passing `max` yourself: the option is not accepted (the type omits it); use `dateField({ max })` instead.
