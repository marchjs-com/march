`t` translates a message into the active language. You write the text in your source language (usually English) and
register translations for other languages; `t` looks the text up in the active locale's messages and fills in your values.
It follows the language live: when `setLocale("tr")` runs, every text that used `t` is rewritten in place, without
re-creating components or losing state.

## When to use

- Text that people read and that should change with the language: labels, headings, messages, toasts.
- Plurals and choices that differ by language (`1 item` / `3 items`), and numbers or dates inside a sentence.
- Not for formatting a single number, date or currency: use a pipe (`{price | money("EUR")}`), which follows the
  locale too.
- A build that uses the compiler's `i18n` option already looks up the JSX text for you; you still use `t` for text built
  in code.

## How it works

`t` has two forms:

- **Tagged template**: `` t`Hello ${name}` ``. The key is the text with each value replaced by a numbered hole
  (`"Hello {0}"`); that key is what you register in a language's messages.
- **Key and values**: `t("cart.items", { n: 3 })`. The key is any string you chose; the values are named.

Lookup order: the active locale (`"tr-TR"`), then its base language (`"tr"`), then the fallback locale (`"en"` unless you
called `setFallbackLocale`), and finally the key itself, so an untranslated tagged template still shows readable text.
The found message is then formatted with a small ICU-style subset:

- `{name}`: the value as text.
- `{n, plural, =0 {Empty} one {# item} other {# items}}`: chooses by the locale's plural rules; `#` is the number.
- `{g, select, female {…} male {…} other {…}}`: chooses by the value.
- `{n, number}`, `{n, number, percent|integer|currency/EUR}`, `{d, date, short|medium|long}`, `{d, time}`.

An apostrophe is just a character (no ICU quoting). The call reads the `locale` signal and the message version, so it
is **live**: inside a binding, `computed` or `effect` it re-runs when the language switches or messages are added.
Called once at the top level and stored in a constant, it is a snapshot of that moment.

## Parameters

- `strings`: a template strings array (tagged form) or the key (string form).
- `...vals`: with a tag, the interpolated values; with a key, one object of named values (`vals[0]`).

## Returns

`string`: the formatted text.

## Example

```tsx
import { t, messages, setLocale } from "march";

// translations: the key is the source text; {0} is the first ${…} value
messages("tr", {
  "Hello {0}": "Merhaba {0}",
  "cart.items": "{n, plural, =0 {Sepet boş} one {# ürün} other {# ürün}}",
});

function Header(props: { user: { name: string } }) {
  let $n = 2;
  return <header>
    <h1>{t`Hello ${props.user.name}`}</h1>
    <p>{t("cart.items", { n: $n })}</p>
    <button on:click={() => setLocale("tr")}>Türkçe</button>
  </header>;
}
```

## Common mistakes

- Building the key with a runtime value in a normal string (`t("Hello " + name)`): each name becomes a different
  key. Use the tagged template or a `{name}` hole.
- Storing the result at setup (`` const title = t`Home` ``) and showing it later: it never updates; call `t` inside the
  JSX or a `computed`.
- Translating a key that is not in the dictionary and wondering why nothing changes: it falls back to the key itself.
  `missing()` lists the keys that were looked up and not found.
- Putting HTML in a message: the text is inserted as text, not markup.
