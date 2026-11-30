`MoneyInput` is `NumberInput` preset for an amount of money in one currency. Give it an ISO 4217 code (`"EUR"`,
`"TRY"`, `"JPY"`) and it puts the currency's symbol on the side the locale writes it (`$12.50` in English, `12,50 €` in
German), allows exactly as many decimals as the currency has (2 for most, 0 for the yen), always shows them, and groups
thousands. The value is a plain `number` in the currency's main unit: `12.5` means twelve euros fifty, not cents.

## When to use

- A price, a budget, a salary, a transfer amount in a known currency: **MoneyInput**.
- A number with a unit that is not money (`kg`, `m²`): **NumberInput** with `suffix`.
- A rate or a discount: **PercentInput**.
- Showing (not editing) an amount: format it with the `money` pipe (`{$price | money("EUR")}`) instead of a read-only
  field.

## How it works

`MoneyInput(props)` reads `currencyInfo(locale, currency)` in a computed value (so it follows a locale or currency
change) and calls `NumberInput` with these live overrides:

- `decimals` — `props.decimals`, else the currency's minor digits (`2` for EUR / USD / TRY, `0` for JPY / KRW).
- `minDecimals` — `props.minDecimals`, else the same number as `decimals`, so `3` is shown as `3.00` once the field is
  left.
- `grouping` — `props.grouping`, else `true` (`1,250.00`).
- `prefix` / `suffix` — yours when you pass them, else the currency's narrow symbol (`$`, `€`, `₺`) on the side the
  locale puts it; the other side is empty.

Typing, `min` / `max`, arrow steps and the rest are NumberInput's: the locale's separators, either `,` or `.` as the
decimal point, refusal of a digit past the currency's decimals.

## Props

All props of **NumberInput**, plus:

- `currency` — ISO 4217 code. Default `"USD"`. A code Intl rejects (not three letters) falls back to the code itself
  as a suffix with 2 decimals.
- `locale` — decides the symbol's side and the separators. Default: the app locale.
- `decimals` — override the currency's digits (for example `0` for whole-euro budgets).
- `grouping` — `false` turns the thousands separators off.
- `min`, `max`, `step` — as NumberInput, in currency units. Use `min={0}` to forbid negative amounts.

## Example

```tsx
import { MoneyInput } from "march/ui";
import { Field } from "march/forms";

function PriceEditor(props: { currency: string }) {
  let $price: number | null = 19.9;
  let $budget: number | null = null;
  return <>
    <Field label="Price">
      {/* symbol and decimals follow the currency; never negative */}
      <MoneyInput bind:value={$price} currency={props.currency} min={0} />
    </Field>
    <Field label="Yearly budget" help="Whole euros">
      <MoneyInput bind:value={$budget} currency="EUR" decimals={0} max={1_000_000} />
    </Field>
  </>;
}
```

## Accessibility and keyboard

As NumberInput: a text input labelled by its Field, `inputmode="decimal"` (or `numeric` with 0 decimals and a
non-negative `min`), `aria-invalid` while the text is invalid, ArrowUp / ArrowDown to step by `step`. The symbol is
plain text in the frame next to the input, so screen readers read it with the field.

## Common mistakes

- Storing cents: the value is in main units (`12.5`). Multiply by 100 yourself if your API wants integer cents, and
  round (`Math.round($price * 100)`).
- Passing your own `prefix` / `suffix` and also expecting the currency symbol: yours replace the symbol on that side;
  the symbol is not added next to them.
- Changing `currency` and expecting the number to be converted: only the symbol and the decimals change.
- Setting `minDecimals` above `decimals`: typing stops at `decimals`, so the extra padding makes no sense. Keep
  `minDecimals` at or below `decimals`.
