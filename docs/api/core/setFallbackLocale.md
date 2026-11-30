`setFallbackLocale(loc)` chooses the language whose messages are used when a key is missing from the active language.
By default that is `"en"`. If a Turkish message is not translated yet, March shows the English one instead of a bare key.

## When to use

- Your source language is not English (your keys are Turkish sentences and the complete catalog is Turkish): call
  `setFallbackLocale("tr")` once at startup.
- A regional language that is mostly translated and should lean on a neighbour (Austrian German on German).
- To change the *active* language use `setLocale`. This function only affects lookups that miss.

## How it works

The setting is a single value that `t` consults (the compiler i18n build's lookup of shown JSX text does not use it). When a
lookup fails, the order is: the active locale, its base language (`"pt"` for `"pt-BR"`), the fallback locale, and finally the
key text itself. Setting it does not load anything: the fallback's messages must already be registered with
`messages(loc, dict)` (or loaded with `setLocale` / `loadLocale` earlier); a fallback with no messages behaves as if there
were none. It is not reactive on its own, so call it at startup, before the first text is drawn. Texts already on screen
are not re-looked-up until a locale or messages change.

The function lives in a separate small module so an app that never calls it does not pay for it in its first chunk.

## Parameters

- `loc` (`string`): the language tag to fall back to, for example `"en"` or `"tr"`.

## Returns

Nothing (`void`).

## Example

```tsx
import { messages, setFallbackLocale, setLocale, t } from "march";

// the project is written in Turkish; English is a partial translation
setFallbackLocale("tr");
messages("tr", { "Kaydet": "Kaydet", "İptal": "İptal" });
messages("en", { "Kaydet": "Save" });   // "İptal" is not translated yet

await setLocale("en");
// t`Kaydet` -> "Save"
// t`İptal`  -> "İptal" (taken from the fallback, not shown as a key)
```

## Common mistakes

- Calling it late and expecting texts that were already drawn to change: set it before rendering.
- Pointing it at a language with no registered messages: the lookup ends at the key.
- Using it as a way to switch language: that is `setLocale`.
