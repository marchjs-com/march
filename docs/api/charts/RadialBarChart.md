`RadialBarChart` draws one ring per row, and each ring is filled along an arc as far as its value: concentric progress
bars bent into circles, on top of a faint full-length track. It compares a few values (goals reached, categories of a
budget, activity rings) in a compact, eye-catching form, and it is read at a glance: the longer the arc, the larger the
value. By default the rings use three quarters of a circle and the free quarter holds the ring labels.

## When to use

- A few values (about 3 to 8), each against its own or a shared maximum, in a compact round form: **RadialBarChart**.
- One score: **ProgressRing**. Parts of one whole: **PieChart**.
- Precise comparison of many values: a bar chart, because arcs of different radius are hard to compare by length.
- Several measures of one item compared on spokes: **RadarChart**.

## How it works

`RadialBarChart` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Data.** One row per ring: `x` reads its label (default key `"label"`), `y` its value (default `"value"`; negative or
  non-numeric values count as 0). The label is the ring's identity, so keep labels unique. The first row is the outermost
  ring and the rings share the space between the middle hole and the rim equally.
- **Full sweep.** A ring is full when its value reaches its maximum. By default this is `max`, or the largest value if you
  give no `max`, the same for all rings, so the longest arc belongs to the biggest value. `rowMax` reads a maximum per row
  (a key or getter) and wins over `max`; use it when every ring is its own percentage ("12 of 20 tasks", "300 of 500 calories").
  A value above the maximum draws a full ring.
- **Angles.** `startAngle` (degrees clockwise from 12 o'clock, default 0) and `endAngle` (default 270) set the span of
  a full ring: 0 to 270 leaves the top-left quarter free for labels; `endAngle={360}` is a full circle; `-135` to `135` is a
  gauge arc open at the bottom.
- **Look.** `innerRadius` is the hole as a share of the radius (0..0.9, default 0.3); `gap` the space between rings as a share of a ring's band (0..0.9,
  default 0.28); `rounded` round bar ends (default `true`); `track` the faint full ring behind each bar (default `true`).
- **Labels.** `labels` writes each ring's name at its start (default `true`); a ring too thin for text (under 7 px) stays unlabelled.
- **Centre.** By default the middle shows the value and label of the hovered ring, or of the first one when nothing is
  active. `center` replaces it: a text, a function `(point) => text`, or `false` for nothing. When the hole is smaller than
  18 px the centre is not drawn.
- **Legend.** Off by default; `legend` shows a toggle per ring, and hiding one redistributes the space between the others.
- **Motion.** Rings sweep to their value one after another (stagger), morph when data changes and unwind when they leave (`animate`).

## Props

- `data`, `x`, `y`, `max`, `rowMax` — data and scale.
- `startAngle`, `endAngle`, `innerRadius`, `gap`, `rounded`, `track`, `labels`, `center` — look.
- `format` — value format for the centre, tooltip and table (default `"number"`).
- `xLabel` / `yLabel` — headers of the hidden table (defaults "Label" and "Value"); the value column shows `value / max`.
- `tooltip` — `true` (default: the percentage and "value / max"), `false` or `(point) => content`.
- `legend`, `colors` (one per ring, in data order), `animate`, `title`, `description`, `empty`, `class`, `width`, `height`,
  `export` — shared chart props.

## Events

- `onSelect(point)` — click on a ring, or Enter / Space on the focused one. `point` is
  `{ index, datum, label, value, max, share }` with `share = value / max` between 0 and 1.

## Example

```tsx
import { RadialBarChart } from "march/charts";

function Goals() {
  let $steps = 6200;
  const rows = () => [
    { goal: "Steps", done: $steps, target: 10000 },
    { goal: "Minutes active", done: 38, target: 60 },
    { goal: "Water (glasses)", done: 5, target: 8 },
  ];
  return (
    <div>
      <button on:click={() => ($steps = Math.min(10000, $steps + 1000))}>Walk a bit</button>
      <RadialBarChart
        data={rows} x="goal" y="done" rowMax="target" height={300}
        format={(v: number) => v.toLocaleString()}
        onSelect={(p) => console.log(p.label, Math.round(p.share * 100) + "%")}
        title="Daily goals"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home / End and PageUp / PageDown move
between rings (the tooltip and the centre follow), Enter or Space selects, Escape hides the tooltip. A hidden table
lists each ring's label and `value / max`. The centre text is `aria-hidden`, because the same information is in the table.

## Common mistakes

- Expecting the arc length to be comparable across rings of different radius: the inner rings are shorter in pixels
  for the same share; compare the angle.
- Giving percentages without a `max`: rings are scaled to the largest value, not 100. Pass `max={100}`.
- Using it for ten or more values: rings get thin and labels disappear; use a bar chart.
