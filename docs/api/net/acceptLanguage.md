`acceptLanguage()` is a middleware that tells the server which language the app is currently showing. It sets the
`accept-language` request header to March's current locale (the one from `march/i18n`, such as `"tr"` or `"en-US"`), so
a backend can answer with translated messages, formatted dates or localized content without you passing the language to
every call.

## When to use

- The backend localizes error messages, labels or content by language.
- You want API responses to follow the app's language switch automatically.
- Not needed when the server decides the language from the user's profile or a cookie.

## Parameters and returns

- `lang` (optional): `() => string`. Default `() => locale()`, the reactive March locale read at request time. Pass your
  own function to send something else, such as a language the server supports (`() => locale().split("-")[0]`).
- Returns a `Middleware` named `accept-language`. Add it with `net.use(acceptLanguage())`.

It only fills the header when the request does not already have one (`??=`), so a call that passes
`headers: { "accept-language": "de" }` keeps its own value. The language is read for every request, so a user switching
language mid-session is reflected right away on the next request; already-cached responses (`cache()`) are not refetched
by this.

## Example

```ts
import { net, acceptLanguage, cache } from "march/net";
import { locale } from "march";

// Every request now carries the active language
net.use(acceptLanguage(), cache());

// Send only the primary subtag to a server that doesn't know regions
net.use(acceptLanguage(() => document.documentElement.lang.split("-")[0] || "en"));

// A single call can still override
net.get("/api/help", { headers: { "accept-language": "de" } });

// after this, new requests carry "tr"
locale.set("tr");
```

## Common mistakes

- Expecting separate cache entries per language: the cache key is method + URL + query,
  not headers. Put the language in `meta.cacheKey` or the query if responses differ, or call `net.invalidate()` when the
  language changes.
- Expecting it to override a header you set in `config.headers`: your existing header wins.
- Adding two copies: the second is a no-op, but wasted; install once.
