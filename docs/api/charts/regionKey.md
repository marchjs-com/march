`regionKey(value)` turns the name, id or code of a region into a plain comparison key, so that `"İstanbul"`,
`"istanbul"` and `"ISTANBUL"` are the same thing. `ChoroplethMap` runs both your data rows and its shapes through it to
decide which row belongs to which region. Use it yourself when you match your own data to the map's regions (for
example when joining rows from two sources, or building a `focus` list).

## Parameters

- `v` — any value: a string, a number or `null`. It is turned into a string first (`null` and `undefined` become `""`).

## Returns

A string. The steps are, in order:

1. Trim spaces.
2. Turkish `İ`, `I` and `ı` become `i`; then everything is lower case.
3. Diacritics are removed (`ş` → `s`, `ğ` → `g`, `ü` → `u`, `ö` → `o`, `ç` → `c`, `é` → `e`).
4. Everything except `a-z` and `0-9` is dropped (spaces, hyphens, dots, apostrophes).
5. A key made only of digits loses its leading zeros: `"034"`, `34` and `"34"` all give `"34"`.

## Example

```ts
import { regionKey } from "march/charts";

regionKey("İstanbul");        // "istanbul"
regionKey("ŞANLIURFA");       // "sanliurfa"
regionKey("Kahramanmaraş");   // "kahramanmaras"
regionKey("TR-34");           // "tr34"
regionKey(" 034 ");           // "34"
regionKey(null);              // ""

// Join two data sources whose spellings differ
const population = new Map(popRows.map((r) => [regionKey(r.province), r.population]));
const rate = (name: string) => population.get(regionKey(name)) ?? 0;
```

## Common mistakes

- Expecting `"TR-34"` and `"34"` to match: the digits-only rule applies only when the whole key is digits, and `"TR-34"`
  becomes `"tr34"`.
- Using it for display: the key is for comparing only; keep the original text for labels.
- Two different regions that differ only by diacritics or punctuation get the same key.
