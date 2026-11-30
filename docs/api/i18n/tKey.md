`tKey(strings)` turns the literal parts of a tagged template into the message key March looks up. When you write
``t`Hello ${name}` ``, the template's text pieces are `["Hello ", ""]`; `tKey` joins them with numbered holes and returns
`"Hello {0}"`. That string is the key your translation file must contain. It is a small helper that the compiler and
the tests use; app code rarely needs it.

## When to use

- Writing a script that extracts messages from source (a catalog generator): compute the key for each template.
- A test that checks a translation file has the key a template will ask for.
- In ordinary code you do not call it: write ``t`…` `` and put the key (`"Hello {0}"`) in your messages.
- If you use keys like `"cart.items"`, call `t("cart.items", { n })` instead; no template, no `tKey`.

## How it works

The function reduces the array of text pieces: it appends each piece, and after every piece except the last it appends
`{i}` where `i` is the piece's index. The values themselves are not involved, so the key is the same whatever the value
is. `t` uses the same rule when it receives a tagged template (the values then arrive under the names `0`, `1`…, which
is why a translation can reorder them: `"{1} bought {0}"`).

## Parameters

- `strings` — the literal text pieces of the template (`TemplateStringsArray`, or any `readonly string[]`).

## Returns

The key string.

## Example

```ts
import { tKey, messages, t } from "march/i18n";

tKey(["Hello ", ""]);              // "Hello {0}"
tKey(["", " bought ", " apples"]); // "{0} bought {1} apples"

// the translation may reorder the values
messages("tr", { "{0} bought {1} apples": "{0}, {1} elma aldı" });

const who = "Ada", n = 3;
t`${who} bought ${n} apples`;      // looked up under "{0} bought {1} apples"
```

## Common mistakes

- Expecting the values to be part of the key: only the numbered holes are, so ``t`Hi ${a}` `` and ``t`Hi ${b}` `` share
  one key.
- Changing a template's wording and forgetting the catalog: the key changes with every character of the text.
