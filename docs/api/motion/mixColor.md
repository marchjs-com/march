`mixColor(a, b, t)` blends two CSS colors and returns the colour that is a fraction `t` of the way from `a` to `b`. It
is the same mixing the motion engine uses when it animates a colour, available as a plain function: for a heat map, a
score that goes from red to green, a chart series, or any place where you compute a colour from a number.

The blend happens in OKLab, a colour space designed so that equal steps look equal to the eye. Mixing blue and yellow
in plain sRGB passes through a muddy grey; in OKLab the midpoint stays clean.

## When to use

- Compute one in-between colour from a number (`t` from a slider, a score, a progress value): **mixColor**.
- Animate a colour over time on an element: **animate** with `{ backgroundColor: ["#e11d48", "#16a34a"] }`; colours are
  detected and blended the same way.
- Read the channels of a colour (for canvas or WebGL): **parseColor**.
- A fixed CSS-only mix that the browser can evaluate: `color-mix(in oklab, …)` in a stylesheet.

## How it works

Both inputs go through `parseColor`, which understands hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`), `rgb()` /
`rgba()`, `oklab()`, `oklch()` and the words `transparent`, `black`, `white`. The colours are converted to OKLab and
premultiplied by their alpha, then each channel is interpolated linearly. Premultiplying matters when one end is
transparent: fading from red to `transparent` stays red and only gets fainter, instead of turning grey on the way. The
result is written back as an `oklab(L a b)` string, with `/ alpha` added when the alpha is below 1; browsers accept it
anywhere a colour goes.

## Parameters

- `a` - the colour at `t = 0`.
- `b` - the colour at `t = 1`.
- `t` - the mix amount. `0` gives `a`, `1` gives `b`, `0.5` the middle. It is not clamped: values outside 0..1
  extrapolate past the ends, so clamp it yourself when it comes from user input.

## Returns

A CSS colour string, `oklab(...)`. If either input is not a colour the parser knows (`hsl()`, a colour name such as
`"tomato"`, a `var(--x)`), no mixing is possible and you get `a` when `t < 0.5`, else `b`.

## Example

```tsx
import { mixColor } from "march/motion";

// A score from 0 to 100 shown on a colour that goes from red through to green.
function Score(props: { value: number }) {
  const color = () => mixColor("#dc2626", "#16a34a", Math.min(1, Math.max(0, props.value / 100)));
  return <span style={{ color: color() }}>{props.value}</span>;
}
```

## Common mistakes

- Passing `hsl(...)`, `var(--brand)` or a name like `"red"`: they are not parsed, so the result jumps from `a` to `b` at
  the middle. Use hex, `rgb()`, `oklab()` or `oklch()`; only `transparent`, `black` and `white` are accepted as words.
- Reading the result as hex: it is an `oklab()` string. Use `parseColor` and the channel helpers if you need numbers.
- Forgetting to clamp `t`: a value like `1.3` produces a colour beyond `b`.
