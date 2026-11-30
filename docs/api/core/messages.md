`messages(locale, dict)` **registers translations** for one language: a dictionary from keys to text. After you call it,
`t("key")` (and the compiler's i18n texts) can return that language's text. It merges: calling it again for the same locale
adds and overwrites keys without dropping the others.

## When to use

- Bundle small dictionaries with the app: `messages("en", { … })`, `messages("tr", { … })`.
- Add or patch texts at runtime (a plugin, a fetched override, a test).
- For a large language you want loaded only when chosen: use `loadLocale("de", () => import("./de.js"))` (from
  `march/i18n`) instead, and `setLocale("de")` loads it on first use.

## How it works

`messages(loc, dict)` stores `{ ...existing, ...dict }` for `loc` in a registry shared by the whole app, and bumps an
internal version signal. Everything that already translated something (every `t(...)` text on the page) read that version,
so it re-runs and now finds the new text: **texts update live**, even if you register after the page has drawn.

`dict` is a flat object of `key → message`. A message can be plain text, or use ICU-style placeholders:
`{name}`, `{n, plural, one {# item} other {# items}}`, `{g, select, female {…} other {…}}`, `{n, number}`, `{d, date}`.
With the compiler's i18n option, the keys are the source texts you wrote in JSX (`"Save"` → `"Kaydet"`), with `{0}`
placeholders for expressions.

The locale name is not validated: `"tr"`, `"tr-TR"` or `"x-pirate"` are all just keys of the registry. Lookup tries the exact
locale, then its base (`"pt-BR"` → `"pt"`), then the fallback locale.

## Parameters

- `loc` — the language code to register for.
- `dict` — `Record<string, string>`; keys to messages. Merged over what is already there.

## Returns

`void`.

## Example

```tsx
import { messages, setLocale, t } from "march";

messages("en", {
  "cart.items": "{n, plural, =0 {Your cart is empty} one {# item} other {# items}}",
  "greet": "Welcome back, {name}",
});
messages("tr", {
  "cart.items": "{n, plural, =0 {Sepetiniz boş} other {# ürün}}",
  "greet": "Tekrar hoş geldin, {name}",
});

function Cart(props: { count: number; user: string }) {
  return <p>{t("greet", { name: props.user })} — {t("cart.items", { n: props.count })}</p>;
}

// later, e.g. after loading a patch from the server: merged, texts update
messages("tr", { greet: "Hoş geldin, {name}" });
setLocale("tr");
```

## Common mistakes

- Registering under a locale and never switching to it: texts show only after `setLocale("tr")`.
- Putting objects or nested keys in `dict`: it is flat (`"cart.items"` is just a string key).
- Expecting a missing key to throw: it falls back to the base language, the fallback locale, then the key itself. Use
  `missing()` to list them.
