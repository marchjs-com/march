`ipv6(value)` tells whether a text is a valid IPv6 address such as `2001:db8::1`, including the short `::` form and an
IPv4 tail like `::ffff:192.168.0.1`. It returns `true` or `false`.

## When to use

- Checking a v6 address in your own code: **ipv6**.
- A field that limits typing to the right characters: the `ipv6()` mask from `march/mask/presets`, which uses this function.
- A v4 address: **ipv4**.

## Parameters and returns

`value` is turned into text and trimmed. Only hexadecimal digits, colons and dots are allowed, and `::` may appear at most
once. The text is split into groups at the colons: each group has one to four hexadecimal digits (upper or lower case). A
final part with dots must be a valid v4 address and counts as two groups. Without `::` the address needs exactly eight
groups; with `::` it needs fewer than eight, because the double colon stands for the missing zeros (so `::` and `::1` are
valid).

The function does not check zones (`%eth0`) or prefix lengths (`/64`): both give `false`. It does not shorten or normalise
the address either; `2001:0db8::1` and `2001:db8::1` are both valid and different texts.

## Example

```ts
import { ipv6 } from "march/mask/validators";

ipv6("2001:db8::1");            // true
ipv6("::1");                    // true: the loopback address
ipv6("::ffff:192.168.0.1");     // true: v4 inside v6
ipv6("1::2::3");                // false: two "::"
ipv6("2001:db8:0:0:0:0:0:0:1"); // false: nine groups
```

## Common mistakes

- Passing a zone id or a prefix (`fe80::1%eth0`, `2001:db8::/32`); strip those first.
- Comparing addresses as text; two spellings can mean the same address.
