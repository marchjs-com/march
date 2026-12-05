# BillSplitter

Who owes what of a shared bill. Type the bill, pick a tip (none, 10, 15, 20 % or your own steps), list the people
(an avatar and a name each) and split equally or by shares (two adults and a child: 2, 2, 1). Every person's part
glides to its new value, and the parts always add up to the total to the cent: leftover cents go to the largest
remainders. "Round up" rounds each part up to a whole unit and says how much extra that makes. A dinner with friends,
a shared flat, a trip.

It is UI only: it divides a number. Nothing is charged and no money moves.

```tsx
import { BillSplitter } from "march/calc";

<BillSplitter currency="TRY" total={840} tip={10} />
<BillSplitter bind:total={$bill} bind:people={$friends} mode="shares" roundUp />
splitAmount(100, [1, 1, 1])   // [33.34, 33.33, 33.33]
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `total` | `number` | `0` | the bill before the tip; `bind:total` |
| `tip` | `number` (percent) | `0` | `bind:tip` |
| `tips` | `number[]` | `[0, 10, 15, 20]` | the tip steps; `[]` hides the tip |
| `people` | `{ id, name, shares? }[]` | two people | `bind:people` |
| `mode` | `"equal"` · `"shares"` | `"equal"` | `bind:mode` |
| `roundUp` | `boolean` | `false` | every part up to a whole unit; `bind:roundUp` |
| `currency` | ISO 4217 | `"USD"` | minor units from the currency (JPY: none) |
| `editable` | `boolean` | `true` | names, shares, add and remove |
| `onSplit` | `({ subtotal, tip, total, parts, extra }) => void` | | |
| `labels` | `{ bill, tip, noTip, mode, equal, shares, roundUp, people, add, person(n), name(n), weight(name), remove(name), total(a), tipAmount(a), extra(a), owes(name, a) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | parts glide, people pop in |
| `class` | | | |

`splitAmount(total, weights, decimals)` is the same division without the UI.

## Accessibility

The bill is a labelled money field, the tip and the mode are named radio groups (Segmented), round up is a switch.
Each person's part is an `<output>` named with the whole sentence ("Ayşe pays ₺280.00"); the total line is a polite
live region. Name and share inputs say whose they are; the last person cannot be removed.

## Composed of

MoneyInput (bill), Segmented (tip, mode), Toggle (round up), Avatar, TextInput, NumberInput (people), IconButton
(remove), Button (add).
