# LanguagePicker

The language switch of a site or app, on March's own i18n. It lists the languages the app really has (every locale
given `messages()` or a lazy pack with `loadLocale()`, plus the language the texts are written in) or your own list,
names each in its own language ("Türkçe", "日本語", from the browser: no table of names ships), applies a choice with
`setLocale` (the lazy pack loads, `<html lang dir>` follows, right-to-left included), remembers it, and on a first visit
starts in the browser's language (`tr-TR` finds `tr`, `en` finds `en-GB`) or the default (English unless you say).

```tsx
<LanguagePicker />                                              // top bar: globe + "TR", the languages the app has
<LanguagePicker languages={["en", "tr", "de", "ar"]} default="en" />
<LanguagePicker variant="list" names="native" />                // footer: a row of links in their own language
<LanguagePicker variant="select" persist="my-app-locale" />
<LanguagePicker trigger="name" flags languages={[{ code: "tr", flag: "🇹🇷" }, { code: "en-GB", flag: "🇬🇧" }]} />
<LanguagePicker variant="search" languages={allForty} recent={3} />   // many languages: a search, yours and recent ones on top
```

`variant="search"` is its own part, loaded the first time it is drawn: a button with the current language's own name
opens a list with a search field. The search ignores accents, case and the Turkish dotted / dotless i, and finds a
language by its own name, its name in the current language, its English name or its code ("japan", "日本", "ja"). With
no search, the visitor's own languages (the browser's, found in the list) and the recent picks sit on top in their own
groups.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `languages` | `(code \| { code, label?, sub?, flag? })[]` / accessor | the languages the app has (`knownLocales()`) | |
| `variant` | `menu` `select` `list` `search` | `menu` | `list`: a row of links for a footer; `search`: a searchable list (loaded on first use) |
| `recent` | number | `3` | `search`: recent picks on top (`0`: none, nothing remembered) |
| `suggest` | boolean | `true` | `search`: the visitor's own languages on top |
| `searchLabel` | string / accessor | "Search languages" | `search`: the field's placeholder and name |
| `motion` | boolean | `true` | `search`: the button's name rolls in when the language changes (reduced motion: still) |
| `trigger` | `code` `name` `icon` | `code` | what the menu button shows next to the globe |
| `icon` | icon / `true` / `false` | globe | the button's icon (`true` or unset: the globe; `false`: none) |
| `flags` | `boolean` | `false` | show each language's `flag` (flags stand for countries, so they are off by default) |
| `names` | `both` `native` `local` | `both` | own name with the current language's name under it / own name / current language's name |
| `order` | `given` `name` | `given` | `name`: alphabetical by the shown name |
| `auto` | `boolean` | `true` | apply the remembered / browser / default language when it appears (once per page) |
| `detect` | `boolean` | `true` | with `auto`: use the browser's languages on a first visit |
| `default` | locale code | `"en"` | when none of the browser's languages is available |
| `persist` | `boolean` / storage key | `true` (`"march-locale"`) | remember the choice in localStorage |
| `label` | `string` / accessor | "Language" (translated) | accessible name |
| `size` | `sm` `md` `lg` | `md` | |
| `placement` | placement | `bottom-end` | where the menu opens |
| `onChange` | `(code) => void` | | after the language is applied |
| `class` | class value | | |

Without the picker: `startLocale({ default, detect, persist })` (march/i18n) does the first-visit choice at start-up;
`knownLocales()`, `matchLocale(wanted, available)` and `languageName(code, inLocale)` are the pieces it uses.

## Accessibility

Menu: a button named "Language" that opens a `menu` of `menuitemradio` entries (the current one checked), ↑ ↓ Home End
move, Enter picks, Esc closes; each name carries its own `lang` (and `dir="auto"`), so a screen reader pronounces
"Deutsch" in German. Select: a native select named "Language". List: a `nav` named "Language" whose links are in their
own language, the current one `aria-current="true"`. Search: a button named "Language: Türkçe" opens a dialog whose
search field is a combobox driving a radio list (↑ ↓ move, Enter picks, Esc closes and returns the focus); each name
carries its own `lang`.

## Composed of

Menu (the top-bar menu), Select (the select), Button (the footer links), Popover, SearchBox and OptionList (the search look).
