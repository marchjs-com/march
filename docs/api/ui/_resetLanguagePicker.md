`_resetLanguagePicker` is a helper for tests, not for application code. `LanguagePicker` runs the first-visit language
choice (`startLocale`) only once per page, and it remembers that in a module-level flag. `_resetLanguagePicker()` clears
the flag, so the next `LanguagePicker` created behaves like the first one on a fresh page and detects the language
again.

## When to use

- Between tests that each create a `LanguagePicker` and check which language it applied (remembered, the browser's, or
  `default`). Without a reset, only the first test in the file sees the start-up run.
- Not in an app: there, one start-up per page is exactly what you want, so a footer picker next to a top-bar picker
  does not detect twice. If you need to choose the language again at run time, call `startLocale()` or `setLocale()`
  directly.

## How it works

The module keeps one boolean, `started`. The first `LanguagePicker` with `auto` not false sets it and calls
`startLocale`; later pickers skip the start-up. `_resetLanguagePicker()` sets it back to `false` and returns nothing.
It does not touch the active locale, the stored `"march-locale"` value or the registered messages; reset those
yourself (`localStorage.removeItem("march-locale")`, `setLocale("en")`) when the test needs a clean start.

## Returns

`void`. It takes no parameters.

## Example

```ts
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { LanguagePicker, _resetLanguagePicker } from "march/ui";
import { messages, locale } from "march/i18n";

beforeEach(() => {
  _resetLanguagePicker();                    // let the next picker run the start-up again
  localStorage.removeItem("march-locale");   // and forget any earlier choice
});

test("starts in the remembered language", async () => {
  messages("tr", { Hello: "Merhaba" });
  localStorage.setItem("march-locale", "tr");
  LanguagePicker({ languages: ["en", "tr"] });
  await new Promise((r) => setTimeout(r));   // startLocale is async
  assert.equal(locale(), "tr");
});
```

## Common mistakes

- Calling it in application code to "refresh" the language: it only clears a flag; it applies nothing.
- Forgetting the stored choice: after a reset the next picker still reads `localStorage`, so a leftover value from a
  previous test wins over the browser's language.
- Expecting the language to be applied synchronously: the start-up is asynchronous (a lazy pack may load), so wait a
  tick, or await `startLocale` yourself in the test.
