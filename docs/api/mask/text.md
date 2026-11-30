`text(options?)` builds a mask for free-length text whose characters are filtered one by one. Unlike `pattern` there
is no fixed layout: the raw value is the text itself. Use it when only the allowed characters matter: an IP address, a
version number, a username, a slug, a coupon code that must be in capitals.

## When to use

- Text of any length with an allowed character set, a case rule, a maximum length or your own check: **text**.
- Positions with a fixed meaning (a phone, a plate): `pattern`.
- Numbers: `number`. Dates: `date`.

## Parameters

- `allow` — a RegExp tested on each typed character. Characters that fail are refused (the input fires `onReject`).
- `case` — `"upper"` or `"lower"`, applied per locale (Turkish `i` → `İ`).
- `accept(raw)` — checks the whole value while typing: `false` refuses, a string corrects it.
- `check(raw)` — an error message or `null`; it runs for non-empty values.
- `complete(raw)` — when the field counts as complete (default: not empty and `check` is clear).
- `max` — most characters.
- `locale` — locale of the case (default: the app locale).
- `hint`, `inputmode` (default `"text"`), `autocomplete`, `name`, `dir` (default `"ltr"`).

## How it works

Digits typed on other keyboards are converted to ASCII (`asciiDigits`) before `allow` sees them. A paste is filtered
character by character, so what is allowed stays. Text in the middle of the value is edited without re-filtering the
rest. `format` never adds literals: display text and raw value are the same.

## Example

```tsx
import { text } from "march/mask";
import { TextInput } from "march/ui";

// digits and dots only, four numbers at most: "192.168.0.1"
const ipv4 = text({
  allow: /[0-9.]/,
  max: 15,
  inputmode: "decimal",
  check: (v) => (v.split(".").length === 4 && v.split(".").every((n) => n !== "" && +n < 256) ? null : "Not an IPv4 address"),
});

function Server() {
  let $ip = "";
  return <TextInput aria-label="Server" bind:value={$ip} mask={ipv4} />;
}
```

## Common mistakes

- Anchoring `allow` (`/^[a-z]+$/`): it is tested on one character at a time; write `/[a-z]/`.
- Using `max` for visual width: it counts characters, not pixels.
- Expecting `check` to stop typing: it only reports an error; use `accept` to refuse.
