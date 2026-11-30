`percent()` is a mask for a percentage. The sign is written on the side the language uses (`%12,5` in Turkish, `12.5%` in
English), and the number you read back is the one typed.

## When to use

- A rate, a discount, a tax: **percent**.
- An amount of money: **money**. A quantity with a unit: **unit**. Any other number: `number()` from `march/mask`.

## How it works

It is `number()` with the percent sign as prefix or suffix, taken from `Intl.NumberFormat` for the locale, and `decimals: 2`
by default. All `NumberMaskOptions` pass through except the prefix and suffix: `decimals`, `min`, `max`, `negative`,
`locale`… Both `,` and `.` start the decimals; thousands are separated by the locale's separator. The sign is shown as
soon as a digit is typed. `max` refuses a digit that would exceed it; `min` is applied on blur. Without `fixed` the
decimals are not padded: `12` stays `12%`.

The value is the number as typed, not a fraction: `12,5` gives `12.5` (not `0.125`) with `maskValue="parsed"`; the raw
value is the text `"12.5"`. Divide by 100 yourself when you need a ratio. The locale is read when the mask is created,
and `state.name` is `"percent"`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { percent } from "march/mask/presets";

export function Discount() {
  let $rate: number | null = 12.5;
  return (
    <Field label="Discount">
      <TextInput bind:value={$rate} mask={percent({ decimals: 1, min: 0, max: 100 })} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Multiplying the parsed value as if it were 0.125; it is 12.5.
- Setting `prefix` or `suffix` in the options: the type does not take them; they come from the locale.
