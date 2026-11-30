`formatNumber` turns a number into the text shown inside an input: `1234.5` becomes `"1234.5"` in English and
`"1234,5"` in Turkish. It is the partner of `parseNumber`: the number inputs (`NumberInput`, `MoneyInput`,
`PercentInput`) format with one and read what the person typed with the other. It is made for editing, not for display.

## When to use

- Filling your own text field with a number the person will edit: use `formatNumber`.
- Reading the text back: `parseNumber` (it also accepts the other locale's separator).
- Showing a number in a table or a card, where `1,234.50` or `€1.234,50` reads best: use `Intl.NumberFormat` or the
  `format` helpers of the display components, or pass `grouping: true` here.

## How it works

It is a thin layer over `Intl.NumberFormat`:

- `null`, `undefined`, `NaN` and infinities give `""` (an empty field, never the text "NaN").
- Grouping separators are **off** by default (`1234567`, not `1,234,567`) because digit groups get in the way while
  typing and moving the caret.
- Trailing zeros are dropped unless you ask for them with `minDecimals`; up to 10 decimals are kept when `decimals` is
  not given.
- If the locale code is invalid, it falls back to `String(n)`.

## Parameters

- `n` — the number, or `null` / `undefined` for an empty field.
- `loc` — a locale such as `"tr"` or `"de-DE"`; omitted, the browser's default locale is used (not March's `locale()`:
  pass it when you want to follow the app's language).
- `options.decimals` — the most decimals to show (default 10).
- `options.minDecimals` — the fewest decimals (default 0); `formatNumber(5, "en", { minDecimals: 2 })` gives `"5.00"`.
  It is capped at `decimals`.
- `options.grouping` — `true` adds thousands separators (default false).

## Returns

A `string`; `""` when there is no finite number.

## Example

```tsx
import { formatNumber, parseNumber, TextInput } from "march/ui";
import { locale } from "march";

function PriceField(props: { value: number | null; onChange: (v: number | null) => void }) {
  // show the number in the app's language: 12.5 → "12,5" in Turkish
  const text = () => formatNumber(props.value, locale(), { decimals: 2 });
  return <TextInput
    value={text()}
    inputmode="decimal"
    on:change={(e: Event) => {
      const n = parseNumber((e.target as HTMLInputElement).value, locale());
      props.onChange(Number.isNaN(n) ? props.value : n); // keep the old value for garbage input
    }}
  />;
}
```

## Common mistakes

- Using the output as a number: it is text in the locale's format (`"1234,5"`). Convert it back with `parseNumber`.
- Passing `grouping: true` to a text field the person edits: the separators are typed over and the caret jumps.
- Forgetting `loc`: the field then follows the browser's language, not the language the app was switched to.
