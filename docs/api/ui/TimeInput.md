`TimeInput` is the field for a time of day: an opening hour, a meeting start, an alarm, a delivery slot. The person
types the digits and the field does the rest: the colon appears by itself, a single `7` becomes `07`, impossible times
such as hour 25 or minute 75 cannot be typed, and the value you receive is always `"HH:MM"` in 24-hour form (or
`"HH:MM:SS"` with seconds). With `picker="clock"` a clock button beside the field opens a clock dial, as on Android:
pick the hour on the face, then the minutes.

## When to use

- A time of day on its own: **TimeInput**.
- A date and a time together (an appointment): **DateTimeInput**; a date only: **DatePicker**.
- A duration (2 h 30 min), not a time of day: a TextInput with the `duration()` mask from `march/mask/presets`, or a
  NumberInput in minutes.
- A choice among a few fixed slots (09:00, 12:00, 15:00): **Segmented** or **Select**.

## How it works

The field is a real text `<input>` with the numeric keypad (`inputmode="numeric"`), driven by the time kind of
`march/mask`, so typing works the same in every browser and language.

- **Typing.** The mask accepts only valid digits for each position; a refused key gives a short shake (`motion`). The
  placeholder is `--:--` (`--:--:--` with seconds); `maskPlaceholder="eager"` shows the whole `__:__` template while
  typing.
- **Value.** `bind:value`, a signal, `value` + `onChange`, or an uncontrolled start; default `""`. The value is written
  only when the time is complete, and set to `""` when the field is emptied; a half-typed time is put back to the last
  value when the field is left. Outside changes are shown in the field.
- **Range.** `min` and `max` (`"HH:MM"`) stay on the element as attributes. A complete time outside them is still
  written but the field is marked invalid (`aria-invalid`), as a native time field does; check it before saving.
- **Seconds.** `step` is in seconds, as on a native time input: a step under 60 (`1`) adds seconds to the format; a
  step of whole minutes (`900` = 15 minutes) makes the clock dial snap its minutes.
- **Clock picker.** `picker="clock"` wraps the field in `span.m-time-pick` with an IconButton and a Popover. The dial
  shows 1–12 on the outside and 13–00 on the inside on 24-hour clocks, or 1–12 with an AM / PM switch on 12-hour clocks
  (`hour12`, default from the locale). Picking the hour turns the face to the minutes; picking a minute closes the
  dial and returns focus to the field. Times outside `min` / `max` are dimmed and cannot be picked.

## Props

- `value` / `bind:value` — `"HH:MM"` or `"HH:MM:SS"`, default `""`; `onChange(value)` when a complete time is typed
  or picked, or the field is emptied.
- `min`, `max` — `"HH:MM"` bounds.
- `step` — seconds; under 60 shows seconds, whole minutes snap the dial.
- `picker` — `"native"` (default: the typed field alone) or `"clock"` (the field plus the clock dial).
- `hour12` — the dial as a 12-hour clock with AM / PM (default from `locale`).
- `locale` — locale of the dial's 12 / 24-hour choice and AM / PM texts (default the app locale).
- `icon` — content of the clock button instead of the clock icon.
- `labels` — `{ choose, hours, minutes }`: names of the button and dial ("Choose time"), and of the face's two modes.
- `maskPlaceholder` — `"lazy"` (default) or `"eager"`.
- `motion` — `false` turns off the shake on a refused key; a function `(el) => …` plays your own.
- Common control props: `id`, `name`, `disabled`, `readonly`, `required`, `invalid`, `describedby`, `aria-label`,
  `onFocus`, `onBlur`, `class`.

## Events

`onChange(value)` as described above; `onFocus` / `onBlur` from the input.

## Example

```tsx
import { TimeInput, Field } from "march/ui";

function OpeningHours(props: { save: (h: { open: string; close: string }) => void }) {
  let $open = "09:00";
  let $close = "18:00";
  // a time outside min / max is written but marked invalid: check before saving
  const $ok = $open !== "" && $close !== "" && $open < $close;
  return <div>
    <Field label="Opens at"><TimeInput bind:value={$open} min="06:00" max="12:00" /></Field>
    {/* the clock dial, snapping to quarter hours */}
    <Field label="Closes at" error={$ok ? null : "Closing time must be after opening time"}>
      <TimeInput bind:value={$close} picker="clock" step={900} min="12:00" max="23:45"
        labels={{ choose: "Choose closing time" }} onBlur={() => { if ($ok) props.save({ open: $open, close: $close }); }} />
    </Field>
  </div>;
}
```

## Accessibility and keyboard

The input is named by its Field or `aria-label`; screen readers hear errors, not each digit. Alt+↓ in the field opens
the clock dial, a dialog named by `labels.choose`. The face is a slider ("Hours", then "Minutes") whose value text is
the time; ← → ↑ ↓ step, Page Up / Down jump (3 hours, 5 minutes), Home / End go to the ends, Enter moves on to the
minutes and then closes, Escape closes and returns to the field. The hour and minute parts above the face are toggle
buttons that switch it.

## Common mistakes

- Expecting the browser's native time widget: the field is always the typed mask; use `picker="clock"` for a picker.
- Reading the value while the person is still typing: it changes only when the time is complete.
- Trusting `min` / `max` to block saving: an out-of-range time is written and only marked invalid.
- Passing minutes to `step`: it is in seconds (`900` for 15 minutes).
