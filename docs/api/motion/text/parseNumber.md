`parseNumber(text)` finds the first number in a piece of text and tells you its value, how many decimals it has and
what surrounds it. It understands both Turkish-style ("12.500,75") and English-style ("1,250.5") separators without
being told which one is used. `counter` uses it to know what to count to; you can use it to read numbers out of
formatted text.

## When to use

- Reading a number from a string such as a price label, "₺12.500,75" or "Level 7 of 10": **parseNumber**.
- Reading user input from a form field in a known locale: use `Intl.NumberFormat` knowledge or a number input
  instead; `parseNumber` guesses the separators from the text.

## Parameters

- `text` - any string. Only the first number in it is read.

## Returns

`null` when there is no digit, otherwise `{ value, decimals, before, after }`:

- `value` - the number (negative if it starts with `-`).
- `decimals` - how many fraction digits were written (`0` for an integer).
- `before` - the text before the number ("₺").
- `after` - the text after it (" of 10").

## How it works

A number is a run of digits that may contain `.`, `,` and spaces (also non-breaking spaces) between digits. Spaces
are dropped. The last `.` or `,` is the decimal mark, unless exactly three digits follow it: then it is a thousands
separator, because "1.250" and "1,250" almost always mean one thousand two hundred fifty. All other separators are
thousands separators and are removed. So `"₺12.500,75"` gives 12500.75 with 2 decimals, `"1,250.5"` gives 1250.5, and
`"3.14"` gives 3.14.

## Example

```ts
import { parseNumber } from "march/motion/text";

parseNumber("₺12.500,75");   // { value: 12500.75, decimals: 2, before: "₺", after: "" }
parseNumber("Level 7 of 10"); // { value: 7, decimals: 0, before: "Level ", after: " of 10" }
parseNumber("no digits");     // null
```

## Common mistakes

- Three decimals: "3.141" is read as 3141 (a thousands separator). Write "3,141" or "3.14" if you mean a fraction.
- Expecting every number: only the first one is returned; split the text yourself for more.
