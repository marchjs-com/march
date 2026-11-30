`macAddress()` is a mask for the hardware address of a network card: six pairs of hexadecimal digits separated by
colons, like `00:1A:2B:3C:4D:5E`. The colons appear while typing and the letters are capitalised.

## When to use

- An inventory, router or device-management form that asks for a MAC address: **macAddress**.
- A network address (IP): **ipv4** / **ipv6**. A random identifier: **uuid**.

## How it works

The pattern is `HH:HH:HH:HH:HH:HH` where `H` is a hexadecimal digit (`0-9`, `a-f`) and the typed letters become
capitals. Any other character is refused. Pasted text in any common notation is cleaned before it is read: everything that
is not a hexadecimal digit is dropped, so `00-1a-2b-3c-4d-5e`, `001a.2b3c.4d5e` and `001a2b3c4d5e` all give
`00:1A:2B:3C:4D:5E`. The field is complete with twelve digits.

The raw value is the twelve digits without colons (`"001A2B3C4D5E"`). The mask does no further check and does not tell
a broadcast or multicast address from a normal one.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { macAddress } from "march/mask/presets";

export function Nic() {
  let $mac = "";
  return (
    <Field label="MAC address" hint="00:1A:2B:3C:4D:5E">
      <TextInput bind:value={$mac} mask={macAddress()} />
    </Field>
  );
}
```

## Common mistakes

- Comparing the stored raw value with a colon-separated string; compare the same form on both sides.
- Using it for an IPv6 or a Bluetooth short address: only six bytes are accepted.
