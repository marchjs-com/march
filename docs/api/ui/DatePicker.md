`DatePicker` is a form field for one date. The person can type it in their own country's order (`14.03.2026` in
German, `3/14/2026` in American English) or click the calendar button and pick a day from a month grid. The value is an
ISO date string (`"2026-03-14"`) or `null`, so it goes straight into JSON and sorts correctly as text. Impossible dates
(31 February) cannot be typed, and dates outside `min` / `max` are marked instead of being stored.

## When to use

- A date in a form (birthday, due date, delivery day): **DatePicker**.
- A date that should always be visible as a month grid: **Calendar**.
- A start and end date, or presets like "Last 30 days": **DateRangePicker**.
- A date and a time of day stored as one timestamp: **DateTimeInput**. Only a time: **TimeInput**.

## How it works

The component runs once and returns a `<span class="m-affix m-date">` with the text input, the calendar IconButton and
a Popover that holds a `Calendar`.

- **Typing.** The input runs March's date mask (`march/mask`, date kind) in the locale's order. Separators appear by
  themselves, a single `4` in the day becomes `04`, a month 13 or a day the month does not have (`31.02`, `29.02.2023`)
  is refused with a short shake, and a full ISO text (`2026-03-14`) is also read. The value is written only when the
  date is complete and valid; while it is half-typed the value does not change.
- **Out of range.** A complete date outside `min` / `max` sets `aria-invalid` and is not written.
- **Leaving the field.** A half-typed or out-of-range date is put back to the current value. An emptied field writes
  `null`.
- **The calendar.** The button (or Alt+ArrowDown, or ArrowDown in an empty field) opens a Popover anchored to the whole
  control; the Calendar inside focuses the current day. A pick writes the value, closes the popover and returns focus
  to the input; Escape closes it the same way. `min`, `max`, `firstDay` and `locale` are passed on, and `calendar`
  adds any other Calendar prop.
- The placeholder is built from the locale (`DD.MM.YYYY`, `MM/DD/YYYY`), and changes with it.

## Props

- `value` / `bind:value` — `IsoDate` (`"YYYY-MM-DD"`) or `null`. Default `null`.
- `min`, `max` — earliest / latest allowed ISO dates, for typing and the calendar.
- `firstDay` — first day of the calendar week, `0` Sunday … `6` Saturday. Default: from the locale.
- `locale` — order of day, month and year, the placeholder and the calendar names. Default: the app locale.
- `placeholder` — your own placeholder text.
- `maskPlaceholder` — `"lazy"` (default: separators appear as you type) or `"eager"` (the whole template `__.__.____`).
- `motion` — the refusal shake: `false` turns it off, `(el) => …` plays your own.
- `icon` — the calendar button: `false` removes it (the keyboard still opens the calendar); a node, text or
  `() => node` replaces the icon.
- `labels` — `{ choose, prevMonth, nextMonth }`: name of the button and popover (default "Choose date") and of the
  calendar's month buttons.
- `calendar` — extra props for the Calendar in the popover: `isDisabled`, `renderDay`, `weekdays`, `prevIcon`, …
- `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `describedby`, `onFocus`, `onBlur`,
  `class` — the common control props, on the input (`class` on the wrapper).

## Events

`onChange(iso | null)` when a complete valid date is typed or picked, or the field is emptied; `onBlur` / `onFocus`
from the input.

## Example

```tsx
import { DatePicker } from "march/ui";
import { Field, todayIso, addDays } from "march/forms";

function ReturnForm(props: { holidays: Set<string> }) {
  let $pickup: string | null = null;
  const today = todayIso();
  return <Field label="Pick-up date" help="Within the next 30 days">
    <DatePicker
      bind:value={$pickup}
      min={today}
      max={addDays(today, 30)}
      // the calendar greys out holidays (typing still accepts them, see below)
      calendar={{ isDisabled: (iso) => props.holidays.has(iso) }}
    />
  </Field>;
}
```

## Accessibility and keyboard

The input is a normal text field (`inputmode="numeric"` for a digit keypad) named by its Field; `aria-invalid` is set
while the typed date is impossible or out of range. The calendar button says "Choose date" and has
`aria-haspopup="dialog"` and `aria-expanded`. Alt+ArrowDown (or ArrowDown in an empty field) opens the calendar; inside,
the Calendar keys apply (arrows, PageUp / PageDown, Home / End, Enter to pick), and Escape or a pick returns focus to
the input.

## Common mistakes

- Expecting `calendar.isDisabled` to block typed dates: it only greys out days in the calendar. Validate the value too
  (for example in the form's schema).
- Comparing with `Date` objects: the value is a string; compare ISO strings directly (`$a < $b`) or convert with
  care for time zones.
- Expecting `readonly` to leave the calendar usable: `readonly` blocks typing and the calendar button alike.
- Saving on every keystroke and wondering why a half-typed date is missing: `onChange` fires only for complete, valid
  dates; until then the old value stays.
