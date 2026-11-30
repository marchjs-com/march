`fold(text)` turns any text into a plain, comparable form so that searching and sorting ignore differences people do not
care about: letter case, accents, and the Turkish dotted / dotless i. `fold("İstanbul")`, `fold("ISTANBUL")` and
`fold("istanbul")` are all `"istanbul"`; `fold("Çiğdem")` is `"cigdem"`. Fold **both** sides, the query and the data, then
compare.

## When to use

- Filtering a list as the user types (a search box, a combobox, a table filter): `fold(item.name).includes(fold(query))`.
- Making a stable key from a name for matching or de-duplicating.
- Sorting for display: use a locale-aware compare instead (`Intl.Collator`); `fold` is for matching, not for ordering.
- Typo-tolerant matching: fold first, then use `distance()`.

## Parameters

- `text`: any value. `null` and `undefined` become `""`; other non-strings are converted with `String()`.

## Returns

A string:

- lower case;
- accents and diacritics removed (`é`, `ü`, `ğ`, `ş`, `ç`, `ö` become `e`, `u`, `g`, `s`, `c`, `o`);
- `İ`, `I` and `ı` all become `i` (so Turkish text matches whichever way the user types it, with or without the dot);
- a few letters without a decomposition are spelled out: `ß` → `ss`, `æ` → `ae`, `ø` → `o`, `đ` → `d`, `ł` → `l`.

Text that is pure ASCII takes a fast path and is simply lower-cased.

## Example

```tsx
import { fold } from "march/ui";

fold("İstanbul");   // "istanbul"
fold("ISPARTA");    // "isparta"
fold("Çağrı Ünal"); // "cagri unal"
fold(null);         // ""

// A live filter that works for "ünal", "UNAL" and "Ünal"
let $query = "";
const people = [{ name: "Çağrı Ünal" }, { name: "Ada Lovelace" }];
const shown = () => people.filter((p) => fold(p.name).includes(fold($query)));
```

## Common mistakes

- Folding only the query: the data must be folded too, or `"Ünal"` will never match `"unal"`.
- Showing folded text to people: it is only for comparing; keep the original for display.
- Treating `I` as a distinct letter: in `fold`, English `I` and Turkish `İ` / `ı` are all `i`, so two words that differ only
  in that letter match.
