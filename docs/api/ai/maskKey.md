`maskKey(key)` turns an API key into a short text that is safe to show on screen: the start of the key (enough to see
which kind it is), four dots and, for a long key, the last four characters. The user can recognise "their" key in a
list without the key being readable by someone looking over their shoulder or in a screenshot.

## When to use

- A saved-keys list in settings, a toast ("Saved sk-ant-••••9f2a"), a log line: **maskKey(key)**.
- Never show or log the raw `AiKey.key`; mask it in every place the user or a log can see.

## How it works

It decides how much of the beginning is a harmless "kind marker":

- if the key starts with a known provider prefix (`sk-ant-`, `sk-or-`, `gsk_`, `xai-`…), the longest matching prefix
  is shown;
- otherwise the text up to the first `-` or `_` after the first two characters, plus three characters, up to 3
  characters when there is no separator;
- in all cases at most 7 characters and at most a quarter of the key, so a short key reveals very little.

Then comes `••••` (four bullets, whatever the length) and, only when the key has 24 or more characters, its last four
characters. The result tells nobody how long the key is.

## Example

```ts
import { maskKey } from "march/ai";

maskKey("sk-ant-api03-0123456789abcdefghijklmn");   // "sk-ant-••••klmn"
maskKey("sk-abc123");                               // "sk••••"  (short: nothing from the end)
```

## Common mistakes

- Masking only in the UI and then logging the key: mask in logs and error reports too.
- Using the masked text to compare keys: two different keys can look the same. Compare ids (`AiKey.id`).
