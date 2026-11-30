`savedLocale(key?)` returns the language a visitor chose on an earlier visit, or `null` when there is none. It is the
read half of the pair with `saveLocale`, and the first thing `startLocale` looks at. It never throws: if storage is
off, you simply get `null`.

## Parameters

- `key` — the `localStorage` key to read. Default `LOCALE_KEY` (`"march-locale"`).

## Returns

The stored string (a locale code such as `"tr"`), or `null` when nothing is stored, when `localStorage` does not exist
(a server, a worker) or when reading it throws (private mode, blocked cookies). The value is returned as it was
written: it is not checked against your available languages. `startLocale` does that check.

## When to use

- You want to know the remembered language without applying it: show it in a settings page, decide whether a first-run
  hint appears (`savedLocale() === null` means a first visit).
- You want to apply it: call `startLocale()`, which reads it, checks it, falls back and calls `setLocale`.

## Example

```ts
import { savedLocale, saveLocale, setLocale } from "march/i18n";

const first = savedLocale() === null;   // true on a first visit
if (first) console.log("Welcome! You can change the language at the top.");

// a custom key, matching <LanguagePicker persist="my-app-locale" />
const mine = savedLocale("my-app-locale");   // "de" or null

// apply a remembered language by hand, then store a new one
if (mine) await setLocale(mine);
saveLocale("tr", "my-app-locale");
```

## Common mistakes

- Treating the result as valid: it can name a language the app no longer has. Pass it through `matchLocale` against
  `knownLocales()` (or let `startLocale` do it) before applying it.
- Using a different key than the picker's `persist` string: the two then never meet.
- Calling `localStorage.getItem` yourself without a guard: it can throw in private mode.
