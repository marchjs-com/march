`FunnelChart` shows a process in which people (or orders, leads, requests) are lost step by step: visited the site,
signed up, added to cart, paid. Each stage is a shape whose width is its value, stacked in order, so the narrowing is
visible at a glance. Between stages it writes the conversion ("45.0% of the previous stage made it") and the number lost, and
inside each stage its value and its share of the first stage. Use it when the order of the stages matters and each
stage is a subset of the one before.

## When to use

- Ordered stages where each is (roughly) a subset of the previous: **FunnelChart**.
- A flow that splits and merges across several steps: **SankeyChart**.
- Parts of a whole with no order: **PieChart**; plain comparison of independent totals: a bar chart.
- One value against a goal: **BulletChart** or **ProgressRing**.

## How it works

`FunnelChart` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Data.** `data` has one row per stage, in flow order (top stage first). `x` reads the stage name (default key
  `"label"`), `y` the number (default `"value"`). Negative or non-numeric values count as 0. Stage names are the keys,
  so keep them unique.
- **What is computed.** For every shown stage: `share` = its value / the first shown stage's value; `conversion` = its
  value / the previous stage's value (none for the first); `dropoff` = previous − value. If you hide a stage in the legend, the stages are
  recomputed without it, so the shares and conversions are measured against what is left.
- **Shapes.** `shape="funnel"` (default) draws smooth trapezoids whose lower edge narrows to the next stage's width;
  `"bars"` draws centred bars (with a faint ghost of the previous stage behind each, showing what was lost);
  `"pyramid"` draws a triangle split into slices by value, the first stage at the base, each slice thick in proportion to
  its value (with a minimum so small stages still hold their text).
- **Direction.** `orientation="vertical"` (default) stacks top to bottom with names on the left and conversions on the right;
  `"horizontal"` goes left to right with names above and conversions below. `gap` is the space between stages in px (default 6).
- **Texts.** Inside a stage: the value and the share, joined by a dot (`showValue`, `showShare`). Between stages: the
  conversion with an arrow and the lost count (`showConversion`, `dropoff`). `names` shows the stage names. `label` replaces the text
  inside a stage: `label={(p) => ...}` returns a string (empty hides it).
- **Colour.** Without options every stage takes a colour of the palette. `color="primary"` (a theme token or CSS colour)
  uses one hue that fades stage by stage (100 % down to about 42 %). `colors` gives a colour per stage (by its row
  number) and wins over `color`.
- **Motion.** The first draw pours the stages in one after another (a 90 ms stagger); data changes morph the widths;
  removed stages collapse (`animate`).
- **Size.** Width fills the container (560 px until measured), default height 300.

## Props

- `data`, `x`, `y` — the data (above).
- `shape` — `"funnel"` (default), `"bars"` or `"pyramid"`. `orientation` — `"vertical"` (default) or `"horizontal"`.
- `gap`, `names`, `showValue`, `showShare`, `showConversion`, `dropoff` (all text and layout toggles default to on, `gap` to 6).
- `label` — `(point) => string` for the text inside a stage.
- `format` — value format (default `"number"`); `shareFormat` — share of the first stage (default percent);
  `conversionFormat` — conversion (default percent with one decimal). Each is a pipe name, `[pipe, ...args]` or a function.
- `color`, `colors` — colour.
- `xLabel` / `yLabel` — headers of the stage and value columns in the hidden table (defaults "Stage" and "Value").
- `tooltip` — `true` (default: value, share of first, conversion, drop-off), `false` or `(point) => content`.
- `legend` — off by default; `true` shows a toggle per stage that hides it.
- `animate`, `title`, `description`, `empty`, `class`, `width`, `height`, `export` — shared chart props.

## Events

- `onSelect(point)` — click on a stage, or Enter / Space on the focused chart. `point` has `index` (row in `data`),
  `position` (place among the shown stages), `datum`, `label`, `value`, `share` (0..1), `conversion` (0..1 or `null` for the first)
  and `dropoff` (or `null`).

## Example

```tsx
import { FunnelChart } from "march/charts";

function Checkout() {
  let $shape: "funnel" | "bars" | "pyramid" = "funnel";
  const stages = [
    { step: "Visited", users: 12000 },
    { step: "Signed up", users: 4300 },
    { step: "Added to cart", users: 2100 },
    { step: "Paid", users: 780 },
  ];
  return (
    <div>
      <button on:click={() => ($shape = $shape === "funnel" ? "bars" : "funnel")}>Change shape</button>
      <FunnelChart
        data={stages} x="step" y="users" shape={$shape} color="primary"
        format={["number"]} conversionFormat={["percent", 0]}
        onSelect={(p) => console.log(p.label, p.conversion)}
        title="Checkout funnel"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home / End move between stages (the
tooltip follows), Enter or Space selects, Escape hides the tooltip. A hidden table lists Stage, Value, Of first and
Conversion for each shown stage.

## Common mistakes

- Unordered rows: the funnel follows the order of `data`; sort it by flow before passing it.
- Stages that grow (a later stage larger than the one before): the shape then widens and the conversion exceeds 100 %,
  which usually means the stages are not nested subsets.
- Comparing shapes across funnels of different scale: widths are relative to the largest stage of each chart.
- Passing `color` and expecting per-stage `colors` to be ignored: `colors` entries win for the stages they cover.
