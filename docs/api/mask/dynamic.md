`dynamic(list, extra?)` builds a mask that changes with the value. A credit card number is the classic case: American
Express numbers start with 34 or 37 and group as 4-6-5, other cards group as 4-4-4-4. While the person types, the
first digits decide which layout applies and the field reformats itself. It also serves phone numbers by country and
IBANs by country.

## When to use

- A layout that depends on the beginning of the value: **dynamic**.
- One fixed layout: `pattern`.
- Ready-made card, phone and IBAN masks live in `march/mask/presets`; they are built on `dynamic`.

## Parameters

- `list` — either an array of entries `{ mask, match?, name? }` or a function `(raw) => MaskSpec`.
  - `mask` — any `MaskSpec` (a pattern string, a built mask…).
  - `match` — a RegExp tested on the raw value, or a function `(raw) => boolean`. The first entry that matches wins.
    Without a match, the last entry that has no `match` is the default; if every entry has one, the last entry is used.
  - `name` — a label of the case (`"amex"`, `"TR"`); it appears as `state.name` of the input.
- `extra` — partial `Mask` fields to override: `hint`, `inputmode`, `autocomplete`, `dir`, `check`, `toValue`. They
  default to the values of the mask chosen for an empty value.

## How it works

On every change the input asks `pick(raw)` for the current mask, formats and inserts through it, and re-places the raw
characters if the new value chooses another mask. A pasted text is parsed with the first mask, then again with the one
the result selects. `check` uses the chosen mask's check, else `extra.check`.

## Example

```ts
import { dynamic } from "march/mask";

const card = dynamic([
  { match: /^3[47]/, mask: "9999 999999 99999", name: "amex" },   // 15 digits, 4-6-5
  { match: /^4/, mask: "9999 9999 9999 9999", name: "visa" },
  { mask: "9999 9999 9999 9999" },                                   // default
]);
card.format("371449635398431").text;   // "3714 496353 98431"
card.pick("4111").name;                // "visa"

// the same with a function
const zip = dynamic((raw) => (raw.length > 5 ? "99999-9999" : "99999"));
```

## Common mistakes

- Forgetting a default entry (one without `match`): when nothing matches, the last entry in the list is used, which
  may be a layout you did not intend.
- Choosing by something other than the raw value: `match` sees raw characters (digits you typed), not the display text.
