`loadLocale(loc, loader)` registers a lazy language pack: a function that fetches a locale's messages when they are first
needed. Nothing is downloaded when you call it. The pack is loaded the first time `setLocale(loc)` runs for that
language, so a visitor who only reads English never downloads the German or Arabic texts.

## When to use

- Each language lives in its own file and only the active one should be loaded: **loadLocale** plus a dynamic `import()`.
- The messages are small, or the app ships in one language: skip loaders and call `messages(loc, dict)` directly.
- You already have the dictionary in hand (fetched from your API): call `messages()` with it, then `setLocale()`.

## How it works

`loadLocale` only stores the loader under the language code (calling it again for the same code replaces the loader).
`setLocale(loc)` then does the work: if a loader exists and the locale has no messages yet, it awaits `loader()`,
accepts either a module with a `default` export or a plain object, merges the result with `messages()`, and only then
switches the `locale` signal and updates `<html lang dir>`. Because the switch happens after the load, the page never
shows a half-translated state; text bound to `t()` re-renders once. A second `setLocale` for the same language uses
the messages already in memory and does not call the loader again. If the loader rejects, `setLocale` rejects and the
locale does not change.

## Parameters

- `loc` — the language code you will pass to `setLocale` (`"de"`, `"pt-BR"`). It must match exactly.
- `loader` — `() => Promise<{ default: Dict } | Dict>`: usually `() => import("./de.js")`, where the module has
  `export default { "greeting": "Hallo" }`.

## Returns

Nothing (`void`).

## Example

```ts
import { loadLocale, messages, setLocale, t } from "march/i18n";

// English is bundled: it is the fallback and needs no loading
messages("en", { "cart.items": "{n, plural, =0 {Empty} one {# item} other {# items}}" });

// Other languages are separate chunks, downloaded on demand
loadLocale("de", () => import("./locales/de.js"));
loadLocale("tr", () => import("./locales/tr.js"));

export async function pickLanguage(code: string) {
  await setLocale(code); // loads the chunk the first time, then switches
  return t("cart.items", { n: 2 });
}
```

## Common mistakes

- Calling `loadLocale` and expecting the messages to be there immediately: they arrive during `setLocale`, which you must
  `await` if the next line reads a translation.
- Registering the loader under `"de"` and calling `setLocale("de-AT")`: the codes differ, so no loader runs.
- Forgetting the messages are merged, not replaced: keys loaded earlier stay until you remove them with `removeMessages`.
