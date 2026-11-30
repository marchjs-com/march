`ProgressRing` shows one score as a ring that fills clockwise, with the number in the middle: 72 out of 100, a
completed profile, a test result, a disk that is 83 % full. It is small (64 px by default), needs no data array, and
changes colour by level, so "low", "medium" and "high" are visible before the number is read. It can also draw the ring in
several colours, as a gradient or in segments.

## When to use

- One score or percentage that should catch the eye: **ProgressRing**.
- Progress of a task along a line, as part of a form or a list item: a **Progress** bar.
- A measure against a target with ranges: **BulletChart**; shares of a whole: **PieChart**.
- Many such scores side by side as concentric rings: **RadialBarChart**.

## How it works

`ProgressRing` is not a data chart: it takes `value` and `max` and draws an SVG with a track circle and a value circle
(no tooltip, legend or hidden table). It runs once; `value`, `max`, `size` and the others accept a plain value or a
signal / function (`value={$score}`), and only the ring updates when they change.

- **Value.** `value` is clamped between 0 and `max` (default 100); a missing or non-numeric value is 0. `max` is the "full"
  score: `value={7} max={10}` fills 70 %.
- **Levels.** The ring gets the class `m-ring-low`, `m-ring-mid` or `m-ring-high` from the percentage of `max`:
  below the first limit of `thresholds` it is low, below the second it is mid, otherwise high (default `[50, 80]`: under 50 %
  low, 50 to 80 % mid, 80 % and above high). The theme colours the levels through the custom properties `--m-ring-low`, `--m-ring-mid` and `--m-ring-high`; override them to restyle.
  A score where lower is better (errors) needs your own `color`.
- **Colour.** `color` takes a theme token (`"brand-blue"`, `"success"`, `"cat-3"`…) and paints the ring in that colour
  regardless of the level. `colors` paints several colours: `"brand"` (the four HADİ colours, the default of the HADİ
  theme), a list of tokens, or `"single"` (one colour even in a multicolour theme). `paint` chooses how: `"gradient"`
  (default; a sweep gradient along the ring), `"segments"` (equal parts) or `"cycle"` (colours flow around the ring).
- **Size.** `size` is the diameter in px (default 64) and `thickness` the ring width (default 8). The number in the middle has a fixed 16 px size, so for a very small or large ring restyle `.m-ring-text`.
- **Number.** The middle shows the value rounded to a whole number, or formatted by `format` (a pipe name, `[pipe, ...args]`
  or a function that returns text). While the ring sweeps, the number counts along, never
  showing more decimals than the final value has.
- **Motion.** The ring sweeps to its value and the number counts (from 0 when first drawn) on the animation engine;
  `animate={false}` jumps to the value, an easing name or `{ duration, easing, delay, enter, update }` tunes it.
  With reduced motion the value appears at once.

## Props

- `value`, `max` — the score and the full score (default 100).
- `size`, `thickness` — geometry in px (default 64 and 8).
- `thresholds` — `[low, high]` percentage limits (default `[50, 80]`).
- `color`, `colors`, `paint` — colour.
- `format` — format of the middle number (default: rounded).
- `label` — accessible name (default "Score"). The ring has `role="img"` and the label "Score: 72 of 100".
- `animate` — `true` (default, a spring), `false`, an easing name or an options object.

## Events

None. `ProgressRing` only displays a value. For something clickable, put it inside a button or a link.

## Example

```tsx
import { ProgressRing } from "march/charts";

function Profile() {
  let $filled = 3;
  const total = 5;
  return (
    <div>
      <ProgressRing
        value={$filled} max={total} size={96} thickness={10}
        format={(v: number) => `${v}/${total}`} label="Profile completeness"
      />
      <button on:click={() => ($filled = Math.min(total, $filled + 1))}>Complete a step</button>

      {/* Fixed colour and custom limits: a disk usage ring where fuller means worse */}
      <ProgressRing value={86} color="danger" thresholds={[70, 90]} label="Disk usage" />
    </div>
  );
}
```

## Accessibility and keyboard

The ring is an `<svg role="img">` named "<label>: <value> of <max>" (the number inside is hidden from screen readers so it
is not read twice). It is not interactive, so there is nothing to focus. Colour is not the only carrier of meaning: the
number is always drawn, so keep `format` informative.

## Common mistakes

- Giving a value between 0 and 1 and leaving `max` at 100: a score of 0.8 draws 0.8 %. Pass `max={1}` or multiply.
- Expecting the level colours for "lower is better" scores: the levels are not inverted: set `color`, or override the `--m-ring-*` properties.
- Setting `thickness` larger than half the size: the ring turns into a disc.
