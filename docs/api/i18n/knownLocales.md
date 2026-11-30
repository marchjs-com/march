`knownLocales()` answers "which languages does this app have?" as a list of locale codes. It is what `LanguagePicker`
lists when you do not give it a `languages` prop, and what `startLocale` chooses from when you do not give it
`available`. You can use it to build your own switcher, a settings page or a `hreflang` list.

## When to use

- Building your own language list that must stay true to what the app really ships: use `knownLocales()` instead of a
  hand-written array that can drift out of date.
- Only the codes you want to show, in a fixed order or with extra languages that have no messages: give
  `LanguagePicker` a `languages` list instead.

## Returns

A new array of strings, without duplicates, in this order: the fallback language (the one the source texts are written
in, `"en"` unless `setFallbackLocale` changed it), then every locale registered with `messages()`, then every locale
registered with `loadLocale()`, each in registration order. A locale registered both ways appears once.

The call is reactive. It reads the registry version, so inside an effect, a computed value or a JSX accessor it runs
again when a pack is registered later. A lazy pack counts as known even before it has loaded.

## Example

```tsx
import { messages, loadLocale, knownLocales, languageName } from "march/i18n";

messages("tr", { Save: "Kaydet" });
loadLocale("de", () => import("./locales/de.js"));

console.log(knownLocales());   // ["en", "tr", "de"]

function LanguageLinks() {
  // re-renders the list if another pack is registered later
  return <ul>
    <For each={() => knownLocales()}>{(code) => <li lang={code}>{languageName(code)}</li>}</For>
  </ul>;
}
```

## Common mistakes

- Reading it once into a constant at start-up and expecting later packs to appear: call it inside an accessor.
- Expecting the active language first: the order is registration order, not the current locale.
- Expecting it to filter by what the browser can show: it lists registered locales only; use `matchLocale` to compare
  with the browser's languages.
