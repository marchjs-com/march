# PathDraw

Line art that draws itself: a signature under a letter, a route on a small map, a logo on a splash screen, a
hand-drawn line under a heading. The strokes draw in one after another on the motion engine (`drawPath`: every stroke
gets a normalized length, so nothing is measured), and a fill can fade in after them. It draws once it comes into
view, on mount, on hover, each time a value changes, or in a loop (draw, hold, erase, again).

```tsx
import { PathDraw } from "march/animation";

<PathDraw viewBox="0 0 200 60" stroke="accent" width={3} label="Signature"
  paths={["M10 40 C 30 10, 50 10, 60 40 S 90 70, 110 30", "M120 35 q 10 -20 20 0 t 20 0"]} />

<PathDraw trigger="manual" play={$step} fill="cat-2" loop>
  <svg viewBox="0 0 24 24"><path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z" /></svg>
</PathDraw>
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `paths` | `(string \| { d, stroke, width, fill })[]` | | the strokes, drawn in order |
| `children` | `<svg>` | | your own drawing instead (its path, line, polyline, polygon, circle, rect and ellipse draw) |
| `viewBox` | `string` | `"0 0 100 100"` | |
| `stroke` | token · colour | `"text"` | `accent`, `text`, `cat-1`… follow the theme |
| `width` | `number` | `2` | |
| `fill` | token · colour | | fades in after the strokes |
| `trigger` | `"visible"` · `"mount"` · `"hover"` · `"manual"` | `"visible"` | |
| `play` | any | | draws again each time it changes |
| `duration` | ms | `1200` | per stroke |
| `stagger` | ms | `120` | between strokes |
| `easing` | easing name | `"in-out"` | |
| `loop` | `boolean` | | draw, hold, erase, again |
| `label` | `string` | | what it shows (else it is decoration) |
| `onDone` | `() => void` | | the drawing is complete |
| `motion` | `boolean \| "none"` | `true` | `false`: drawn at once |

## Accessibility

With a `label` the drawing is an image with that name; without it, decoration (`aria-hidden`). Under reduced motion
(or `motion={false}`) it is shown complete at once, and `onDone` still runs. A loop pauses with the page's "Stop all".

## Composed of

No other component: SVG and the motion engine's `drawPath`.
