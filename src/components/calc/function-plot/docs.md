# FunctionPlot

A graphing calculator. People type formulas of x and see them drawn together on one LineChart: a number x axis, the
x = 0 and y = 0 lines, a tooltip with every curve's value, drag to zoom, and a data table for screen readers. Each
formula has its own colour; a formula with a mistake says where ("unexpected ")" at 7") while the others keep drawing.
Any letter other than x becomes a parameter with a Slider, and a parameter can play: it sweeps between its ends on the
motion clock and the curves morph as it moves. Lessons, worksheets, a physics page, a pricing curve.

```tsx
import { FunctionPlot } from "march/calc";

<FunctionPlot functions={["sin(x)", "x^2/10 - 2"]} />
<FunctionPlot bind:functions={$formulas} bind:domain={$view} params={[{ name: "a", min: 0, max: 3, value: 1 }]} />
<FunctionPlot functions={[{ expr: "a cos(b x)", label: "Wave", color: "brand-pink" }]} editable={false} height={240} />
compileExpression("2x + sin(x)")({ x: 1 })   // 2.841…, no eval
```

Formulas: `+ - * / ^`, parentheses, `|x|`, implicit multiplication (`2x`, `3(x+1)`, `x sin(x)`), `sin cos tan asin
acos atan sinh cosh tanh sqrt cbrt abs ln log log2 exp floor ceil round sign`, `min max pow hypot atan2` with commas,
`pi` / `π`, `e`, `tau`. `y =` or `f(x) =` in front is skipped; decimals use a dot. A name made of several letters is one
parameter (`ab`), so write `a b` or `a*b` for a product.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `functions` | `(string \| { expr, label, color, hidden })[]` | `["sin(x)", "x^2/10 - 2"]` | `bind:functions` |
| `domain` | `[from, to]` | `[-10, 10]` | the visible x range; `bind:domain` (zoom buttons write it) |
| `range` | `[from, to]` · `"auto"` | `"auto"` | the y range; auto fits the curves and cuts asymptotes |
| `params` | `{ name, min, max, step, value, label }[]` | every letter other than x, −5…5 | parameter sliders |
| `onParams` | `(values) => void` | | a parameter moved |
| `samples` | `number` | `240` | points per formula |
| `editable` | `boolean` | `true` | the formula list (inputs, add, remove) and the sliders |
| `axes` | `boolean` | `true` | the x = 0 and y = 0 lines |
| `controls` | `boolean` | `true` | zoom in / out / reset over the chart |
| `height` | `number` | `320` | chart height in px |
| `colors` | colour tokens | brand colours | formula colours in order (a formula's own `color` wins) |
| `onError` | `(index, message \| null) => void` | | a formula cannot be read / reads again |
| `labels` | `{ title, add, remove(n), formula(n), placeholder, invalid(msg), zoomIn, zoomOut, reset, play(name), stop(name) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | curves morph, rows slide in, parameters play |
| `class` | | | |

Also exported: `compileExpression(text)` (a function of a scope, with `vars` and `source`), `sampleFunction(f, from, to,
n)` (rows with `null` at poles) and `EXPRESSION_FUNCTIONS`.

## Accessibility

The chart is LineChart: an image with a title, keyboard points with their values and a data table of x and every
formula. Every input is named ("Formula 2"), a formula that cannot be read is marked invalid and its message is an
alert. Parameter sliders speak "a = 1.5"; the play button is a pressed toggle named "Play a" / "Stop a". Reduced motion
makes the curves jump instead of morph.

## Composed of

LineChart (the plot), TextInput (formulas), Slider (parameters), IconButton (remove, play, zoom), Button (add).
