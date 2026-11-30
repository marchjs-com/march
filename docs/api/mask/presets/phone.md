`phone()` is the phone mask for any country. It writes the number in that country's grouping and returns a standard
international number (E.164, like `+447700900123`) as the value. Without a country it is an international field where the
calling code the user types decides the grouping.

## When to use

- A phone field for several countries, or a country chosen in another field: **phone**.
- Only Turkish numbers: **phoneTR**, which has no data to load.

## How it works

The formats of about 50 countries sit in a separate small chunk, loaded on demand by `loadPhoneFormats()`; `phone()`
starts the load itself. Until it arrives, digits are grouped as `999 999 999 999[999]`, and the field is formatted again
(`mask.ready`) when the table is there. A country that is not in the table keeps the generic groups.

With `country` (an ISO code `"GB"` or a calling code `"+44"`) the user types the national number: `07700 900123` shows
as `7700 900123`, because a leading trunk `0` is ignored, and a pasted `+44…` or `0044…` has the code removed. With
`maskValue="parsed"` the value is `"+447700900123"`. `state.name` is the country.

Without `country` the field starts with `+` and the calling code: the longest listed code that matches decides the
country (`+1` is read as US, `+7` as RU; Canada and Kazakhstan share them). The raw value includes the code and the
parsed value is `"+" + raw`. The hint is `+90 555 123 45 67`.

`check` reports "Enter a valid phone number" until the number is complete and has at least six digits. Complete only
means the grouping is filled; it does not know which numbers exist.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { phone } from "march/mask/presets";

export function Contact() {
  let $mobile = ""; // "+447700900123" because of maskValue="parsed"
  return (
    <Field label="Mobile">
      <TextInput bind:value={$mobile} mask={phone({ country: "GB" })} maskValue="parsed" />
    </Field>
  );
}
```

## Common mistakes

- Giving a country in lower case with spaces; use `"GB"` or `"+44"`.
- Storing the raw value (national digits): store the parsed E.164 text so the country is not lost.
