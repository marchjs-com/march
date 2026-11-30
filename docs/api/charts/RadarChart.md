`RadarChart` (also called a spider or web chart) compares several measures of one thing on one picture. Each measure is a
spoke that starts at the centre; a value is a distance along its spoke; joining the values makes a closed shape, one per
series. A strong, balanced profile is a large, round shape; a weakness is a dent. Use it for skill profiles, product
comparisons across the same criteria, or a team's scores in different areas, with a few series drawn over each other.

## When to use

- A handful (about 5 to 10) of comparable measures for one or a few items: **RadarChart**.
- Comparing items on a single measure: a bar chart; the change of one measure over time: a line chart.
- One score: **ProgressRing**; several scores as rings: **RadialBarChart**.
- Many more than three series: the shapes cover each other; filter them (the legend toggles series).

## How it works

`RadarChart` runs once and returns an element; every prop accepts a plain value or a signal / function.

- **Data shape.** One *row* per spoke, one *column* per series. `x` is the spoke's name (default key `"label"`), `y` is
  the series: a key, a getter, or a list of them (default `"value"`), each giving one polygon. `series` provides display names
  for the legend, tooltip and table: a list aligned with `y`, an object keyed by series key, or one name. With rows
  `{ skill: "Speed", ada: 8, bob: 6 }` you write `x="skill" y={["ada", "bob"]}`. The spokes are spread evenly around the
  circle, the first at 12 o'clock, going clockwise.
- **Scale.** By default every spoke shares one scale: the rim is `max` (default the largest value of all series). With
  `scale="axis"` each spoke has its own scale: its rim is its `axisMax` (a key or getter read from the row) or else its own largest
  value; setting `axisMax` turns this mode on. Use per-axis scaling when the measures have different units (speed in km/h, weight in kg).
  Hiding a series in the legend does not rescale the chart. Values below 0 are drawn at the centre, above the rim at the rim.
- **Grid.** `levels` rings (default 4), as polygons or circles (`gridShape`), with spokes; `grid={false}` hides them.
  `levelLabels` prints the value of each ring along the first spoke (shared scale only). `axisLabels` shows the spoke names.
- **Shapes.** `fill` is the opacity of the filled shapes (default 0.22; `false` draws outlines only), `dots` marks each
  value, and `curve="smooth"` draws a closed curve through the values instead of straight edges.
- **Legend.** Shown when there are two or more series; each item toggles its shape (the shape shrinks into the centre).
- **Hover.** Moving the pointer selects the spoke nearest to its direction; the tooltip lists every visible series' value on
  that spoke (as `value / max` in per-axis mode).
- **Motion.** Shapes grow from the centre, morph when values change and shrink away (`animate`).

## Props

- `data`, `x`, `y`, `series` — the data (above).
- `max`, `scale`, `axisMax` — the scale.
- `levels`, `gridShape`, `grid`, `levelLabels`, `axisLabels` — the grid.
- `fill`, `dots`, `curve` — the shapes.
- `format` — value format for tooltip, table and level labels (default `"number"`). `xLabel` — header of the axis column in the hidden table (default "Axis").
- `tooltip` — `true` (default), `false` or `(point) => content`.
- `legend`, `colors` (one per series), `animate`, `title`, `description`, `empty`, `class`, `width` (fills the container; 360 px until measured), `height`
  (default 300), `export` — shared chart props.

## Events

- `onSelect(point)` — click on a spoke, or Enter / Space on the focused one. `point` is
  `{ index, datum, x, label, values, series, y }`: `values` maps each visible series key to its value on that spoke;
  `series` / `y` are the first visible series and its value.

## Example

```tsx
import { RadarChart } from "march/charts";

function Skills() {
  let $smooth = false;
  // One row per skill (a spoke), one field per person (a series)
  const skills = [
    { skill: "Speed", ada: 8, bob: 5 },
    { skill: "Accuracy", ada: 6, bob: 9 },
    { skill: "Teamwork", ada: 9, bob: 6 },
    { skill: "Creativity", ada: 7, bob: 8 },
    { skill: "Stamina", ada: 5, bob: 7 },
  ];
  return (
    <div>
      <label><input type="checkbox" checked={$smooth} on:change={(e) => ($smooth = e.currentTarget.checked)} /> Smooth</label>
      <RadarChart
        data={skills} x="skill" y={["ada", "bob"]} series={{ ada: "Ada", bob: "Bob" }}
        max={10} levels={5} levelLabels curve={$smooth ? "smooth" : "linear"}
        onSelect={(p) => console.log(p.label, p.values)}
        title="Skill profiles"
      />
    </div>
  );
}
```

## Accessibility and keyboard

The SVG is `role="img"` with `title` / `description` and is focusable. Arrow keys, Home / End and PageUp / PageDown move
between spokes (the tooltip follows), Enter or Space selects, Escape hides the tooltip. A hidden table lists every spoke
with the value of each series. Legend items are buttons with `aria-pressed`.

## Common mistakes

- Different units on a shared scale: the small-unit spokes collapse to the centre; switch to `scale="axis"` or normalise.
- Putting the series in rows and the measures in columns: the chart wants one row per spoke.
- Too many spokes or series: the picture turns to noise; keep to what can be read.
- Reading area as value: a spoke order change changes the shape's area, so do not compare areas, only the spokes.
