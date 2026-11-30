`date(options?)` builds a mask for dates and times that checks each field while the person types. A month of 13 is
refused, `31.02` is refused, a lone `4` in a day field becomes `04`, minutes stop at 59. The value you bind is an
ISO string (`"2026-03-14"`), so your data never depends on how the date is displayed. The default order follows the
locale: `DD.MM.YYYY` in Turkish, `MM/DD/YYYY` in US English, `YYYY/MM/DD` in Japanese.

## When to use

- A typed date or time in a form: **date** (with `time()` and `dateTime()` as shortcuts for the time-only and combined
  forms).
- Picking from a calendar: the date picker components; they and this mask share the same ISO values.
- Showing a stored date in a table: `formatMask(iso, date())` formats it (an ISO text is read in any order).

## Parameters

- `format` — field order and width using `D` day, `M` month, `Y` year, `H` hour (24 h), `m` minute, `s` second, with any
  separators: `"DD.MM.YYYY"`, `"YYYY-MM-DD"`, `"HH:mm"`, `"DD/MM/YYYY HH:mm"`. Default: the locale's order
  (`dateFormatOf`). Fields of two letters pad; `YYYY` takes four digits.
- `locale` — decides the default order and the hint letters (`"tr"` shows `GG.AA.YYYY`, `"de"` `TT.MM.JJJJ`). Default:
  the app locale.
- `min`, `max` — ISO limits (`"2026-01-01"`, `"08:00"`). Outside the range `check` returns "Too early" / "Too late"
  (translated through the March i18n `t`). They are compared as ISO text and are not enforced while typing.
- `template` — the hint and placeholder text, one character per position, if you do not want the locale's letters.
- `autocomplete` — `"bday"`, `"cc-exp"`…. `name` — the mask's name.

## How it works

The mask is a `pattern` whose `accept` function validates the digits so far. `check` runs for complete values and gives
"Enter a valid date" / "Enter a valid time" for impossible ones. `inputmode` is `"numeric"`, direction `"ltr"`.
The raw value is the digits of the fields; `toValue` gives the ISO text (`null` while incomplete): `"2026-03-14"`,
`"09:30"`, or `"2026-03-14T09:30"` with both parts. `fromValue` accepts those ISO texts to set the field.

## Example

```tsx
import { date, time } from "march/mask";
import { TextInput } from "march/ui";

function Booking() {
  let $day = "";      // "2026-03-14" once the field is complete
  let $at = "";
  return <form>
    {/* maskValue="parsed" binds the ISO value instead of the typed digits */}
    <TextInput aria-label="Date" bind:value={$day} mask={date({ min: "2026-01-01" })} maskValue="parsed" maskPlaceholder="eager" />
    <TextInput aria-label="Time" bind:value={$at} mask={time()} maskValue="parsed" />
  </form>;
}
```

## Common mistakes

- Using `mm` for months or `MM` for minutes: months are `M`, minutes are lower-case `m`.
- Expecting `min` / `max` to block typing: they only produce an error message for a finished value.
- Binding the raw value and treating it as a date: raw is the digits (`"14032026"` for `DD.MM.YYYY`); bind `parsed`.
