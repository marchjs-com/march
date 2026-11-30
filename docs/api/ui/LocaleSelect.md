`LocaleSelect` is a small dropdown for choosing the language of the app. It lists the languages you give it, shows the
current one, and when the person picks another it switches March's language (`setLocale`): every piece of text written
with `` t`…` `` redraws in the new language, and `<html lang dir>` is updated. You supply the list; it does the
switching.

## When to use

- A language switcher in a header, footer or settings page.
- A full theme-and-more menu: **ThemePicker** is for colour themes, not languages.
- A language choice that is part of a form (stored on a user profile): use `Select` with `bind:value`, because
  LocaleSelect always changes the live app language.
- Offering languages you have not provided translations for: only list locales whose packs you registered
  (`messages()` or `loadLocale()` from `march/i18n`).

## How it works

It renders a compact (`m-select-sm`) `Select` whose value is the current `locale()`. When the person chooses an entry it
calls `setLocale(value)`, which loads the language's lazy pack first if one was registered with `loadLocale`, then sets
the locale and writes `lang` and `dir` (`rtl` for right-to-left languages) on `<html>`. `onChange` is called
after `setLocale` has finished, so when a lazy pack was needed, the new language is already loaded and active.

The `options` can be an array, or an accessor, so the list can change at run time. Each entry is either
`{ value: "tr", label: "Türkçe" }` or a plain string, which is used as both value and label. Show each language's
**own name** ("Deutsch", not "German"), so a person who cannot read the current language can still find theirs.

The select has no empty choice (`placeholder` is off), and its accessible name is "Language" unless you pass `label`.

## Props

- `options` — the languages: `{ value, label }` objects or strings; a value or a function returning the list. Required.
- `label` — the accessible name of the select (default "Language"; translated through `t`).
- `onChange` — called with the picked locale code after `setLocale` has finished (a lazy pack is loaded by then). Use it to save the choice
  (`localStorage`, a profile).
- `class` — extra classes on the select.

## Example

```tsx
import { LocaleSelect } from "march/ui";
import { loadLocale, messages } from "march/i18n";

// the Turkish pack is loaded the first time Turkish is chosen
loadLocale("tr", () => import("./locales/tr.ts"));
messages("de", { "Save": "Speichern" });

function LanguageMenu() {
  return <LocaleSelect
    options={[
      { value: "en", label: "English" },
      { value: "tr", label: "Türkçe" },
      { value: "de", label: "Deutsch" },
    ]}
    onChange={(loc) => localStorage.setItem("lang", loc)}
  />;
}
```

## Accessibility and keyboard

It is a real select: Tab to focus, arrow keys or typing to choose, Enter to confirm. The label "Language" is announced
by screen readers. Because the page's `lang` attribute changes with the choice, screen readers switch pronunciation too.

## Common mistakes

- Listing a locale without registering its messages: the switch happens but the text stays in the source language.
- Labels in the current language ("Turkish" for Turkish users): use each language's own name.
- Expecting the previous choice to be restored on the next visit: `LocaleSelect` does not store it. Save it in
  `onChange` and call `setLocale` at start-up.
