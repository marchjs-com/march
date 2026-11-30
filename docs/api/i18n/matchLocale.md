`matchLocale(wanted, available)` picks the best language an app has for the languages a person asked for. It is the
matching step of `startLocale`: `tr-TR` finds `tr`, and `en` finds `en-GB`. It is a pure function: it reads nothing
from the browser and changes nothing, so you can use it with `navigator.languages`, an `Accept-Language` header or a
saved value alike.

## Parameters

- `wanted` — the requested language codes, most wanted first, as `navigator.languages` lists them.
- `available` — the codes you can serve, for example `knownLocales()`.

## Returns

One of the strings of `available` (with the spelling it has there), or `null` when nothing matches.

## How it works

The wanted languages are tried in order, and the first one that finds anything wins. For one wanted code, three
checks run in turn, all case-insensitive and treating `-` and `_` the same way for the base language:

1. the same code (`"tr-TR"` in `["tr-TR"]`);
2. its base language (`"tr-TR"` finds `"tr"`);
3. another region of the same language (`"en"` or `"en-US"` finds `"en-GB"`).

Only then does the next wanted language get its turn. So `["fr", "en"]` against `["en", "de"]` returns `"en"`, and
`["de-AT", "en"]` against `["en", "de-CH"]` returns `"de-CH"` because German beats the second wish.

## Example

```ts
import { matchLocale } from "march/i18n";

const available = ["en", "tr", "pt-BR"];

matchLocale(["tr-TR", "en"], available);   // "tr"     (base language)
matchLocale(["pt-PT"], available);         // "pt-BR"  (same language, other region)
matchLocale(["EN"], available);            // "en"     (case does not matter)
matchLocale(["ja", "fr"], available);      // null     (nothing in common)

// with the browser's own list, and a default when nothing matches
const code = matchLocale(navigator.languages, available) ?? "en";
```

## Common mistakes

- Passing a single string: `wanted` is an array; use `[code]`.
- Expecting the closest region: among several regions of one language, the first one in `available` wins, not the one
  nearest to the request.
- Forgetting `null`: always provide a default, as `startLocale` does with `default`.
