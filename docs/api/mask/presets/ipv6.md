`ipv6()` is a mask for an IPv6 address such as `2001:db8::1`. Addresses are long groups of hexadecimal digits separated
by colons, and the mask keeps everything else out and writes the letters in lower case.

## When to use

- A field for a v6 address: **ipv6**. For a dotted v4 address: **ipv4**.
- The check alone: `ipv6` from `march/mask/validators`.

## How it works

It is a text mask: digits, the letters `a-f` (typed capitals become lower case), colons and a dot, up to 45
characters. No dots are inserted and the colons are typed by the user; the mask does not shape groups. When the text is
finished it is checked: `::` may appear at most once, every group has one to four hexadecimal digits, and without `::`
there must be exactly eight groups; with it, fewer. An address that ends in a v4 part (`::ffff:192.168.0.1`) is valid
and counts as two groups. Failing text gives "Enter a valid IP address".

The raw value is the text as typed. The mask does not shorten or expand the address, so `2001:0db8::1` and `2001:db8::1`
stay different strings although they are the same address.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { ipv6 } from "march/mask/presets";

export function Host() {
  let $ip = "";
  return (
    <Field label="IPv6 address" hint="2001:db8::1">
      <TextInput bind:value={$ip} mask={ipv6()} />
    </Field>
  );
}
```

## Common mistakes

- Comparing two addresses as text; normalise them first.
- Expecting a zone (`%eth0`) or a prefix length (`/64`) to be allowed; those characters are refused.
