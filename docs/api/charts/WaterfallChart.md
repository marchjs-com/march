`WaterfallChart` explains how one number turns into another, step by step. It starts at a value, floats each increase
and decrease from where the previous one ended, and lets subtotals and a final total stand on the axis. That is the
shape of a profit bridge (revenue to net profit), a cash flow by month, a budget variance or any "what changed between
A and B" story. Increases, decreases and totals have their own colours, dashed connectors link the bars, and every bar
carries its signed value.

## When to use

- A start and an end value explained by the changes in between: **WaterfallChart**.
- Values over time with no running total: **LineChart** or a bar chart.
- Parts of a whole at one moment: a bar chart, or **Treemap** for many parts.
- A single KPI with its change: **Stat**.

## How it works

The chart runs once; `data`, `start`, `totals` and the rest can be signals or getters, and bars glide when they change.

- **Rows are steps.** Each row of `data` is one column: `x` (default `"label"`) is its name and `y` (default `"value"`)
  its change, positive or negative. A positive step is drawn as an increase ("up"), a negative one as a decrease
  ("down"), starting where the running total was before it.
- **Start and end.** `start` adds a first column drawn from zero with that value (named `startLabel`, default "Start").
  `totals="end"` (or `true`) adds a last column with the final running total (named `totalLabel`, default "Total").
  Without `start` the running total begins at 0.
- **Subtotals.** A row whose `total` field is truthy (`total` is a key or getter, default `"total"`) is a subtotal:
  it shows the running total at that point and its own `y` is ignored.
- **Colours.** Increases take the theme's "good" chart colour, decreases the "bad" one and start, subtotal and total
  columns a neutral one. Override with `upColor`, `downColor` and `totalColor` (a theme token such as `"brand-blue"`, a
  `--custom-property`, or a CSS colour); `colors={[up, down, total]}` is the same in one prop.
- **Layout.** Bars are vertical by default; `horizontal` (or `orientation="horizontal"`) puts names on the y axis and
  runs bars to the right. `connectors` (default `true`) draws dashed lines from each bar's end to the next bar,
  `labels` writes the value on every bar (`true`, `false` or `(point) => string`), `grid` toggles grid lines, `yMin` and
  `yMax` fix the value axis ends.
- **Reference marks.** `marks` draws target lines (`{ y: 100000, label: "Goal" }`), bands (`{ y: [a, b] }`), an average of
  the running totals (`{ y: "average" }`) or a column mark (`{ x: "Q1" }`). Marks work in the vertical layout.
- **Point object.** `tooltip` and `onSelect` receive `{ label, kind, value, from, to, datum }`: `kind` is `"up"`,
  `"down"` or `"total"`, `value` is the step (or the running total for a total), `from` and `to` are the running total
  before and after, and `datum` is your row (`undefined` for the start and end columns the chart adds).

## Props

- `data`, `x`, `y`, `total` — the rows and how to read them.
- `start`, `startLabel`, `totals`, `totalLabel` — the added start and end columns.
- `connectors`, `labels`, `horizontal`, `orientation`, `grid`, `yMin`, `yMax`, `marks` — layout.
- `upColor`, `downColor`, `totalColor`, `colors` — colours.
- `format` — pipe name, `[pipe, ...args]` or function for axis, labels, tooltip and table (default `"number"`).
- `legend` — `true`, `"bottom"` or `"right"`: Increase / Decrease / Total items that hide and show that kind. Off by
  default.
- `tooltip` — `true` (default), `false` or `(point) => content`. `onSelect` — a column was clicked or Entered.
- `animate` — `true` (default; bars build one after another), `false`, an easing name, or an options object.
- `title`, `description`, `xLabel`, `yLabel`, `empty`, `width`, `height`, `class`, `export` — accessible name, data
  table headers (defaults "Step" and "Change"), no-data content, size and export buttons.

## Example

```tsx
import { WaterfallChart } from "march/charts";

const pnl = [
  { label: "Revenue", value: 120000 },
  { label: "Cost of sales", value: -45000 },
  { label: "Gross profit", total: true },
  { label: "Marketing", value: -18000 },
  { label: "Salaries", value: -40000 },
  { label: "Other income", value: 6000 },
];

export function ProfitBridge() {
  // the end total is added by the chart; the "Gross profit" row is a subtotal
  return <WaterfallChart data={pnl} totals="end" totalLabel="Net profit" format="compact"
    marks={[{ y: 30000, label: "Goal" }]} title="Profit bridge" />;
}
```

## Accessibility and keyboard

The SVG has a title and description; a hidden table lists each step, its change and the running total. Tab reaches the
chart, ← → move between columns, Enter or Space selects, Escape clears. The tooltip (change and running total) follows
the keyboard column, which gets a focus outline. Increase and decrease are also told by the sign of the label, not only
by colour. `animate={false}` and reduced motion draw the bars in place.

## Common mistakes

- Giving running totals as values: each row must be the change, not the total so far; the chart adds the totals itself.
- Marking a subtotal with a value and expecting it to count: a row whose `total` field is truthy ignores its `y`.
- Forgetting `start` when the story begins above zero: without it the first step floats from 0.
- Using `marks` with `horizontal`: reference marks are drawn in the vertical layout only.
