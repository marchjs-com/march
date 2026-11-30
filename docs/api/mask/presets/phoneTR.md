`phoneTR()` is the mask for a Turkish phone number: ten digits written as `(555) 123 45 67`. It is made for people who
type `0555…`, paste `+90 555…` or have the number saved in another form, and it gives you one clean international value.

## When to use

- A Turkish-only form (a shop, a government service): **phoneTR**.
- Several countries or a country picker: **phone**.

## How it works

The pattern is `(999) 999 99 99`: ten digits, with the brackets, the space and the groups added while typing. A first
`0` (the trunk prefix typed out of habit) is ignored. Pasted or stored text is cleaned first: `0090…`, `+90…` and `90…`
(12 digits) lose the country code and `0…` (11 digits) loses the 0, so `+90 555 123 45 67` and `05551234567` both read as
`5551234567`. The mask does not require the first digit to be 5; landline numbers fit too. The keyboard is the phone
keypad, the autofill hint is `tel-national`, and the hint text is `(5XX) XXX XX XX`.

With `maskValue="parsed"` the value is `"+905551234567"`, or an empty string when the field is empty; setting such a value
shows the national form again. The raw value is the ten digits. `check` gives "Enter a valid phone number" until ten
digits are in. `state.name` is `"TR"`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { phoneTR } from "march/mask/presets";

export function Customer() {
  let $tel = ""; // "+905551234567"
  return (
    <Field label="Telephone">
      <TextInput bind:value={$tel} mask={phoneTR()} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Typing `+90` into the field by hand: type the digits; pasting works, typing the plus does not.
- Storing the masked text; keep the `+90` value.
