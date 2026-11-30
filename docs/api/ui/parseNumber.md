`parseNumber` reads a number that a person typed. People write `1.234,50`, `1,234.50`, `1 234,5` or `-12,5`; this
function understands all of them and returns a real number. The number inputs use it to turn the text of a field into a
value.

## When to use

- Turning text from your own field into a number: `parseNumber(text)`.
- A schema form or `NumberInput` / `MoneyInput`: they call it for you.
- Writing a number back into a field: `formatNumber`.
- Strict machine formats (JSON, an API value like `"1234.5"`): use `Number()`; `parseNumber` is deliberately forgiving.

## How it works

1. The text is trimmed; spaces, non-breaking and thin spaces, apostrophes (`1'234`) are removed, and the typographic
   minus `−` becomes `-`.
2. Empty text gives `null` (nothing typed is not zero). Anything other than digits, `.`, `,` and a leading sign gives
   `NaN`.
3. It decides which character is the **decimal separator**:
   - both `,` and `.` appear: the one that comes last is the decimal separator (`1.234,5` and `1,234.5` both mean 1234.5);
   - one of them appears more than once: it is only grouping (`1.234.567`);
   - only one, once: if it is the locale's decimal separator it is the decimal point; otherwise exactly three digits
     after it (and something before it) mean grouping, anything else makes it the decimal point.
4. The result is `Number(...)`; non-finite results are `NaN`.

The ambiguous case is a single separator followed by exactly three digits. The locale decides: in English `1,234` is
1234 and `1.234` is 1.234; in Turkish `1.234` is 1234 and `1,234` is 1.234.

## Parameters

- `text` — anything; it is converted with `String()` (`null` and `undefined` count as empty).
- `loc` — the locale used for the ambiguous case. Default: March's current `locale()` (read without subscribing).

## Returns

A `number`, `null` for empty input, or `NaN` for text that is not a number.

## Example

```tsx
import { parseNumber } from "march/ui";

function Quantity(props: { onValue: (n: number) => void }) {
  let $error = "";
  const read = (e: Event) => {
    const n = parseNumber((e.target as HTMLInputElement).value);
    if (n === null) { $error = ""; return; }              // empty: nothing to report
    if (Number.isNaN(n)) { $error = "Not a number"; return; }
    $error = "";
    props.onValue(n);
  };
  return <label>
    Quantity <input on:change={read} inputmode="decimal" />
    <span class="error">{$error}</span>
  </label>;
}
```

## Common mistakes

- Treating `null` like `0`: an empty field is `null`; only the person's `0` is zero.
- Checking `if (!n)`: it rejects both `0` and `NaN`. Compare with `null` and `Number.isNaN` separately.
- Expecting `1.234` to always mean 1234: with one separator and three digits it follows the locale.
