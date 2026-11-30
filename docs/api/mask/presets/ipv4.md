`ipv4()` is a mask for an IPv4 address such as `192.168.0.1`: four numbers from 0 to 255 joined by dots. It keeps the
user from typing impossible parts and puts the dots in for them.

## When to use

- A field for an address of a device, a server or an allow-list entry: **ipv4**.
- Either version, or a v6 address: **ipv6**. A port or a host name: use `webUrl` or a plain `TextInput`.

## How it works

It is a text mask with the characters `0-9` and `.`, up to 15 characters, and the numeric keyboard with a decimal key
(`inputmode="decimal"`). While typing, a part longer than three digits or above 255 is refused, as are a leading dot
and `..`. After the third digit of a part a dot is added by itself while fewer than four parts exist, so `192168001001`
becomes `192.168.001.001`. The field is complete when the finished text passes the format check, otherwise the message
is "Enter a valid IP address".

The raw value and the text are the same string. The check rejects parts with a leading zero (`192.168.01.1`), because
such parts are read as octal by some software.

## Example

```tsx
import { TextInput, Field } from "march/ui";
import { ipv4 } from "march/mask/presets";

export function Device() {
  let $ip = "";
  return (
    <Field label="Device address" hint="192.168.0.1">
      <TextInput bind:value={$ip} mask={ipv4()} />
    </Field>
  );
}
```

## Common mistakes

- Typing digits only and getting `001` parts: the auto-dot cuts at three digits, so type the dots yourself for short
  parts (`10.0.0.1`).
- Expecting a port (`:8080`) to be allowed; the colon is refused.
