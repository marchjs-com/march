`startLocale(options?)` chooses and applies the language for this visit. A returning visitor gets the language they
chose before; a first-time visitor gets the best match for their browser's languages; anyone else gets your default.
It then calls `setLocale`, so a lazy pack loads and `<html lang dir>` follows. It is the start-up step of
`LanguagePicker`; call it yourself when you have no picker, or when the first paint must already be in the right
language.

## When to use

- An app or site with several languages and no visible switch, or one where the switch is not on the first screen:
  call `startLocale()` once at start-up.
- A page with a `LanguagePicker`: you do not need it; the first picker calls it. Call it yourself only to avoid a flash
  of the wrong language before the picker exists.
- To switch language on a click: use `setLocale` (and `saveLocale`), not this.

## Parameters

`options` is optional; every field is too.

- `available` — the languages to choose from. Default `knownLocales()` (an empty array also means that).
- `default` — the language when nothing matches. Default `"en"`. Keep it one of `available`.
- `detect` — `false` skips the browser's languages and goes straight to `default`. Default `true`.
- `persist` — `true` (default) reads the saved choice under `"march-locale"`, a string reads your own key, `false`
  ignores any saved choice.

## Returns

A promise of the code it applied. It resolves after `setLocale` has finished, so the pack is loaded and the DOM
attributes are written.

## How it picks

In this order, the first that gives a language wins:

1. The saved choice (`savedLocale(key)`), when it matches one of `available` (via `matchLocale`, so a saved `"tr-TR"`
   finds `"tr"`).
2. With `detect`, the best match of `navigator.languages` (or `navigator.language` alone) for `available`.
3. `default` matched against `available`.
4. `default` itself, even if it is not in `available`; if no default was given, the first of `available`, then `"en"`.

It does not save what it picked. Only a person's own choice is stored (`saveLocale`), so a visitor who never picks
keeps following their browser's language.

## Example

```tsx
import { messages, loadLocale, startLocale } from "march/i18n";
import { mount } from "march";
import { App } from "./app.js";

messages("tr", { Save: "Kaydet" });
loadLocale("de", () => import("./locales/de.js"));   // lazy: loaded here only if it is picked

// resolve the language first, so the first paint is already correct
const code = await startLocale({ default: "en" });
console.log("Starting in", code);   // "tr" for a browser set to tr-TR on a first visit

mount(document.getElementById("app")!, <App />);

// only the languages a site really translates, ignoring the browser entirely
await startLocale({ available: ["en", "tr"], detect: false });
```

## Common mistakes

- Calling it before registering packs: `available` defaults to the languages known at that moment. Call `messages()`
  and `loadLocale()` first.
- Not awaiting it when the first paint matters: without `await` the app renders in the previous language and then
  switches.
- A `default` that is not registered: it is still applied, but there are no texts for it, so fallback texts show.
- Expecting the choice to be remembered: detection is not saved; the picker saves a pick, or call `saveLocale`.
- Calling it a second time and expecting detection again when a choice was saved: the saved choice wins; clear the key
  (`LOCALE_KEY`) or pass `persist: false`.
