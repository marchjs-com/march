`saveLocale(code, key?)` remembers a chosen language for the next visit by writing it to `localStorage`. It is the write
half of the pair with `savedLocale`. `LanguagePicker` calls it after every pick; you call it yourself when you build your
own language control. It never throws: if storage is off, the choice just lasts for this visit.

## Parameters

- `code` — the locale code to remember (`"tr"`, `"en-GB"`).
- `key` — the `localStorage` key. Default `LOCALE_KEY` (`"march-locale"`).

## Returns

Nothing (`void`). It does not tell you whether the write worked; if you must know, read it back with `savedLocale`.

## How it works

It stores the code as given, with no validation and no change to the active language. It does not call `setLocale`:
saving only changes what the next visit starts with. A common order is to apply first and save after, so a failed pack
load does not store a language that could not be shown (`LanguagePicker` does exactly that).

## Example

```tsx
import { setLocale, saveLocale, locale } from "march/i18n";

// a custom switch: apply the language, then remember it
async function choose(code: string) {
  await setLocale(code);     // loads a lazy pack, sets <html lang dir>
  saveLocale(code);          // the next visit starts here (startLocale reads it)
}

function Switch() {
  return <div>
    <button on:click={() => choose("en")}>English</button>
    <button on:click={() => choose("tr")}>Türkçe</button>
    <p>Now: {locale()}</p>
  </div>;
}
```

## Common mistakes

- Expecting `saveLocale("tr")` to switch the page to Turkish: it only remembers. Call `setLocale` to change the
  language.
- Saving before `setLocale` has finished: if the lazy pack fails to load, the next visit would ask for a language that
  is not shown. Save after the `await`.
- Writing under a key other than the one `startLocale` and the picker read: pass the same `persist` string to both, or
  use the default.
