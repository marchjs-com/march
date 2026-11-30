`formatMask(value, spec)` formats a value with a mask and returns the display text, without any input element. Use it to
show stored data the way the person typed it: a phone number in a table cell, a card number in a receipt, an IBAN on
a server-rendered page. The stored value is typically the raw `"5551234567"`; the output is `"(555) 123 45 67"`.

## When to use

- Displaying values in tables, pipes, labels, e-mails, on the server: **formatMask**.
- Getting the raw value back from a display text: `unmask`.
- Text, raw value, completeness and error in one call: `maskInfo`.
- Live editing in an input: `TextInput mask` or `maskInput`.

## Parameters

- `value` — raw characters or already formatted text; both work (the mask parses it first). `null` / `undefined` give `""`.
- `spec` — any `MaskSpec`: a pattern string, array, preset, `date()`, `number()`…

## Returns

A string: the display text. An incomplete value gives the part that is filled (`"(555) 12"`), not a padded template.
Characters the mask refuses are dropped.

## Example

```tsx
import { formatMask } from "march/mask";
import { number } from "march/mask";

const PHONE = "(999) 999 99 99";

function Row(props: { user: { name: string; phone: string; balance: number } }) {
  return <tr>
    <td>{props.user.name}</td>
    <td>{formatMask(props.user.phone, PHONE)}</td>
    <td>{formatMask(props.user.balance, number({ decimals: 2, prefix: "₺", locale: "tr" }))}</td>
  </tr>;
}

formatMask("5551234567", PHONE);      // "(555) 123 45 67"
formatMask("(555) 123", PHONE);       // "(555) 123"
```

## Common mistakes

- Passing a spec object literal in a render function: it is compiled every time (see `compile`). Use a constant.
- Using it for validation: it never reports errors. Use `maskInfo(value, spec).error`.
