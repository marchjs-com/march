# LoanCalculator

What a loan costs over its term, as a planning sketch. The amount, the yearly rate, the term (a slider in months that
reads "10 years") and the repayment method (equal payments or equal principal) give the monthly payment, the total
repaid and the total interest. The figures glide to their new values as the inputs move, and a stacked bar chart shows
principal and interest per year. A short note says it is an estimate.

It is UI only: nothing is applied for, no money moves, and the wording never recommends a product. Show the real
figures of a lender next to it when you have them.

```tsx
import { LoanCalculator } from "march/calc";

<LoanCalculator currency="TRY" />
<LoanCalculator bind:amount={$amount} bind:rate={$rate} bind:months={$months} method="linear" chart={false} />
amortize(200000, 3.5, 120)   // { payment, lastPayment, total, interest, months: [{ month, payment, principal, interest, balance }] }
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `amount` | `number` | `200000` | `bind:amount` |
| `rate` | `number` (percent a year) | `3.5` | `bind:rate` |
| `months` | `number` | `120` | `bind:months` |
| `method` | `"annuity"` · `"linear"` | `"annuity"` | equal payments or equal principal; `bind:method` |
| `methods` | `boolean` | `true` | the method switch |
| `currency` | ISO 4217 | `"USD"` | |
| `minMonths` / `maxMonths` | `number` | `6` / `360` | the term slider's ends |
| `chart` | `boolean` | `true` | principal and interest per year |
| `note` | `string \| false` | a short estimate note | |
| `onSummary` | `(summary) => void` | | the figures changed |
| `labels` | `{ amount, rate, term, method, annuity, linear, payment, firstPayment, total, interest, principal, interestPart, chart, year(n), months(n), lastPayment(amount), note }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | figures glide, bars grow |
| `class` | | | |

`amortize(amount, yearlyRate, months, method)` is the same calculation without the UI (monthly compounding).

## Accessibility

Every input has a visible label; the term slider speaks "10 years". The figures are a polite live region, so a change
is read once it settles. The chart is BarChart: keyboard bars with their values and a data table.

## Composed of

MoneyInput, PercentInput (amount and rate), Slider (term), Segmented (method), StatTile (figures), BarChart (per year).
