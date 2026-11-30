`parseDate(text, locale?)` reads a date a person typed and returns it as an ISO string (`"2026-03-14"`). It understands
ISO text and numeric dates in the locale's own order: `14.3.2026` in German, `3/14/26` in American English. It tells
apart an empty input (`null`) from an input that is not a real date (`undefined`), so you can show "required" and
"not a valid date" as different messages. It is the reverse of `formatDate` and follows the same rules as DatePicker.

## When to use

- Reading a date from a plain text field, a pasted spreadsheet cell, a CSV import or a URL parameter.
- Validating dates in a schema or on the server with the same rules the DatePicker uses on the client.
- In a form, prefer **DatePicker**: it runs these rules while typing and never stores an invalid date.

## How it works

1. The text is trimmed; an empty string (or `null` / `undefined`) returns `null`.
2. `YYYY-M-D` (ISO, month and day with one or two digits) is read directly.
3. Otherwise the text is split at every non-digit; exactly three numbers are needed. Their order (day / month / year)
   comes from how `Intl.DateTimeFormat` writes a numeric date in the locale. A year below 100 is read as `2000 + year`.
4. Month must be 1–12, day 1–31, year at least 1. The date is then built and checked against the calendar, so
   `31.02.2026` or `29.02.2023` give `undefined`.

The result is a calendar date with no time zone; nothing is shifted to UTC or local time.

## Parameters

- `text` — the typed text (any value is turned into a string).
- `loc` — the locale whose order to use (`"de"`, `"en-US"`, `"tr"`). Omitted: the runtime's default locale; pass
  March's `locale()` to follow the app language.

## Returns

- `"YYYY-MM-DD"` — a valid date.
- `null` — the text was empty.
- `undefined` — the text is not a valid date (wrong number of parts, month 13, 31 February).

## Example

```ts
import { parseDate } from "march/ui";

parseDate("14.3.2026", "de");    // "2026-03-14"
parseDate("3/14/26", "en-US");   // "2026-03-14"
parseDate("2026-03-14");         // "2026-03-14" (ISO, any locale)
parseDate("31.02.2026", "de");   // undefined: February has no 31st
parseDate("   ");                // null: empty

// validating an imported CSV column
function checkRow(cell: string): string | null {
  const iso = parseDate(cell, "tr");
  if (iso === null) return "Date is required";
  if (iso === undefined) return `"${cell}" is not a date`;
  return null;
}
```

## Common mistakes

- Testing the result with `if (!iso)`: that mixes up "empty" and "invalid". Compare with `null` and `undefined`.
- Expecting two-digit years before 2000: `"1.1.95"` is read as 2095. Ask for four-digit years in imports.
- Expecting month names (`"14 March 2026"`): only numeric dates and ISO are read.
- Expecting `min` / `max` checks: parseDate only checks that the date exists. Compare the ISO result yourself.
