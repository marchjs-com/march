`duration()` is a mask for lengths of time that you type like a kitchen timer: digits enter from the right, and the
mask draws the unit labels around them. Typing `1`, `3`, `0` shows `1 h 30 m`. The value you store is a plain number.

## When to use

- A length of time: a meeting, a video, a workout: **duration**.
- A time of day (`09:30`) or a start and an end: `time()` or **timeRange**.

## How it works

The raw value is the digits typed. The last two digits are the minutes, everything before them the hours; with
`seconds: true` the last two are seconds, the two before them minutes and the rest hours. One group alone takes the
lowest unit, so `45` shows `45 m` (or `45 s` with seconds). Leading zeros are dropped. Minutes and seconds above 59
give the message "Minutes and seconds go up to 59". `maxHours` (default 999) limits the length of the hours part.

Labels come from the locale when the mask is created: Turkish `sa dk sn`, German `Std Min s`, French `h min s`,
English and every other language `h m s`. Pass `labels: ["h", "min", "sec"]` for your own. The keyboard is numeric.

With `maskValue="parsed"` the value is the number of minutes (`"130"` gives `90`), or seconds with `seconds: true`.
An empty field gives `null`. Setting a value works the other way: `90` shows `1 h 30 m`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { duration } from "march/mask/presets";

export function Meeting() {
  let $minutes: number | null = 90; // shows "1 h 30 m"
  return (
    <Field label="Length">
      <TextInput bind:value={$minutes} mask={duration({ maxHours: 24 })} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Typing "1:30" and expecting hours and minutes: the colon is ignored; type `130`.
- Forgetting that the value is minutes, not milliseconds or seconds, unless `seconds: true`.
