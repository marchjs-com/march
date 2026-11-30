`number(options?)` builds a mask for numbers: thousands separators, decimals, a sign, a prefix or suffix (`₺`, `%`,
`kg`) and limits. The person types `1234,5` and sees `₺1.234,5` in Turkish or `$1,234.5` in English; the raw value
stays a plain number text with a dot (`"1234.5"`) and the bound value can be a real `Number`. The separators come
from the locale, so one mask serves every language.

## When to use

- Amounts, quantities, percentages, any numeric field: **number**.
- A fixed digit layout (a phone, an ID): `pattern`.
- Currency with ready-made options: `money()` in `march/mask/presets` builds on this.

## Parameters

- `decimals` — decimal places allowed. Default `0`; with 0 the decimal key is refused.
- `fixed` — pad decimals with zeros when the field is left (`12` → `12,00`). `minDecimals` — pad to at least that many.
- `thousands` — group digits. Default `true`.
- `negative` — allow a minus: typing `-` toggles the sign anywhere; `+` removes it. Default `false`.
- `prefix`, `suffix` — text around the number (`"₺"`, `" %"`). Shown once a digit is typed.
- `min`, `max` — limits. `max` is enforced while typing (a digit that would pass it is refused); `min` is applied when the
  field is left (the value is raised to it), and `check` reports `≥ min` / `≤ max`.
- `locale` — separators' language (default: the app locale). `decimal`, `group` — force a separator.
- `hint`, `autocomplete`, `name` — metadata. `inputmode` is `"decimal"` with decimals, otherwise `"numeric"`.

## How it works

Either `,` or `.` typed once becomes the decimal separator; a second press jumps behind it. Pasted text is read smartly:
when both `.` and `,` appear the last one is the decimal separator, so `1.234,50` and `1,234.50` both give `1234.5`;
a single kind counts as decimal when it is the locale's decimal separator or has other than three digits after it. Extra decimals in pasted or stored text are rounded, typed ones are refused. Parsed value: a `Number`, or
`null` when empty.

## Example

```tsx
import { number } from "march/mask";
import { TextInput } from "march/ui";

function PriceField() {
  let $price: number | null = null;
  return <TextInput
    aria-label="Price"
    bind:value={$price}
    mask={number({ decimals: 2, fixed: true, prefix: "₺", min: 0, max: 100000 })}
    maskValue="parsed"                 // $price is 1234.5, not "₺1.234,50"
  />;
}
```

## Common mistakes

- Forgetting `negative: true` and wondering why `-` does nothing.
- Binding the display text (`maskValue="masked"`) and doing math on it: bind `parsed`.
- Expecting `min` to stop typing `5` when `min` is 10: the value is corrected on blur.
