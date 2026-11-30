`ipv4(value)` tells whether a text is a valid IPv4 address such as `192.168.1.10`: four numbers from 0 to 255 separated by
dots. It returns `true` or `false`.

## When to use

- Checking an address in your own code (a settings form, an allow-list import, a server route): **ipv4**.
- A field that corrects typing as it goes: the `ipv4()` mask from `march/mask/presets`, which uses this function.
- A v6 address: **ipv6**.

## Parameters and returns

`value` is turned into text and trimmed. It returns `true` only when there are exactly four parts, each of one to three digits,
no larger than 255. A part with a leading zero is refused (`"192.168.01.1"`) because some software reads such numbers as octal
and would mean a different address; a lone `"0"` is fine. Spaces inside, a port (`:80`), a prefix length (`/24`), fewer or more
than four parts, letters and negative numbers all give `false`.

The function says nothing about whether the address is private, reserved, or reachable: `0.0.0.0` and `255.255.255.255` are
valid here.

## Example

```ts
import { ipv4 } from "march/mask/validators";

ipv4("192.168.1.10");  // true
ipv4("0.0.0.0");       // true
ipv4("256.1.1.1");     // false: above 255
ipv4("192.168.01.1");  // false: leading zero
ipv4("10.0.0.1:8080"); // false: a port is not part of an address
```

## Common mistakes

- Passing a CIDR block (`10.0.0.0/24`): cut the `/24` off and check the two parts separately.
- Expecting `"127.1"` style short forms to pass; they are refused.
