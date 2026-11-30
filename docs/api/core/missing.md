`missing()` returns the **translation keys that were looked up but not found**, grouped by language. It is a diagnostic: it
tells you which texts a language still lacks, based on what the running app actually asked for.

## When to use

- During development or QA: browse the app in `tr`, then call `missing()` to see which keys have no Turkish text.
- A test that fails when any screen asks for an untranslated key.
- A dev panel listing gaps. For stale texts (translated but never used), use `unused(loc, usedKeys)` from `march/i18n`.
- Not for showing something to end users: it reflects only what this session has looked up so far.

## How it works

Every `t(key)` call that finds the locale's dictionary but not the key adds the key to a per-locale set. `missing()` reads
those sets and returns a plain **snapshot**: `{ "tr": ["settings.title", "cart.empty"], "de": [...] }`, each key once.

Details worth knowing:

- Only languages that **have a dictionary** are tracked. If you never registered messages for `"de"`, no key is recorded for
  `"de"`; the app silently falls back to the base language or to `"en"`.
- A key found via the fallback chain (for instance `"pt-BR"` missing, found in `"pt"`) is still reported for `"pt-BR"`.
- It records lookups as they happen: a screen you have not opened yet has reported nothing.
- It is read untracked (it does not subscribe), and it is a copy: changing it does not change the registry.

`missing` lives in its own module, so apps that never call it do not carry it.

## Returns

`Record<string, string[]>`: locale code → list of missing keys.

## Example

```tsx
import { missing, messages, setLocale, t } from "march";

messages("en", { hello: "Hello", bye: "Bye" });
messages("tr", { hello: "Merhaba" }); // "bye" is not translated yet

await setLocale("tr");
t("hello");
t("bye"); // falls back to "Bye", and is recorded as missing for "tr"

console.log(missing()); // { tr: ["bye"] }

// in a test: fail on any gap found while rendering the screen
expect(missing().tr ?? []).toEqual([]);
```

## Common mistakes

- Calling it before rendering and getting `{}`: it only knows keys that have been asked for. Open the screens first.
- Expecting `missing()` for a language that has no dictionary at all: such a locale records nothing.
- Treating it as reactive: it is a snapshot; call it again later.
