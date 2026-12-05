# TranslationEditor

Translate an app's texts key by key. The catalogs — one object of key → text per language — become rows: the key, the
source text and the translation in the chosen language, edited in place. A bar per language fills with how much of it
is translated; a filter shows all keys, the missing ones or the plural ones, and a search finds a key or a word.

Plural messages (`{n, plural, one {# item} other {# items}}`) are checked against the target language's rules
(`Intl.PluralRules`): Arabic needs six forms, Turkish two, Japanese one; a translation that lacks a form counts as
missing and names it. The open row shows a preview of the translation formatted for sample numbers, written right to
left for Arabic, Hebrew, Persian and the other RTL languages.

```tsx
import { TranslationEditor } from "march/configure";

<TranslationEditor bind:catalogs={$catalogs} source="en" bind:target={$lang} onEdit={(lang, key, text) => save(lang, key, text)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `catalogs` | `{ lang: { key: text } }` | — | `bind:catalogs` |
| `source` | language | the first | |
| `target` | language | the first other | `bind:target` |
| `filter` | `"all"` · `"missing"` · `"plural"` | `"all"` | `bind:filter` |
| `query` | `string` | `""` | `bind:query` |
| `samples` | numbers | `[0, 1, 2, 5, 21]` | plural preview |
| `onEdit` | `(lang, key, text) => void` | | every edit |
| `labels` | `{ language, filter, all, missing, plural, search, done(p), needs(cats), lacks(cats), preview, empty, translation(key) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | bars fill, a finished row pops |
| `class` | | | |

Also exported: `parsePlural(message)`, `previewPlural(message, n, lang)`, `pluralCategories(lang)`, `langDir(lang)`.

## Accessibility

Every translation field is named "Translation of cart.items" and carries the target's `lang` and `dir`, so screen
readers and caret movement follow the language. Missing and plural rows say so in words (badges), not only by colour.
The progress bars are named with the language and percentage.

## Composed of

ChoicePicker (language), Segmented (filter), SearchBox (search), Textarea (translations), Progress (per language),
Badge (missing, plural).
