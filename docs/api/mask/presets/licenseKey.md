`licenseKey()` is a mask for a product or licence key: groups of capital letters and digits joined by dashes, like
`ABCDE-12345-FGHIJ-67890`. The user types only the characters; the dashes appear by themselves.

## When to use

- A software licence, voucher or activation key of fixed shape: **licenseKey**.
- A key with other symbols or lengths per group: write a pattern, `pattern("XXXX-XXXX", { tokens: { X } })`.
- A short numeric code: **otp**.

## How it works

`groups` (default 4) and `size` (default 5) give the shape: `licenseKey()` is `XXXXX-XXXXX-XXXXX-XXXXX`, 20
characters. `licenseKey({ groups: 3, size: 4 })` is `XXXX-XXXX-XXXX`. Every slot takes a letter `a-z` or a digit; a
typed letter becomes a capital (`a` → `A`), and anything else is refused. The dashes are literals: pasted text with or
without dashes is read the same way. The hint is the shape itself. The field is complete when every slot is filled.

The raw value is the characters without dashes (`"ABCDE12345…"`); there is no check beyond the shape, because only your
server knows which keys are real.

Capitalising uses English rules (`locale: "en"`), so a Turkish `i` does not become `İ`.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { licenseKey } from "march/mask/presets";

export function Activate() {
  let $key = "";
  return (
    <Field label="Licence key">
      <TextInput bind:value={$key} mask={licenseKey({ groups: 4, size: 5 })} maskPlaceholder="eager" />
    </Field>
  );
}
```

## Common mistakes

- Sending the dashed text to a server that stores the key without dashes (or the reverse); decide once and use the raw
  value or the masked value consistently.
- Expecting letters such as `ç` or `ş` to be accepted: only `a-z` and digits are.
