`DateRangePicker` picks a period: a start and an end date, as used by report filters, analytics dashboards and booking
searches. It shows a row of presets ("Today", "Last 7 days", "Last 30 days", "Last 90 days", "This month", "Custom");
one click on a preset sets the whole range, and "Custom" opens a pair of DatePickers for any start and end. The value is
`{ from, to }` with ISO date strings, where either end may be `null` (an open range), or `null` when nothing is chosen.

## When to use

- A period filter for data (reports, charts, logs): **DateRangePicker** with its presets.
- A from / to pair without presets (a trip, a contract): DateRangePicker with `presets={false}`.
- One single date: **DatePicker**. A month grid that shows a range you build yourself: **Calendar** with `rangeFrom` /
  `rangeTo`.

## How it works

The component runs once and returns a `<div role="group">` with two live parts:

- **Preset row.** A `Segmented` control lists the presets plus "Custom". Which button looks selected is computed from
  the value: if `{ from, to }` equals a preset's range, that preset; otherwise "Custom". Clicking a preset writes a
  copy of its range; clicking "Custom" only reveals the date pair and does not change the value.
- **Custom pair.** Two `DatePicker`s, shown when "Custom" is active or when there are no presets. Each edits one end and
  keeps the other. They keep each other in order: the "From" picker cannot go past the current end (`max` is the end
  date), the "To" picker cannot go before the start (`min` is the start date). `min` / `max` of the component bound the
  outer edges.
- `rangePresets(today)` builds the built-in presets; `today` (default: the real today) is their reference day and is
  live, which also makes tests and screenshots stable.

## Props

- `value` / `bind:value` — `{ from: IsoDate | null, to: IsoDate | null }` or `null` (default).
- `presets` — your own `RangePreset[]` (`{ id, label, range }`), or `false` for only the date pair. Default: the
  built-in list.
- `today` — reference day of the built-in presets. Default: today.
- `custom` — `false` removes the "Custom" button, so only presets can be chosen.
- `min`, `max` — earliest / latest date for the pair.
- `firstDay` — first day of the week in the pickers' calendars.
- `labels` — `{ range, custom, from, to }`: name of the preset row ("Date range"), the custom button ("Custom") and the
  two fields ("From", "To").
- `separator` — the mark between the two fields: `false` removes it, a node / text / `() => node` replaces the "–".
- `picker` — extra props for both DatePickers (`icon`, `labels`, `calendar`, `locale`, `placeholder`).
- `id`, `disabled`, `readonly`, `labelledby`, `class` — `id` goes to the preset row; `disabled` disables both rows;
  `readonly` reaches the preset row and both date fields.

## Events

`onChange(range)` with the whole `{ from, to }` after a preset click or a change of either date.

## Example

```tsx
import { DateRangePicker, rangePresets } from "march/ui";
import { Field, todayIso, addDays } from "march/forms";

function SalesFilter(props: { load: (from: string | null, to: string | null) => void }) {
  const today = todayIso();
  // the built-in presets plus "Yesterday", in the order we want
  const presets = [
    { id: "yesterday", label: "Yesterday", range: { from: addDays(today, -1), to: addDays(today, -1) } },
    ...rangePresets(today),
  ];
  let $range = presets[2]!.range; // "Last 7 days"
  return <Field label="Period" group>
    <DateRangePicker bind:value={$range} presets={presets} max={today}
      onChange={(r) => props.load(r?.from ?? null, r?.to ?? null)} />
  </Field>;
}
```

## Accessibility and keyboard

The wrapper is a `role="group"` named by its Field (use `<Field group>`). The presets are a radiogroup named "Date
range": Tab enters it, arrow keys move and select. The custom fields are named "From" and "To" and behave like any
DatePicker (typing, Alt+ArrowDown for the calendar). The separator is `aria-hidden`.

## Common mistakes

- Expecting "This month" to end on the last day of the month: it runs from the 1st to today.
- Reading `value.from` without a check: the value is `null` until something is chosen, and either end may be `null`.
- Expecting `readonly` to grey the pickers out: it locks the preset row and both date fields (the dates stay readable), while `disabled` disables everything.
- Building presets with `Date` objects: ranges are ISO strings (`addDays`, `todayIso` from `march/forms` help).
