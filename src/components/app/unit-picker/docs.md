# UnitPicker

Pick a unit of measure — length, mass, temperature, volume, speed, area, data — by its symbol or its name ("km",
"Kilometre"), metric and imperial side by side or one of them (the locale's own system first: imperial in the United
States, Liberia and Myanmar, metric elsewhere). Each row tells what the unit is in the other system ("1 mi ≈ 1.61 km"),
and with an `amount` the button tells it converted ("5 mi ≈ 8.05 km"). A button that opens a Popover with a search
field and the list, or the list inline; the symbol on the button rolls to the new one.

**CurrencyPicker** is the same picker for currencies: names and symbols come from `Intl` in the page's language (no
table ships), recent picks sit on top, and an `amount` is shown formatted in the picked currency.

```tsx
<UnitPicker bind:value={$unit} dimension="length" amount={$distance} />
<UnitPicker bind:value={$unit} dimension={["mass", "volume"]} system="auto" view="inline" />
<CurrencyPicker bind:value={$currency} amount={$price} currencies={["TRY", "EUR", "USD", "GBP"]} />
convert(1, "mi", "km")   // 1.609344 (exact factors; temperatures by formula)
```

## Props

UnitPicker:

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `setValue` | unit id | `null` | `bind:value` ("km", "lb", "degF") |
| `dimension` | dimension / dimensions | all seven | `length` `mass` `temperature` `volume` `speed` `area` `data` |
| `system` | `both` `auto` `metric` `imperial` | `both` | `auto`: the locale's own only |
| `systemSwitch` | boolean | on when both systems are offered | the Metric / Imperial switch over the list |
| `amount` | number / accessor | — | the button tells it in the other system |
| `conversions` | boolean | `true` | each row shows the unit in the other system |
| `units` | `Unit[]` | `UNITS` (47 units) | your own units `{ id, dimension, system, symbol, name, factor \| to/from }` |
| `onPick` | `(unit) => void` | — | |

CurrencyPicker:

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `setValue` | ISO 4217 code | `null` | `bind:value` ("TRY") |
| `currencies` | codes | 36 widely used | |
| `recent` | number | `3` | recent picks on top; `0`: none, nothing is remembered |
| `amount` | number / accessor | — | shown formatted in the picked currency |
| `onPick` | `({ code, name, symbol }) => void` | — | |

Both:

| Prop | Type | Default | |
|---|---|---|---|
| `view` | `button` `inline` | `button` | |
| `search` | `true` `false` `"auto"` | `"auto"` (from 9 entries) | the search field |
| `closeOnPick` | boolean | `true` | |
| `placement` | placement | `bottom-start` | |
| `size` | `sm` `md` `lg` | `md` | |
| `motion` | `true` `"scale"` `"fade"` `"rise"` `false` | `true` | the popover entrance and the rolling symbol |
| `labels` | `{ title, search, empty, choose, recent, all, metric, imperial, both, system, button(name) }` | translated | every text |
| `open` / `onOpenChange` | boolean / `(open) => void` | — | |
| `disabled` / `readonly` / `id` / `aria-label` | | | as every form control |
| `class` | class | — | |

Also exported: `UNITS`, `UNIT_DIMENSIONS`, `convert(value, from, to)`, `counterpart(unit)`, `localeSystem(locale)`,
`unitOf(id)`, `unitName(unit)`, `dimensionName(dimension)`, `currencyInfo(code, locale)`, `DEFAULT_CURRENCIES`.

## Accessibility

The button is named "Unit: Kilometre" ("Currency: Euro") and opens a dialog named by the picker's title; the search
field is a combobox that drives the list (↑ ↓ move, Enter picks, Esc closes and returns the focus to the button). The
list is a radio group: the picked unit is checked, each row says its name, the conversion line is its description, the
symbol tile is decorative. The system switch is a radio group of its own. Inline, the list is a group named by the
picker's title. Symbols keep their direction in right-to-left text (`unicode-bidi: isolate`).

## Motion

On the motion engine (`play`): the popover scales in (Popover), the symbol on the button rolls up to the new one after
a pick. `motion={false}` or reduced motion keep both still; `"fade"` / `"rise"` change the entrance.

## Composed of

Button, Popover, SearchBox, OptionList, Segmented
