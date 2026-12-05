# MonthPicker

Pick a month (`"2026-06"`) or, with `view="year"`, a year (`"2026"`). The field shows the choice in the locale ("June
2026") and opens a panel: the year between PeriodNav arrows over a 3 × 4 grid of the locale's month names. The year in
the header is a button that turns the grid into a decade of years, so a far year is two presses away. The grid slides
when the year changes (motion engine). `inline` shows the panel alone, without the field.

```tsx
import { MonthPicker } from "march/time";

let $month = "2026-06"
<Field label="Billing month"><MonthPicker bind:value={$month} min="2025-01" max="2027-12" /></Field>
<MonthPicker view="year" bind:value={$year} inline />
<MonthPicker bind:value={$month} isDisabled={(m) => closed.has(m)} monthFormat="long" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `"YYYY-MM"` (`"YYYY"` with `view="year"`) \| `null` | `null` | also `onChange` |
| `view` | `month` · `year` | `month` | `year` picks only a year from a decade grid |
| `min`, `max` | `"YYYY-MM"` or `"YYYY"` | — | months / years outside are disabled |
| `isDisabled` | `(value) => boolean` | — | blocks single months (or years) |
| `locale` | string | app locale | month names and year digits |
| `now` | `() => ms \| Date` | `Date.now` | the current month mark and the year shown with no value; tests pass a fixed date |
| `inline` | boolean | `false` | the panel alone, always shown |
| `monthFormat` | `short` · `long` · `numeric` | `short` | the names in the grid |
| `format` | `(value) => string` | "June 2026" | the field's text |
| `placeholder` | string | "Choose month" | the field while empty |
| `labels` | `{ choose, placeholder, previousYear, nextYear, previousYears, nextYears, pickYear }` | translated | every text |
| `icon` | icon · `false` | calendar | the field's icon |
| `prevIcon`, `nextIcon` | icon / node | chevrons | the header arrows |
| `renderCell` | `(value, name) => node` | the name | a cell's content (a dot under busy months, a total) |
| `onPick` | `(value) => void` | — | a month (or year) was picked |
| `motion` | `slide` · `fade` · `none` · `false` · `(grid, direction) => playback` | `slide` | how the grid moves on a year change |
| `name`, `id`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `class` | | | the props every control takes; with `name` a hidden input carries the value in a form |

## Accessibility

The field is a button (`aria-haspopup="dialog"`, `aria-expanded`) named by its Field label; ArrowDown opens it too. The
grid is a `role="grid"` labelled by the year (a polite live region) with one Tab stop: arrow keys move (mirrored in
RTL, and on into the previous / next year at the edges), Home / End go to the row's ends, PageUp / PageDown change the
year (with Shift ten years), Enter or Space picks. The current month is `aria-current="date"`, the chosen one
`aria-selected`, blocked ones `aria-disabled`; each cell is named "June 2026". Escape or a press outside closes the
popup and focus returns to the field. With reduced motion or `motion={false}` the grid changes without moving.

## Composed of

PeriodNav (the header arrows around the year), Button (the year button and the field), Popover (the panel). The field
is shared with WeekPicker (`../picker-field.ts`); the keys are `moveCursor` (march/behaviors/list-nav).
