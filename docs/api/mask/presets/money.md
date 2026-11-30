`money()` is a mask for an amount of money in a currency. It writes the currency symbol on the side the language puts
it, separates thousands, and limits the decimals to what the currency uses, so `1234,5` becomes `₺1.234,50`.

## When to use

- A price, a balance or any amount in one currency: **money**.
- A plain number with your own prefix or suffix: `number({ prefix, suffix })` from `march/mask`.
- A percentage: **percent**. A quantity with a unit (kg, km/h): **unit**.

## How it works

`money` is `number()` with the affixes taken from `Intl.NumberFormat` for the locale and the currency. The options of
`NumberMaskOptions` pass through (`min`, `max`, `negative`, `thousands`, `locale`…), plus `currency` (an ISO code,
default `"TRY"`) and `decimals` (default: the currency's own: 2 for TRY and USD, 0 for JPY). The symbol is the narrow
one (`₺`, `$`, `€`). It comes before the digits in Turkish and English (`₺1.234,50`, `$1,234.50`) and after them in
German (`1.234,50 €`). The decimal and thousands separators follow the locale, and either `,` or `.` typed starts the
decimals.

With `fixed: true` (set by default) the decimals are padded with zeros when the field is left, so `12,5` becomes
`₺12,50`. `max` refuses a digit that would pass it, `min` is applied on blur. `state.name` is the currency code.

The raw value is a plain number text (`"1234.5"`). With `maskValue="parsed"` the value is the number `1234.5`, or `null`
when empty. The locale is read once when the mask is created.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { money } from "march/mask/presets";

export function Price() {
  let $price: number | null = 1234.5;
  return (
    <Field label="Price">
      <TextInput bind:value={$price} mask={money({ currency: "TRY", min: 0 })} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Binding the raw value and doing arithmetic on a string; use `maskValue="parsed"`.
- Changing the app language after creating the mask and expecting the format to follow; create a new mask.
- Storing money as a floating point number for calculations; keep minor units (cents) in your data.
