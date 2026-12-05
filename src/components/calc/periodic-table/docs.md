# PeriodicTable

The 118 elements on their 18-column grid, with the lanthanide and actinide rows below. Each cell is a button with the
atomic number, symbol, name and mass, coloured by category (alkali metals, noble gases…), block (s p d f) or state at
room temperature. Category chips and a search box (name in the page's language or in English, symbol, number) dim
what does not match; `highlight` marks the elements of a lesson. Choosing a cell opens its card beside the table: a big
symbol, the name and the facts (number, mass, category, state, group, period, block). The cells wave in on first show.
Chemistry lessons, a quiz, a science museum kiosk.

```tsx
import { PeriodicTable } from "march/calc";

<PeriodicTable bind:selected={$z} />
<PeriodicTable colorBy="block" compact legend={false} />
<PeriodicTable highlight={[1, 6, 7, 8, 15, 16]} detail={false} onSelect={(el) => ask(el)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `selected` | atomic number · `null` | `null` | `bind:selected` |
| `onSelect` | `(element) => void` | | a cell was chosen |
| `colorBy` | `"category"` · `"block"` · `"state"` | `"category"` | |
| `legend` | `boolean` | `true` | category chips (with `colorBy="category"`); a pressed chip dims the rest |
| `search` | `boolean` | `true` | name, symbol or number |
| `highlight` | numbers · `(element) => boolean` | | the rest dims |
| `compact` | `boolean` | | symbols only, smaller cells |
| `detail` | `boolean` | `true` | the chosen element's card |
| `labels` | `{ label, search, legend, close, number, mass, category, group, period, block, state, series(range) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | cells wave in, the card pops |
| `class` | | | |

Also exported: `elements()` (every `{ number, symbol, name, mass, category, group, period, block, state, row, col }`),
`placeOf(z)`, `categoryName`, `stateName`, `ELEMENT_CATEGORIES`. Element names are English in the data and translated
where shown (Turkish built in).

Class hooks: `m-ptable`, `m-ptable-cell` (`is-<category>`, `is-block-<b>`, `is-state-<s>`, `is-selected`, `is-dim`),
`m-ptable-card`; the colour of a cell is `--m-pt-c`.

## Accessibility

The table is a named group of buttons; each is named "26 Iron (Fe)" and is a pressed toggle when chosen. One cell is in
the Tab order; the arrow keys move to the nearest cell in that direction on the grid (left and right swap in RTL),
Home / End go to the ends of a row. Dimmed cells stay reachable. Colour is never the only sign: the card and the
legend name the category. The card is a named region with a close button.

## Composed of

SearchBox (search), Chip (legend), KeyValue (the facts), IconButton (close).
