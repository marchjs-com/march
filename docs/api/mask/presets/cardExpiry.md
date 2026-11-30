`cardExpiry()` formats the expiry date of a payment card as `MM/YY` and rejects a card that has already expired. It
is built on the date mask, so it also corrects the month while you type. It only formats; no payment is made.

## When to use

- The "valid thru" field of a card form: **cardExpiry**.
- A full calendar date (`DD.MM.YYYY`): **dateField**. The card number is **cardNumber**.

## How it works

The raw value is four digits (`"0327"`). Typing is checked as it goes: a month of `00` or above `12` is refused, and a
single digit from 2 to 9 in the month is padded (`4` becomes `04`). Once all four digits are there, `check` compares
the card with the current month: a month before it gives "Card expired"; the current month is still valid. The hint
is `MM/YY` (translatable).

The parsed value (`maskValue="parsed"`) is the text `"03/27"`, or `null` while the field is incomplete. The two-digit
year is read as 20YY. The preset does not look at the card number: any combination of month and year of this month or
later passes.

For tests, pass `now: () => new Date(2027, 0, 1)` so the result does not depend on today's date.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { cardExpiry } from "march/mask/presets";

export function Expiry() {
  let $exp = ""; // "0327" raw
  return (
    <Field label="Expiry">
      <TextInput bind:value={$exp} mask={cardExpiry()} maskPlaceholder="ghost" />
    </Field>
  );
}
```

## Common mistakes

- Expecting a four-digit year: the second part is always two digits.
- Reading the raw value as "MM/YY"; the raw value has no slash. Use `maskValue="parsed"` for `"03/27"`.
