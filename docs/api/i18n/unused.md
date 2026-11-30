`unused(loc, used)` lists the keys that exist in a language's messages but that your code never asked for. These are
stale translations: texts left over after a feature was removed or a key was renamed. You give it the set of keys your
app really uses and it returns the rest, so you can delete them from the translation files.

## When to use

- A clean-up script or CI check: run the app (or a list of keys extracted from the source), then report keys that no
  longer belong.
- The reverse problem, keys the code asked for but the language lacks, is `missing()` from the same module.
- Not for removing messages at run time: use `removeMessages(loc, keys)` once you know which keys to drop.

## How it works

`unused` does not watch your app. It compares two sets: the keys stored for `loc` (what `messages()` and loaded packs put
there) and the `used` keys you pass in; whatever is stored but not in `used` is returned, in the catalog's order. A
language with no messages gives `[]`. It is a plain, non-reactive snapshot, so call it after the screens you care about
have rendered, or feed it a complete list from a source scan.

## Parameters

- `loc` — the language to inspect (`"tr"`).
- `used` — any iterable of keys that are in use (array, `Set`).

## Returns

`string[]` of keys present in `loc` and absent from `used`.

## Example

```ts
import { messages, unused } from "march/i18n";

messages("tr", { "save": "Kaydet", "cancel": "Vazgeç", "old.banner": "Eski afiş" });

// keys your code references, e.g. collected by a build script
const used = new Set(["save", "cancel"]);

console.log(unused("tr", used)); // ["old.banner"]
```

## Common mistakes

- Passing only the keys of the screen that is open: every key of other pages is reported as unused. Use a full list.
- Calling it for a locale that has not loaded yet: its messages are not in memory, so the result is empty.
- Treating the result as safe to delete when keys are built dynamically (`t("status." + code)`): those never appear in a
  static key list.
