`_trf(key, values)` is a compiler output target for apps built with the `i18n` option: it translates a text that has
live values inside it. You write `<p>Send ({count})</p>`; the build turns it into `_trf("Send ({0})", [count])`. You do
not call it.

## The problem it solves

A message such as "Send (3)" has a changing part. If the build translated "Send (" and ")" separately, translators could
not reorder words (many languages put the number elsewhere). So the build makes the whole sentence the key, with
numbered placeholders, and `_trf` puts the values back where the translation says.

## How it works

`_trf` returns a reactive getter. Each time it runs it:

1. looks up `key` in the active locale's messages (the key itself if there is no translation, like `_tr`);
2. splits the result at placeholders `{0}`, `{1}`, …;
3. returns an array in which each placeholder is replaced by the value at that index in `values`, and the rest stays
   as text.

Values are not stringified: they may be nodes or getters (`() => $count()`), so a live number or an element can sit
inside the sentence and keep updating on its own. A placeholder with no matching value stays as literal text. Because
the getter reads the locale signal, a language switch rebuilds only this text.

```js
messages("tr", { "Send ({0})": "Gönder ({0})" });
_trf("Send ({0})", [() => $count()])   // en: ["Send (", fn, ")"]   tr: ["Gönder (", fn, ")"]
```

## Parameters

- `key` — the source text with `{0}`, `{1}`… placeholders.
- `values` — the values (strings, nodes or getters), by placeholder index.

## Returns

A reactive getter returning an array of text and values.

## Example

```tsx
import { messages } from "march";

messages("tr", { "{0} of {1} done": "{0} / {1} tamamlandı" });

export function Progress() {
  let $done = 3;
  const total = 10;
  // Compiled with i18n: the text becomes _trf("{0} of {1} done", [$done, total]); the Turkish order differs
  return <p>{$done} of {total} done</p>;
}
```

## Common mistakes

- Writing the translation key by hand with different placeholder numbers than the source: indices must match the order of
  the values in the source text.
- Using `{name}` placeholders in the dictionary here: `_trf` placeholders are numbers (`{0}`); named ones belong to `t()`.
