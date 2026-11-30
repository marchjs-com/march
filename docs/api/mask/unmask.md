`unmask(text, spec)` takes a display text, a pasted string or a stored value and returns the raw value of the mask: only
the characters the person chose, without the literals the mask adds. `"(555) 123 45 67"` becomes `"5551234567"`. It is
the inverse of `formatMask` and what you send to a server or save in a database.

## When to use

- Reading a formatted string (from the clipboard, a CSV, a query string) into a clean value: **unmask**.
- Showing a raw value: `formatMask`.
- Binding a field: `TextInput mask` already writes the raw value by default (`maskValue="raw"`).

## Parameters

- `text` — any text or value; `null` / `undefined` give `""`. The mask's `prepare` hook runs first and a repeated
  leading literal frame (for a `(999) 999` pattern, a pasted `(555) 123`) is not doubled.
- `spec` — any `MaskSpec`.

## Returns

The raw string. Characters that fit no slot are dropped, and a `9` slot accepts Arabic and Persian digits as ASCII.
For a `number()` mask it is the plain number text (`"-1234.5"`); for a date it is the digits of the fields.

## Example

```ts
import { unmask, number } from "march/mask";

unmask("(555) 123 45 67", "(999) 999 99 99");        // "5551234567"
unmask("555 123 45 67", "(999) 999 99 99");           // "5551234567": digits found anywhere
unmask("1.234,50", number({ decimals: 2, locale: "tr" }));  // "1234.50"
```

## Common mistakes

- Sending the display text to the server: store `unmask(…)` and format again when showing.
- Expecting a validation: a short value is returned as is. Check completeness with `maskInfo(…).complete`.
