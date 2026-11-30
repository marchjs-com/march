`currencyInfo(locale, currency)` tells you how a currency is written in a language: its short symbol, whether the symbol
goes before or after the number, and how many minor digits (decimals) the currency has. MoneyInput uses it to place its
symbol and choose its decimals; it is exported so your own money UI (a total line, a custom price field, a table
column) follows the same rules.

## When to use

- You build something that sits next to a MoneyInput and must match it: a "$" before a total, the right number of
  decimals in a summary.
- You need the minor digits of a currency before rounding (`JPY` has 0, `EUR` 2, `KWD` 3).
- To just *display* an amount, use the `money` pipe (`{$total | money("EUR")}`) or `Intl.NumberFormat`; they format the
  whole number for you.

## How it works

It formats the number `1` with `Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay:
"narrowSymbol" })`, finds the currency part and the integer part, and reads `maximumFractionDigits` from the resolved
options. "Narrow" means the shortest symbol: `$` rather than `US$`, `₺` rather than `TRY`. If Intl throws (a malformed
code such as `"EURO"`), it returns the code as the symbol, after the number, with 2 digits. Nothing is cached, so call it
in a computed value, not inside a tight loop.

## Parameters

- `loc` — a BCP 47 locale (`"en"`, `"de-DE"`, `"tr"`), or `undefined` for the runtime's default.
- `currency` — an ISO 4217 code (`"USD"`, `"EUR"`, `"TRY"`, `"JPY"`).

## Returns

`{ symbol, prefix, digits }`:

- `symbol` — the narrow symbol (`"$"`, `"€"`, `"₺"`), or the code when there is none.
- `prefix` — `true` when the symbol comes before the number in that locale (`$12.50`), `false` after (`12,50 €`).
- `digits` — the currency's minor digits (`2`, `0` for JPY, `3` for KWD).

## Example

```tsx
import { currencyInfo } from "march/ui";
import { locale } from "march";

function Total(props: { amount: number; currency: string }) {
  // symbol side and decimals follow the app locale and the currency
  const info = () => currencyInfo(locale(), props.currency);
  const number = () => props.amount.toLocaleString(locale(), { minimumFractionDigits: info().digits, maximumFractionDigits: info().digits });
  return <strong>{info().prefix ? `${info().symbol}${number()}` : `${number()} ${info().symbol}`}</strong>;
}
```

## Common mistakes

- Expecting the full display text: it returns parts only; the separators come from `Intl.NumberFormat` or the `money`
  pipe.
- Assuming 2 decimals everywhere: always read `digits`, or yen amounts get decimals they do not have.
