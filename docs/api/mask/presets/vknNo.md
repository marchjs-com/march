`vknNo()` is the mask for a Turkish tax number (VKN, vergi kimlik numarası): ten digits with the check digit verified. It
is what a company or a sole trader uses on invoices, so most forms for businesses ask for it.

## When to use

- An invoice, e-invoice or company form: **vknNo**.
- A person's identity number (eleven digits): **tcKimlikNo**.
- The check alone, on a server or in a pipe: `vkn` from `march/mask/validators`.

## How it works

The pattern is `9999999999`: ten digits, a numeric keyboard, autofill off. Nothing is refused except non-digits. When the ten
digits are in, `check` runs the VKN algorithm on them and a wrong last digit gives "Invalid tax number". The raw value is
the ten digits, and the hint is `10`.

Passing means the number is well formed, a typo is very likely to be caught, but it does not show that the company exists or
that the number belongs to the name next to it; ask the tax office's service for that. Individuals often invoice with their
`tcKimlikNo` instead, so a form for both should offer the two masks, chosen by a radio group, rather than guessing from the
length.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { vknNo } from "march/mask/presets";

export function Invoice() {
  let $vkn = ""; // e.g. 1000000018 is a well-formed number
  return (
    <Field label="Tax number (VKN)">
      <TextInput bind:value={$vkn} mask={vknNo()} />
    </Field>
  );
}
```

## Common mistakes

- Expecting an 11-digit identity number to pass; it is a different mask.
- Treating a passing check as proof that the company is registered.
