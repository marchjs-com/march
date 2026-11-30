`ibanLength(country)` returns how many characters an IBAN has in a given country, or `undefined` when the country is not in
the table. It is the small lookup behind the IBAN check and the `iban()` mask.

## When to use

- Setting the length of an input, a hint or a test for a country's IBAN: **ibanLength**.
- Checking a whole IBAN: **iban**.

## Parameters and returns

`country` is a two-letter code, in any case (`"tr"` and `"TR"` give the same). It returns the total number of characters
including the two letters and two check digits: `TR` is 26, `DE` 22, `GB` 22, `FR` 27, `NL` 18, `NO` 15 (the shortest), `MT` 31
and `LC` 32 (the longest). The table follows the ISO 13616 registry of about 80 countries and is not updated at runtime; a
country that joins the IBAN system later returns `undefined`. Countries that do not use IBAN (the United States, Canada,
Japan) return `undefined` too.

## Example

```ts
import { ibanLength } from "march/mask/validators";

ibanLength("TR");   // 26
ibanLength("de");   // 22
ibanLength("US");   // undefined: no IBAN in the US

// the number of groups of four for a country
const groups = Math.ceil((ibanLength("TR") ?? 34) / 4); // 7
```

## Common mistakes

- Treating `undefined` as an error: it only means the length rule is unknown, and `iban()` then skips the length check.
- Passing a country name (`"Turkey"`); only two-letter codes are looked up.
