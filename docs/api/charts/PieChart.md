`PieChart` shows how a whole is divided: each row of data becomes a slice whose angle is its share of the total. Turn
it into a donut with `donut` and the hole shows the total (or any content you give), which is handy for a "total
revenue" figure inside the chart. Slices open when the chart appears, turn smoothly to new angles when data changes,
and can be hidden from the legend. Hovering or focusing a slice pops it out and shows its share and value.

## When to use

- A few parts (up to about six) that make up a whole and whose shares you want to compare roughly: **PieChart**.
- A single percentage: **ProgressRing**; a metric against a target: **BulletChart**.
- Many categories or exact comparisons: a bar chart is easier to read, because lengths are easier to compare than angles.
- Hierarchical shares: a treemap or a sunburst, not a pie.

## How it works

`PieChart` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Data.** `data` has one row per slice. `x` reads the slice's label (default key `"label"`), `y` its value (default
  `"value"`; if you pass a list of fields only the first is used). Negative or non-numeric values count as 0. The label is the slice's identity:
  slices are matched by label when data changes, so keep labels unique.
- **Angles.** A slice's angle is its value divided by the sum of all *shown* slices. Slices start at 12 o'clock and
  run clockwise in the data order. `padAngle` (radians, default 0.01 when there are two or more slices) leaves a small
  gap between slices.
- **Donut.** `donut={true}` cuts a hole of 60 % of the radius; a number from 0 to 0.95 sets the ratio. In a donut, the
  hole shows `center` or, by default, the formatted total of the shown slices.
- **Labels on slices.** `labels="percent"` (or `true`), `"value"` or `"label"` writes text on the slices; the default is none.
  A slice thinner than about 18° (0.32 rad) stays bare so that text never overflows.
- **Legend.** One toggle per row (unless `legend={false}`); a single slice gets no legend unless you ask with `legend`. Hiding a slice removes it and the other slices grow to fill the
  circle; the total in the donut hole and every share are recomputed.
- **Highlight.** The slice under the pointer or the keyboard focus moves outward by `pop` px (default 6; 0 keeps it in place).
- **Motion.** Slices open from their start edge, one after another if you give a `stagger`; they turn to new angles on
  data changes and close when they leave (`animate`).
- **Size.** Width fills the container (320 px until measured); height defaults to 240. The circle is as large as fits.

## Props

- `data`, `x`, `y` — the data. `format` — value format for tooltip, centre and table (default `"number"`).
- `donut`, `padAngle`, `center`, `labels`, `pop` — look.
- `xLabel` / `yLabel` — headers of the label and value columns in the hidden table (defaults "Label" and "Value", translated).
- `tooltip` — `true` (default: the percentage and the value), `false` or `(point) => content`.
- `legend`, `colors` (one colour per slice in data order), `animate`, `title`, `description`, `empty`, `class`, `width`,
  `height`, `export` — shared chart props.

## Events

- `onSelect(point)` — click on a slice, or Enter / Space on the focused one. `point` is
  `{ index, datum, label, x, y, value, share }`: `index` is the row's position in `data`, `share` a fraction (0..1) of
  the shown total. `x` is the label and `y` the value (kept for the other charts' shape).

## Example

```tsx
import { PieChart } from "march/charts";

function Revenue() {
  let $selected = "";
  const sources = [
    { channel: "Direct", amount: 4200 },
    { channel: "Search", amount: 3100 },
    { channel: "Social", amount: 1800 },
    { channel: "Email", amount: 900 },
  ];
  return (
    <div>
      <PieChart
        data={sources} x="channel" y="amount" donut labels="percent" height={260}
        format={["money", "USD", 0]} center="Revenue"
        onSelect={(p) => ($selected = `${p.label}: ${Math.round(p.share * 100)}%`)}
        title="Revenue by channel"
      />
      <p>{$selected}</p>
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home / End and PageUp / PageDown move
between slices (the tooltip follows), Enter or Space selects, Escape hides the tooltip. The legend items are real
buttons with `aria-pressed`. A hidden table lists each row's label and value. Because colour alone separates slices,
turn on `labels` or keep the legend visible.

## Common mistakes

- Putting dozens of rows in one pie: small slices become unreadable; group the tail into "Other".
- Negative values to mean "subtract": they count as 0, a pie cannot show them.
- Duplicate labels: slices are matched by label, so two rows with the same label collide when the data changes.
- Expecting the donut centre to show the total of all rows: it shows the total of the *shown* slices.
