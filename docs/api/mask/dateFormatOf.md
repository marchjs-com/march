`dateFormatOf(locale)` returns the date order a language writes as a format string the `date()` mask understands:
`"tr"` gives `"DD.MM.YYYY"`, `"en-US"` gives `"MM/DD/YYYY"`, `"ja"` gives `"YYYY/MM/DD"`. It asks the browser's `Intl`
what a date such as 23 November 2001 looks like in that language and turns the parts into `DD`, `MM`, `YYYY` with the
language's own separators. `date()` and `dateTime()` call it when you do not give a `format`.

## When to use

- Showing the expected format next to a field in the user's language, or building your own format on top of the
  locale's order: `dateFormatOf(loc) + " HH:mm"`.
- Matching another component's date text to what the mask will accept.
- Do not use it to format a date value; use `Intl.DateTimeFormat`, or `formatMask(iso, date())`.

## Parameters

- `loc` — a locale tag (`"tr"`, `"en-GB"`, `"ar-EG"`).

## Returns

A format string made of `DD`, `MM`, `YYYY` and the separators. Invisible direction marks are removed and the result is
trimmed. If the locale is not valid, `"YYYY-MM-DD"`.

## Example

```ts
import { dateFormatOf, date } from "march/mask";

dateFormatOf("tr");      // "DD.MM.YYYY"
dateFormatOf("en-US");   // "MM/DD/YYYY"
dateFormatOf("en-GB");   // "DD/MM/YYYY"
dateFormatOf("ja");      // "YYYY/MM/DD"

// A date + time mask with seconds in the visitor's order:
const stamp = date({ locale: "tr", format: `${dateFormatOf("tr")} HH:mm:ss` });
```

## Common mistakes

- Expecting month names ("Nov") or two-digit years: only the numeric `DD`, `MM`, `YYYY` form comes back.
- Some locales use non-Latin digits or other calendars; the mask still takes ASCII digits (and converts Arabic ones), so
  check what your target languages produce.
