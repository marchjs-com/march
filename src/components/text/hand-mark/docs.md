# HandMark

A hand-drawn mark on a piece of text that draws itself with a pen the first time it comes into view: underline, wavy
underline, circle, box, marker highlight, strike-through, cross-out or brackets. The wobble is seeded (the same text
keeps the same mark), and wrapped text gets one stroke per line; the mark is redrawn in place when the text reflows.

```tsx
import { HandMark } from "march/text";

<p>March is <HandMark kind="circle">fast</HandMark>, <HandMark kind="marker">small</HandMark> and
  <HandMark kind="underline" color="brand-blue" delay={400}>accessible</HandMark>.</p>
```

Draw several marks one after another with `delay`; draw on demand with `trigger="manual"` and `show`.
`handMarkPaths(kind, rects, { roughness, passes, padding, seed })` gives the stroke data for your own drawing.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `kind` | `underline` · `wavy` · `circle` · `box` · `marker` · `strike` · `cross` · `bracket` | `underline` | the mark |
| `color` | colour token | marker `warning`, else the accent | the pen's colour |
| `strokeWidth` | px | `2.5` (marker: the line's height) | |
| `roughness` | `0`…`1` | `0.5` | 0 is a ruler, 1 a shaky hand |
| `passes` | `1`–`3` | circle / box `2`, else `1` | strokes on top of each other |
| `padding` | px | `4` | space around the text |
| `trigger` | `visible` · `mount` · `hover` · `manual` | `visible` | what draws it; hover erases on leave |
| `show` | `boolean` / accessor | | manual: true draws, false erases |
| `duration`, `delay` | ms | `800`, `0` | |
| `seed` | `number` | from the text | the same seed, the same wobble |
| `draw` | `(paths, { on, duration, delay }) => playback` · `false` | the pen (drawPath) | your own drawing, or none |
| `motion` | `boolean` | `true` | `false`: the mark is there at once |
| `label` | `string` | | said after the text ("important") |
| `onDrawn` | `() => void` | | once drawn |
| `class`, `children` | | | the text |

## Accessibility

The drawing is decoration (`aria-hidden` SVG); the text is unchanged and stays selectable. When the mark carries
meaning, say it with `label` (a visually hidden "(important)" after the text) or use `<mark>` / `<del>` inside.
With reduced motion or `motion={false}` the mark appears without being drawn. A hover mark also follows keyboard focus.

## Composed of

`drawPath` of march/motion/svg (the pen, on the motion engine), `observeSize` (redraw on reflow), `whenVisible`.
