`tcKimlikNo()` is the mask for a Turkish identity number (TC kimlik no): eleven digits, the first one not zero, with the
two check digits verified. The number has a built-in checksum, so most typing mistakes are caught on the spot.

## When to use

- A form that asks for a Turkish citizen's ID (a bank, an e-government or HR system): **tcKimlikNo**.
- A company's tax number: **vknNo**. Other national ids: write a `pattern()` and the validator you need.

## How it works

The pattern is `99999999999`: eleven digits, a numeric keyboard, autofill off (the browser should not suggest an id). A first
`0` is refused while typing. When all eleven digits are in, the check computes the two check digits (the 10th from the sum of the
odd positions times seven minus the even ones, the 11th from the sum of the first ten, both modulo ten); a wrong number gives
"Invalid identity number". Text pasted with spaces or dots is cleaned by the digits-only slots.

The raw value is the eleven digits; the hint is `11`. A passing check means the number is well formed. It does not tell you
that the person exists or that the number is theirs; that needs an official service (KPS).

Do not log or store the number casually: it is personal data.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { tcKimlikNo } from "march/mask/presets";

export function Applicant() {
  let $tc = ""; // e.g. 10000000146 is a well-formed number
  return (
    <Field label="T.C. Kimlik No">
      <TextInput bind:value={$tc} mask={tcKimlikNo()} />
    </Field>
  );
}
```

## Common mistakes

- Treating a number that passes as verified identity.
- Using the number as an id in URLs or logs.
