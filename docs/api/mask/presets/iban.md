`iban()` formats an International Bank Account Number in groups of four and checks it with the standard mod-97
algorithm and the country's length. It formats and checks only; it does not contact a bank.

## When to use

- A bank account field: **iban**. For a Turkish-only form pass `country: "TR"`.
- A Turkish identity or tax number: **tcKimlikNo** / **vknNo**. The check alone: `iban` from `march/mask/validators`.

## How it works

Without options the mask is dynamic: the first two letters name the country and the length comes from the registry
(about 80 countries, `TR` = 26 characters); an unknown country gets up to 34. The first two characters must be
letters (capitalised), the next two digits, the rest letters or digits, all in capitals, with a space every four
characters. The raw value is the text without spaces, `"TR330006100519786457841326"`, and `state.name` is the country
code.

With `country: "TR"` the `TR` is already in the field and the user types the 24 digits; a pasted `TR33 …` is read, and
the raw value is the 24 digits. Then `maskValue="parsed"` gives the full `"TR33…"`. The country can be any code of the
registry; others fall back to 34 characters.

`check` gives "Invalid IBAN" for a complete value whose length or check digits are wrong. That catches typos, not a
closed account.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { iban } from "march/mask/presets";

export function Payout() {
  let $iban = "";
  return (
    <Field label="IBAN" hint="TR33 0006 1005 1978 6457 8413 26">
      <TextInput bind:value={$iban} mask={iban()} />
    </Field>
  );
}
```

## Common mistakes

- With `country: "TR"` binding the raw value and expecting the `TR` prefix: use `maskValue="parsed"`.
- Assuming completeness means a valid IBAN; read `state.error` or `onMaskState`.
