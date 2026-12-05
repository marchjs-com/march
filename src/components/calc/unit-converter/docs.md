# UnitConverter

An amount in one unit and its value in another. Both units are picked with UnitPicker (search by symbol or name,
metric and imperial side by side), the dimension with chips (length, mass, temperature, volume, speed, area, data).
The round swap button turns the pair around, the result glides to its new value, and under it the amount is shown in
every unit of the dimension: pressing a row makes it the target. Conversions use UnitPicker's exact factors
(`convert`), temperatures by formula. A recipe page, a travel app, a science worksheet, a storage calculator.

```tsx
import { UnitConverter } from "march/calc";

<UnitConverter />
<UnitConverter bind:value={$amount} dimension="temperature" from="degC" to="degF" table={false} />
<UnitConverter dimensions={["mass", "volume"]} system="metric" precision={4} onConvert={(c) => save(c)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `number` | `1` | the amount; `bind:value` |
| `dimension` | `length` `mass` `temperature` `volume` `speed` `area` `data` | `length` | `bind:dimension` |
| `from` / `to` | unit id (`"km"`, `"degF"`) | the locale's base unit and its counterpart | `bind:from`, `bind:to` |
| `dimensions` | dimension list | all seven | one dimension hides the chips |
| `system` | `both` `auto` `metric` `imperial` | `both` | units in the pickers and the table |
| `units` | `Unit[]` | `UNITS` | your own units (UnitPicker's shape) |
| `precision` | `number` | `6` | significant digits of the result |
| `table` | `boolean` | `true` | the amount in every unit |
| `onConvert` | `({ value, from, to, result }) => void` | | every new conversion |
| `labels` | `{ amount, from, to, swap, dimension, table, result(a, from, r, to) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the result glides, the swap icon turns |
| `class` | | | |

Also exported: `formatMeasure(value, digits, locale)`: significant digits, scientific notation for very large or small
values.

## Accessibility

The amount is a named number field, both unit pickers are named ("From unit", "To unit") and the result is an
`<output>` read politely with its whole sentence ("5 mi = 8.04672 km"). Every table row is a button; the target row is
marked active. The swap button is named; the dimension chips are a radio group.

## Composed of

NumberInput (amount), UnitPicker (both units), IconButton (swap), ChoicePicker (dimension), ListRow (table rows).
