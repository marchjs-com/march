`Heatmap` draws a grid of small squares whose colour says how big a number is: a darker square is a bigger value. It has
two forms. The plain grid puts one category on each axis (weekday × hour, product × region), and each square is a
cell of that table. The calendar form lays out one value per day as weeks and weekdays, like the contribution graph of a
code host: activity, sales, workouts, or errors per day over the last weeks or a whole year. Patterns jump out (the busy
hours, the quiet weekends) that are hard to see in a table of numbers.

## When to use

- A number for each pair of two categories, or for each day: **Heatmap**.
- Values over a map: **ChoroplethMap**.
- A trend over time for one series: a line chart or **Sparkline**; the distribution of values: **BoxPlot**.
- Few cells where exact numbers matter: a table.

## How it works

`Heatmap` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Grid mode (default).** `data` is a list of rows; `x` (default key `"x"`) is the column, `y` (`"y"`) the row, `value`
  (`"value"`) the number. Several rows for the same cell are summed. Columns and rows come in the order of first
  appearance unless you give `xDomain` / `yDomain`, which fix their order and also add the empty cells that the data
  lacks. Cells without data are drawn at level 0.
- **Calendar mode** (`calendar`). `x` must be a date (a `Date`, an ISO string or a timestamp); one cell per day, values
  of the same day are added up. Columns are weeks, rows are days of the week starting with `firstDay` (0 = Sunday …
  6 = Saturday; default the locale's). `calendar` alone shows the last 12 weeks ending at `to` (or at the latest date in the
  data, or today); `calendar={{ weeks: 26 }}` changes the count; `from` and `to` choose an exact range, for
  example a full year, and days outside it stay empty. Days without data have value 0.
  Month names go over the weeks (`months`) and weekday names beside the rows (`dayLabels`: `true` for Mon, Wed, Fri,
  `"all"`, or `false`); both follow the locale.
- **Levels.** A value is mapped to one of `levels` steps (default 5): level 0 is empty or ≤ 0, the others share the range
  up to `max` (default the largest value) equally; see `heatLevel`. Colours come from the theme (the accent in
  increasing strength); only the first five steps have distinct colours.
- **Level legend.** A "Less ▢▢▢▢▢ More" scale under the grid (`levelLegend`; on by default in calendar mode;
  `{ less, more }` changes the words). There is no series legend, so `legend` is not available.
- **Cell look.** `cellSize` (px; default: the cells fit the width, at most 30), `gap` (default 2, 1 for tiny cells),
  `radius` (default 2; half the size gives dots). `cell` is an older way to set the pitch. Height follows the grid unless `height` is set.
- **Motion.** Cells pop in when first drawn (give a `stagger` for a diagonal wave), swell and fade to the new tone when
  a value changes, glide when the calendar moves a week, and shrink away when they leave (`animate`).

## Props

- `data`, `x`, `y`, `value`, `xDomain`, `yDomain` — the data (above).
- `calendar`, `from`, `to`, `end` (older name of `to`), `firstDay`, `months`, `dayLabels` — the calendar.
- `levels`, `max`, `levelLegend` — the colour steps.
- `cellSize`, `gap`, `radius`, `cell` — the cells.
- `xFormat` — format of the column labels; in calendar mode, of the date in the tooltip (default a long date).
  `yFormat` — row labels. `format` — cell values in tooltip and table.
- `valueLabel` — label of the value row in the tooltip (default "Value").
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — shared chart props.

## Events

- `onSelect(point)` — click on a cell, or Enter / Space on the active one. `point` is `{ index, x, y, value, label,
  datum }`: `x` is the column label (the `Date` in calendar mode), `y` the row label, `value` the number (`null`
  without data) and `datum` the cell `{ key, xi, yi, value, label, date? }`.

## Example

```tsx
import { If } from "march";
import { Heatmap } from "march/charts";

function Activity() {
  let $mode: "grid" | "calendar" = "calendar";
  // One row per day
  const days = Array.from({ length: 60 }, (_, i) => ({
    date: new Date(2025, 0, 1 + i), commits: (i * 7) % 11,
  }));
  // One row per weekday and hour
  const visits = [
    { day: "Mon", hour: "09", n: 40 }, { day: "Mon", hour: "10", n: 55 },
    { day: "Tue", hour: "09", n: 12 }, { day: "Tue", hour: "10", n: 61 },
  ];
  return (
    <div>
      <button on:click={() => ($mode = $mode === "grid" ? "calendar" : "grid")}>Switch view</button>
      <If when={$mode === "calendar"}>
        <Heatmap data={days} x="date" value="commits" calendar={{ weeks: 12 }} title="Commits per day"
          onSelect={(p) => console.log(p.x, p.value)} />
        <Else>
          <Heatmap data={visits} x="hour" y="day" value="n" xDomain={["09", "10", "11"]} yDomain={["Mon", "Tue", "Wed"]}
            title="Visits by weekday and hour" />
        </Else>
      </If>
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. In grid mode the arrow keys move to the
neighbouring cell; in calendar mode Up / Down move one day and Left / Right one week. Home / End jump to the first / last
cell, Enter or Space selects, Escape hides the tooltip. A hidden table repeats all values, one row per heatmap row. The
colour alone carries the value, so give `format` and keep the tooltip on.

## Common mistakes

- Passing dates as `x` without `calendar`: each distinct date becomes its own column.
- Forgetting `xDomain` / `yDomain` for ordered categories: the order is the data's, so "Sun" may come first.
- Using levels as a precise scale: one colour step covers a wide range; read exact values from the tooltip.
- Giving `levels` above 5 and expecting more colours: the theme defines five tones.
