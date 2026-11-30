`postalCode()` is a mask for a postal or ZIP code, in the shape of the country you name. Postal codes differ a lot
between countries, from five digits to a mix of letters and digits with a space, and the mask writes each in its own form.

## When to use

- The postal code of an address form: **postalCode**, with the country the user chose.
- A country not in the list: it still works, with a loose pattern (see below), or write a `pattern()` of your own.

## How it works

`country` is an ISO code (default `"TR"`, upper-cased for you). The formats built in are: TR, DE, FR, IT, ES `99999`;
US `99999[-9999]` (the ZIP+4 part is optional); NL `9999 AA`; BE, AT, CH `9999`; PL `99-999`; PT `9999-999`; SE `999 99`;
JP `999-9999`; CA `A9A 9A9`; BR `99999-999`; IN `999999`; AZ `AZ 9999`, where `AZ` is a fixed prefix the mask writes for the user (not two letters to type).
`9` is a digit and `A` a capital letter.
Any other country gets `*{3,10}`: three to ten letters or digits. The autofill hint is `postal-code`, the hint text is
the pattern, and `state.name` is the country code.

Only the shape is enforced: there is no check against real codes, so a complete value is simply a filled one. The raw value
is the characters without the separators.

To change the mask when the user changes the country, pass a new `postalCode({ country })` to `mask`.

## Example

```tsx
import { TextInput, Select, Field } from "march/ui";
import { postalCode } from "march/mask/presets";

export function Address() {
  let $country = "US";
  let $zip = "";
  return (
    <>
      <Field label="Country">
        <Select bind:value={$country} options={["TR", "US", "NL", "CA"]} />
      </Field>
      <Field label="ZIP">
        <TextInput bind:value={$zip} mask={postalCode({ country: $country })} />
      </Field>
    </>
  );
}
```

## Common mistakes

- Expecting a six-digit code for the UK: it is not in the list, so it gets the loose `*{3,10}` pattern.
- Keeping the old value after the country changes; clear it or re-check it.
