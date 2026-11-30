`formatDate(iso, locale?)` turns an ISO date (`"2026-03-14"`) into the numeric text a person of that language would type:
`14.03.2026` in German, `03/14/2026` in American English, `14.03.2026` in Turkish. It is the same format DatePicker
shows in its field, exported so a summary line, a CSV export or a test can write dates exactly as the field does.
`parseDate` is its reverse.

## When to use

- Showing a stored date in the same numeric form your DatePickers use (a review step before submit, a table cell).
- Pre-filling a text field or a clipboard copy that a person will edit and that DatePicker or `parseDate` will read.
- For readable dates ("14 March 2026", "Saturday") use `Intl.DateTimeFormat` or the date pipes instead; this function
  is deliberately numeric.

## How it works

If the input is a string of the form `YYYY-MM-DD`, it is formatted with `Intl.DateTimeFormat(locale, { year: "numeric",
month: "2-digit", day: "2-digit", timeZone: "UTC" })`. The date is read as a UTC midnight and formatted in UTC, so the
day never shifts with the user's time zone. Formatters are cached per locale. Anything else (a `Date`, `null`, a
date-time string, `"14.03.2026"`) returns an empty string; it never throws.

## Parameters

- `iso` — the date as `"YYYY-MM-DD"`. Any other value gives `""`.
- `loc` — a BCP 47 locale (`"de"`, `"en-US"`, `"tr"`). Omitted: the runtime's default locale (not March's app locale;
  pass `locale()` for that). A malformed locale tag falls back to English.

## Returns

The numeric date text in the locale's order and separators, or `""`.

## Example

```tsx
import { formatDate } from "march/ui";
import { locale } from "march";

function Review(props: { start: string | null; end: string | null }) {
  // the same text the DatePickers on the previous step showed
  return <dl>
    <dt>From</dt><dd>{formatDate(props.start, locale()) || "—"}</dd>
    <dt>To</dt><dd>{formatDate(props.end, locale()) || "—"}</dd>
  </dl>;
}
```

## Common mistakes

- Passing a `Date` or `new Date().toISOString()`: only `YYYY-MM-DD` is accepted; slice it first (`.slice(0, 10)`,
  which is the UTC day) or use `todayIso()` from `march/forms` for the local day.
- Forgetting the locale: without it the browser's default is used, which may differ from the language your app shows.
