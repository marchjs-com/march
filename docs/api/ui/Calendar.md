`Calendar` draws one month as a grid of day buttons and lets the person pick a day with the mouse or the keyboard. It
is always visible (no popup, no text field): use it inline on a booking page, in a sidebar filter, or inside your own
panel. Dates go in and come out as plain ISO strings (`"2026-03-14"`), never `Date` objects, and all day arithmetic
runs in UTC, so a daylight-saving change can never move a day. DatePicker and DateRangePicker use this same Calendar in
their popovers.

## When to use

- A date picked from a month that stays on screen (choose a delivery day, filter a list by day): **Calendar**.
- A date typed into a form field with a calendar that opens on demand: **DatePicker** (it wraps Calendar in a Popover).
- A start and an end date, or presets like "Last 7 days": **DateRangePicker**.
- A date together with a time of day: **DateTimeInput**.
- Events laid out on days and hours: the **Scheduler**, not a Calendar.

## How it works

The component runs once. It keeps one internal signal, the *focused day* (the day with the keyboard cursor), and
draws the month that contains it. At start the focused day is the current value, else `initial`, else today, pulled
inside `min` / `max` with `clampIso`.

- The six-week grid (always 42 days, so the height never jumps) is rebuilt only when the shown month, the locale or the
  first weekday changes. Moving the cursor or changing the value inside the same month only updates attributes:
  `tabindex`, `aria-selected`, `aria-disabled`, `aria-current` and the focus / range classes.
- Picking a day (click, Enter or Space) writes the value through `bind:value` / `setValue` / `onChange` and then calls
  `onPick(iso)`. A disabled day is never picked.
- When the value is changed from outside to a day in another month, the calendar turns to that month by itself.
- The month row above the grid is a **PeriodNav**: the month name in the middle (a polite live region, so screen
  readers hear "April 2026" when the month changes) and previous / next IconButtons. The focused day is clamped to
  `min` / `max`, so the buttons cannot leave the allowed months.
- Day cells in the previous and next month are shown dimmed (`m-cal-out`) and can still be picked.
- `m:color="brand-orange"` (or any colour token) colours the selection, the today ring and the range.

## Props

- `value` / `bind:value` — the picked day as `IsoDate` or `null` (default). A signal, a getter or a plain start value.
- `onChange(iso)` — called on every pick, like on any March control.
- `onPick(iso)` — called after a pick; DatePicker uses it to close its popover.
- `min`, `max` — ISO dates; days before / after are `aria-disabled` and cannot be picked. Live.
- `isDisabled(iso)` — return `true` for any other day that cannot be picked (holidays, full days). A signal read inside
  it updates the days.
- `disabled`, `readonly` — no day can be picked; the months can still be browsed.
- `firstDay` — first column: `0` Sunday … `6` Saturday. Default: from the locale (Monday when the browser has no week
  data).
- `locale` — language of the month and weekday names. Default: the app locale (`march/i18n`).
- `initial` — the month shown while there is no value. Default: today.
- `rangeFrom`, `rangeTo` — highlight a range: both ends get `aria-selected`, the days between get `m-cal-range`.
- `autoFocus` — focus the current day right after mounting (used by DatePicker's popover).
- `onEscape()` — called when Escape is pressed in the grid (only then is Escape handled).
- `labels` — `{ prevMonth, nextMonth }`: names of the month buttons (default "Previous month" / "Next month").
- `nav` — `false` removes both month buttons; PageUp / PageDown still change the month.
- `prevIcon`, `nextIcon` — content of the month buttons instead of the chevrons (node, text or `() => node`).
- `weekdays` — `false` removes the row of weekday names.
- `renderDay(iso, day)` — content of a day cell instead of the number (a dot under busy days, a price).
- `class` — extra classes on the root `.m-cal`.

## Events

`onPick`, `onChange` and `onEscape` above. The grid has no other events of its own.

## Example

```tsx
import { Calendar } from "march/ui";
import { todayIso } from "march/forms";

function DeliveryDay(props: { full: Set<string> }) {
  let $day: string | null = null;
  return <section>
    <Calendar
      bind:value={$day}
      min={todayIso()}
      // full days and Sundays cannot be picked
      isDisabled={(iso) => props.full.has(iso) || new Date(iso).getUTCDay() === 0}
      // a dot under days that are almost full
      renderDay={(iso, d) => props.full.has(iso) ? <span class="busy">{d}</span> : String(d)}
      m:color="brand-green"
    />
    <p>{$day ? `Delivery on ${$day}` : "Pick a day"}</p>
  </section>;
}
```

## Accessibility and keyboard

The grid is `role="grid"`, labelled by the month title. Only one day is in the Tab order (roving `tabindex`), so Tab
enters and leaves the grid in one step. Keys: ← → one day (mirrored in right-to-left pages), ↑ ↓ one week, Home / End
start / end of the week, PageUp / PageDown one month, Shift+PageUp / PageDown one year, Enter or Space picks, Escape
calls `onEscape`. Each day button has a full spoken name ("Saturday March 14, 2026"); today is
`aria-current="date"`, picked days `aria-selected`, unavailable days `aria-disabled`.

## Common mistakes

- Passing a `Date` object: the value must be an ISO string. Convert with `date.toISOString().slice(0, 10)` (careful: that
  is the UTC day) or build `"YYYY-MM-DD"` yourself.
- Expecting `renderDay` to redraw when the data it shows changes: the day cells are redrawn when the month changes or
  when you pass a different `renderDay` function, not when a signal read inside it changes. Pass a new function (or draw
  the Calendar again) when that data changes.
- Expecting `disabled` / `readonly` to freeze the month: they only stop picking (`aria-disabled` / `aria-readonly` on
  the grid); the person can still browse months.
- Expecting `rangeFrom` / `rangeTo` to build a range on click: they only highlight. DateRangePicker builds ranges.
