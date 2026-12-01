`langBase()` puts the active language at the start of every address: `/en/users/7`, `/ar/users/7`. Hand it to
`createRouter` as its base. Your routes, `path()` and links never see the code: `/users/:id` still matches, and
`<Link href="/users/7">` points at `/en/users/7`. A link someone shares opens in the language they shared it in, and
each language has an address of its own.

## When to use

- A multilingual app or site whose addresses should say the language (shareable links, one address per language).
- Not for a one-language app, and not for a preview router (`memoryHistory`): those keep `base` as it is.

## How it works

Call it right before `createRouter`, after the language for this visit is known.

- **An address with another code:** an address that starts with another code (`/de/…` while the app is in English) switches the language through `set`.
- **An address without a code:** an old link or a bookmark gets the active code, in place, with no history entry.
- **A language switch elsewhere:** a switch from a LanguagePicker or `setLocale()` rewrites the address in place, so the same page shows in the new language.
- **A static host's 404 hand-over:** `?m-path=/en/…` is opened before the router reads the address.

```tsx
import { locale, setLocale } from "march";
import { startLocale } from "march/i18n";
import { createRouter } from "march/router";
import { langBase } from "march/router/lang";

const codes = ["tr", "en", "ar"];
// the code the address starts with wins over the remembered language
await startLocale({ available: codes, requested: location.pathname.split("/")[1] });
createRouter({ routes, base: langBase({ codes, get: locale, set: (c) => void setLocale(c) }) });
```

It is an entry of its own (`march/router/lang`): an app that does not use it pays nothing in its router.
