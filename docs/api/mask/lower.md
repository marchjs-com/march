`lower(s, loc?)` converts a string to lower case with a language's rules. In Turkish `I` becomes `ı` and `İ` becomes
`i`; plain `toLowerCase()` turns `I` into `i`, which is wrong for Turkish words. It is the counterpart of `upper()` and
backs `text({ case: "lower" })`.

## When to use

- Normalising a value the same way a `text()` mask with `case: "lower"` does, for example before comparing or
  storing a code typed in a field.
- Writing a custom token `transform` that lower-cases in the field's language.
- Use `toLowerCase()` for identifiers and keys that must be the same in every language.

## Parameters

- `s` — the string to convert.
- `loc` — a locale tag such as `"tr"`. Optional; when omitted the browser's default locale applies, not the app locale
  that masks use. Pass it explicitly for the same result as the mask.

## Returns

The lower-case string. An invalid locale tag falls back to `toLowerCase()` rather than throwing.

## Example

```ts
import { lower, text } from "march/mask";

lower("DIYARBAKIR", "tr"); // "diyarbakır"
lower("İSTANBUL", "tr");   // "istanbul"
lower("DIYARBAKIR", "en"); // "diyarbakir"

// A field that keeps what is typed in lower case, in the app's language:
const slug = text({ allow: /[\p{L}\p{N}-]/u, case: "lower", max: 40 });
```

## Common mistakes

- Comparing strings that came from different sources without passing the same `loc` to both sides.
- Expecting the app locale by default: only the masks themselves pass it for you.
