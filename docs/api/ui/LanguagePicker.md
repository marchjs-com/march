`LanguagePicker` is the language switch of a site or app, built on March's own i18n. It lists the languages the app
really has (or a list you give), writes each one in its own language ("Türkçe", "Deutsch", "日本語"), applies the choice
with `setLocale`, remembers it for the next visit, and on a first visit starts the app in the browser's language. You
drop `<LanguagePicker />` into a top bar and the language of the whole app, including `<html lang dir>`, is handled.

## When to use

- A site or app that has more than one language and needs a visible switch: **LanguagePicker**.
- A language dropdown inside a settings form, where the choice is one field among others: `variant="select"` (a native
  select); `LocaleSelect` from `march/ui` is a bare select of locales you list yourself, without names, persistence or
  the first-visit choice.
- Choosing the language at start-up with no UI at all (before the first render, in a server-rendered shell):
  `startLocale()` from `march/i18n`, which `LanguagePicker` calls for you.
- A currency or region choice is not a language: build it with `Select` or `Menu`.

## How it works

The picker owns no language state. The active language is the `locale` signal of `march/i18n`; the picker reads it to
mark the current entry and to name languages in the current language, and it changes it only through `setLocale`.

- **The list.** `languages` is given as codes (`"tr"`) or `{ code, label, sub, flag }` objects. Without it (or with an
  empty list) the picker uses `knownLocales()`: the fallback language plus every locale registered with `messages()` or
  `loadLocale()`. That list is reactive, so a pack registered later appears in a picker that is already on screen.
- **Names.** Each language is named by `languageName(code)` (browser `Intl.DisplayNames`; no table of names ships). A
  `label` you give wins. With `names="both"` the menu shows the own name and, under it, the name in the current
  language ("Deutsch" over "German"); the second line is left out when it would repeat the first.
- **Applying a choice.** A pick calls `setLocale(code)`: a lazy pack loads first, then `locale` changes, `<html lang>`
  and `<html dir>` are written (right-to-left for Arabic, Hebrew, Persian and others), and only text bound to `t` is
  redrawn. After that the choice is saved and `onChange(code)` runs.
- **First visit.** Unless `auto={false}`, the first picker created on a page calls `startLocale` with the picker's
  languages: the remembered language, else (with `detect`) the best match for the browser's languages (`tr-TR` finds
  `tr`, `en` finds `en-GB`), else `default`. This happens once per page; a second picker (a footer next to the top
  bar) does not repeat it. The detected language is applied, but only a person's own pick is saved.
- **Persistence.** `persist` true saves to `localStorage` under `"march-locale"`, a string uses your own key, `false`
  saves nothing. When storage is blocked (private mode) the choice simply lasts for the visit.

## Variants

- `"menu"` (default): a ghost `Button` showing a globe and the short code ("TR"), opening a `Menu` of radio entries with
  the current one checked. `trigger` changes the button: `"code"`, `"name"` (globe and "Türkçe") or `"icon"` (the
  globe alone).
- `"select"`: a native `<select>` of the languages (March's `Select`), good inside forms and on mobile.
- `"list"`: a `<nav>` with one link-styled button per language, each in its own language, for a footer. The current
  one gets `aria-current="true"` and the class `is-current`.

## Props

- `languages` — codes or `{ code, label?, sub?, flag? }` objects; may be an accessor. Default: `knownLocales()`.
  `label` replaces the shown name, `sub` the second line (`false`: none), `flag` is shown only when `flags` is on.
- `variant` — `"menu"` (default), `"select"` or `"list"`.
- `trigger` — menu button content: `"code"` (default), `"name"`, `"icon"`.
- `icon` — the button's icon (an icon, or `false` for none); default a globe.
- `flags` — `true` shows each language's `flag`. Default `false`: a flag stands for a country, not a language.
- `names` — `"both"` (default), `"native"` (own name only) or `"local"` (names in the current language).
- `order` — `"given"` (default) or `"name"` (alphabetical by the shown name, in the current language's rules).
- `auto` — apply the remembered / browser / default language when the picker is created. Default `true`.
- `detect` — with `auto`, use the browser's languages on a first visit. Default `true`.
- `default` — the language when nothing else applies. Default `"en"`; keep it one of the available languages.
- `persist` — `true` (default), a storage key, or `false`.
- `label` — the accessible name; default the translated text "Language". May be an accessor.
- `size` — `"sm"`, `"md"` (default) or `"lg"`; used by the menu button and the list links.
- `placement` — where the menu opens; default `"bottom-end"`.
- `onChange` — called with the code after the language is applied and saved.
- `class` — extra classes on the picker.

## Example

```tsx
import { LanguagePicker } from "march/ui";
import { messages, loadLocale, t } from "march/i18n";

// texts are written in English; other languages are registered before the picker is created
messages("tr", { "Welcome": "Hoş geldin" });
loadLocale("de", () => import("./locales/de.js"));   // lazy: loaded when someone picks it
loadLocale("ar", () => import("./locales/ar.js"));   // right-to-left: <html dir="rtl"> follows

function Shell() {
  let $saved = "";
  return <header class="top-bar">
    <h1>{t`Welcome`}</h1>
    {/* globe + "TR"; lists en, tr, de, ar because those are the registered languages */}
    <LanguagePicker onChange={(code) => { $saved = code; }} />
    <p>Last choice: {$saved}</p>
  </header>;
}

function Footer() {
  // a row of links; this one does not repeat the start-up detection of the picker above
  return <footer><LanguagePicker variant="list" names="native" /></footer>;
}
```

## Accessibility and keyboard

The menu is a button named "Language" that opens a `menu` of `menuitemradio` entries, the current one checked. Arrow
Up and Down, Home and End move, Enter picks and Escape closes. Each entry carries its own `lang` (and `dir="auto"`), so
a screen reader pronounces "Deutsch" in German; the short code on the button is `aria-hidden`, so the accessible name
stays "Language". The select is a native select with the same name. The list is a `nav` named "Language" whose links
are in their own language, the current one `aria-current="true"`.

## Common mistakes

- Registering lazy packs after the picker: the list updates (it is reactive), but the first-visit choice has already
  run with the languages known at that moment, so a visitor whose browser asks for `de` stays on English. Call
  `messages()` and `loadLocale()` before creating the picker.
- Expecting flags: they are off by default and need both `flags` and a `flag` on the language.
- Passing `default="de"` while `"de"` is not registered: the picker still applies `"de"`, but there are no texts for
  it, so everything shows the fallback texts.
- Putting two pickers on a page and expecting both to detect: only the first runs the start-up choice; the second only
  shows and changes the language.
- Giving a `languages` list of codes that have no texts and expecting a translated app: the picker changes `locale`,
  it does not supply translations.
