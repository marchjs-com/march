`unit()` is a mask for a quantity with a unit of measure: `12 kg`, `5 km/h`, `20 °C`. You name the unit, and the mask writes
it in the app language after the number (or before it, where the language puts it).

## When to use

- A weight, a length, a speed, a temperature, a data size: **unit**.
- Money: **money**. A percentage: **percent**. A bare number or your own affix: `number({ suffix })`.

## How it works

`unit("kilogram")` takes the first argument as an ECMAScript `Intl` unit identifier (`kilogram`, `kilometer-per-hour`,
`celsius`, `megabyte`, `liter`…). The text of the unit comes from `Intl.NumberFormat` in the locale: `kg` in English and
Turkish, and in other languages the local form. The option `display` is `"short"` (default), `"long"` (`12 kilograms`) or
`"narrow"`. It is `number()` underneath, so `decimals` (default 0), `min`, `max`, `negative`, `thousands` and `locale`
pass through; the unit text appears as soon as a digit is typed.

The raw value is the number text and, with `maskValue="parsed"`, the value is the number (`12`), or `null` when empty. The
unit is not part of the value, so store the unit with the number if it can change. `state.name` is the unit name.

If the unit name is not valid for `Intl`, the mask quietly falls back to a bare number without a unit and does not throw.
The language is read when the mask is created.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { unit } from "march/mask/presets";

export function Parcel() {
  let $weight: number | null = 12;
  return (
    <Field label="Weight">
      <TextInput
        bind:value={$weight}
        mask={unit("kilogram", { decimals: 1, min: 0 })}
        maskValue="parsed"
      />
    </Field>
  );
}
```

## Common mistakes

- Writing the symbol (`"kg"`) as the name: it must be the long identifier, `"kilogram"`.
- A misspelled unit shows no unit at all; check the text when you add a new one.
