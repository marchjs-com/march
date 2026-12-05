# WeekPicker

Pick a whole week. The field shows "Week 24 · Jun 8 – 14" and opens a Calendar whose rows are weeks: the row under the
pointer lights up as one band, a press on any of its days picks the week, and the week numbers run down a column
before the rows. The value is `"2026-W24"`: ISO 8601 when the week starts on Monday (the week holding the year's first
Thursday is week 1, as `<input type="week">`); where the week starts on Sunday, week 1 is the one holding 1 January.

```tsx
import { WeekPicker } from "march/time";

let $week = "2026-W24"
<Field label="Report week"><WeekPicker bind:value={$week} min="2026-W01" max="2026-W52" /></Field>
<WeekPicker bind:value={$week} inline firstDay={1} isDisabled={(w) => locked.has(w)} />
```

`weekOf(iso, firstDay, minDays)`, `parseWeek(value, firstDay, minDays)`, `weekValue(week)` and `isWeekValue(text)` are
exported for your own week math.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | `"YYYY-Www"` \| `null` | `null` | also `onChange` |
| `firstDay` | 0–6 | from the locale | 0 = Sunday; 1 = Monday gives ISO weeks |
| `minDays` | 1–7 | 4 with Monday, else 1 | days of the new year week 1 holds |
| `min`, `max` | `"YYYY-Www"` | — | weeks outside are disabled |
| `isDisabled` | `(value) => boolean` | — | blocks single weeks |
| `locale` | string | app locale | names, the date range, the first day |
| `now` | `() => ms \| Date` | `Date.now` | the month shown with no value and the current week's mark; tests pass a fixed date |
| `weekNumbers` | boolean | `true` | the week-number column |
| `inline` | boolean | `false` | the calendar alone, always shown |
| `placeholder` | string | "Choose week" | the field while empty |
| `labels` | `{ choose, placeholder, week(n), field(week, range, value), prevMonth, nextMonth }` | translated | every text |
| `icon` | icon · `false` | calendar | the field's icon |
| `calendar` | `Partial<CalendarProps>` | — | more for the Calendar: `renderDay`, `weekdays: false`, `prevIcon`, `nextIcon` |
| `onPick` | `(value) => void` | — | a week was picked |
| `name`, `id`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `class` | | | the props every control takes; with `name` a hidden input carries the value |

## Accessibility

The field is a button (`aria-haspopup="dialog"`, `aria-expanded`); ArrowDown opens it too. Inside is the Calendar's
`role="grid"` with its keys: arrows by day and week, PageUp / PageDown by month, Home / End, Enter or Space picks the
week of the focused day; the row holding the focused day is drawn as a band too. The chosen week's days are
`aria-selected` / in range, days of blocked weeks `aria-disabled`; the week numbers are decoration (`aria-hidden`), as
each day is named with its full date. Escape or a press outside closes the popup and returns focus to the field.

## Composed of

Calendar (the month grid with its PeriodNav, keys, min / max) and Popover (the panel); the field is shared with
MonthPicker (`../picker-field.ts`).
