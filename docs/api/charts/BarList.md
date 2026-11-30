`BarList` is a ranked list where each row has a label, a value and a bar drawn behind them: top pages, countries by
visitors, best-selling products, most played songs. There are no axes to read: the bar length shows the size, the
number on the right gives the exact value. Rows are sorted largest first, can be cut to the first N, and become buttons
when you want people to open an item. It is lighter than a chart and stays readable on a phone.

## When to use

- A "top N" with labels and values, read top to bottom: **BarList**.
- Several series per category, negative values or an axis: **BarChart**.
- Progress of separate tasks toward 100 %: a BarList with `sort={false}` and `max={100}`, or **Progress** per task.
- A single figure: **StatTile** / **Stat**.

## How it works

`BarList` runs once and renders a `role="list"` of rows. Each row is a list item holding either a `<div>` or, with
`onSelect`, a `<button>`; inside it an SVG bar (`aria-hidden`), the label (an `OverflowText` that scrolls when it does
not fit) and the formatted value.

- **Items:** from `data` each row becomes `{ key, label, value, datum, index }`, where `label` comes from `x` (default
  `"label"`) and `value` from `y` (default `"value"`; with a list, the first). Values that cannot be read as a number count as 0.
  The row's key is its label; a repeated label gets a distinct key (the label plus its occurrence number), so two "A" rows stay two rows.
- **Order and cut:** sorted by value, largest first, unless `sort={false}`; then cut to `limit` rows.
- **Bar length:** `value / max × 100 %`, where `max` defaults to the largest value shown. Negative values draw no bar.
- **Live data:** `data`, `sort`, `limit`, `max`, `format` and `color` may be signals or accessors. On a change, widths
  morph to the new values and rows whose rank changed glide to their new place (FLIP); rows that leave (removed or cut
  by `limit`) shrink and fade, then go. A leaving row is hidden from screen readers and takes no clicks.
- **Motion** runs on the motion engine: `animate={false}` or reduced motion jumps; global speed and pause apply.

## Props

- `data` — rows: an array, signal or function returning one.
- `x` — the row label: a key or getter. Default `"label"`.
- `y` — the row value: a key or getter (with a list, the first is used). Default `"value"`.
- `format` — value format: a pipe name (`"compact"`, `"percent"`), `[pipe, ...args]` or a function. Default
  `"number"`.
- `sort` — largest first. Default `true`.
- `limit` — show only the first N rows (after sorting).
- `max` — the value of a full bar. Default: the largest value shown.
- `color` — palette slot of the bars (0-based). Default 0. `colors` — CSS colours; the first one is used.
- `title` — accessible name of the list (`aria-label`).
- `empty` — shown when there are no rows. Default "No data" (translated into the page's language).
- `animate` — `true` (default spring), `false`, an easing name or `{ duration, easing, stagger, delay, enter, update,
  exit }`; `stagger` grows the bars one after another.
- `class` — extra classes on the root.

## Events

`onSelect(item)` — makes every row a button; called with `{ key, label, value, datum, index, rank }` of the clicked
row. `rank` is its 1-based place in the shown list, `index` its position in `data`, `datum` your row.

## Example

```tsx
import { BarList } from "march/charts";

type Country = { name: string; visitors: number; code: string };

function TopCountries(props: { rows: Country[]; open: (code: string) => void }) {
  let $all = false;
  return <section>
    <BarList
      data={props.rows}
      x="name"
      y="visitors"
      limit={$all ? undefined : 5}     // rows beyond the fifth shrink away when collapsing
      format="compact"
      color={2}
      title="Visitors by country"
      animate={{ stagger: 40 }}
      onSelect={(r) => props.open((r.datum as Country).code)}
    />
    <button on:click={() => { $all = !$all; }}>{$all ? "Show top 5" : "Show all"}</button>
  </section>;
}

// progress of fixed tasks: keep the order, a full bar is 100
<BarList data={tasks} sort={false} max={100} format={(v) => `${v}%`} />
```

## Accessibility and keyboard

The list is a `role="list"` named by `title`; each row is a `listitem` whose text is the label and the formatted
value, so the bar (decoration) is never needed to read it. With `onSelect` each row is a real `<button>`: Tab reaches
it, Enter and Space activate it, and it shows a focus ring. Long labels scroll into view on hover and focus, and stop
under reduced motion.

## Common mistakes

- Two rows with the same label look alike to the reader: every row has its own key and `rank`, so selecting and animation
  work, but the labels read as duplicates. Make them unique (`"Paris (FR)"`) when people must tell them apart.
- Expecting several series: only the first `y` is used. Use a BarChart for grouped values.
- Setting `max` lower than some values: those bars are all simply full and no longer show the difference. Leave
  `max` unset or use the real maximum.
- Mutating `data` in place: assign a new array so rows re-rank and glide.
- Passing a theme token to `color`: it is a palette slot number; use `colors` for a CSS colour.
