# VectorPlayer

Plays vector animations written in March's own JSON format, `march.vector/v1`: plain data a designer, a script or an
AI can write, with no runtime to download and no third-party file format. Logos that draw themselves, animated
illustrations for empty states and onboarding, small explainers. The SVG is built once; on each frame of the motion
clock the document is sampled at the current time and only what changed is written (transforms, opacity, the dash
offset of strokes being drawn, morphing paths). It plays while it is on screen; global speed, "Stop all" and reduced
motion reach it like every March animation.

```tsx
import { VectorPlayer, type VectorDoc } from "march/animation";

const badge: VectorDoc = {
  format: "march.vector/v1", width: 120, height: 120, duration: 1400,
  markers: [{ name: "intro", start: 0, end: 900 }],
  layers: [
    { shape: "circle", cx: 60, cy: 60, r: 44, fill: "none", stroke: "accent", strokeWidth: 8, keys: { draw: [[0, 0], [900, 1, "out"]] } },
    { shape: "path", d: "M40 62l14 14 28-30", fill: "none", stroke: "success", strokeWidth: 9,
      keys: { draw: [[600, 0], [1100, 1, "out"]], scale: [[1100, 1], [1250, 1.15, "out"], [1400, 1, "in-out"]] } },
  ],
};

<VectorPlayer src={badge} label="Payment done" />
<VectorPlayer src={badge} controls loop speed={0.5} segment="intro" onComplete={() => next()} />
```

## The format

| Field | |
|---|---|
| `format` | `"march.vector/v1"` |
| `width`, `height` | the drawing's box (viewBox) |
| `duration` | ms |
| `loop` | plays again from the start |
| `background` | a colour behind everything |
| `markers` | `[{ name, start, end }]`: named stretches (`segment`, `onMarker`) |
| `layers` | `path` (`d`), `circle` (`cx cy r`), `ellipse` (`cx cy rx ry`), `rect` (`x y width height rx`), `line` (`x1 y1 x2 y2`), `text` (`x y text size weight`), `group` (`children`) |

A layer's look: `fill`, `stroke`, `strokeWidth`, `origin` (the point it turns and scales around; default its centre).
Colours are theme tokens (`accent`, `primary`, `text`, `muted`, `surface`, `success`, `warning`, `danger`, `info`,
`cat-1`…`cat-8`, `brand-*`), so the animation follows the theme and dark mode, or CSS colours.

`keys` animate it: `x`, `y` (moves), `scale`, `rotate` (degrees), `opacity`, `draw` (how much of the stroke is drawn,
0–1) and `d` (path data morphing into another; different point counts are resampled). Each track is a list of
`[time, value, easing]`; the easing (`"out"`, `"in-out"`, `"linear"`, `"spring"`, `"bounce"`, any CSS easing) shapes the
way to the next key. `validateVector(doc)` lists what is wrong; an invalid document shows the first problem instead of
playing.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | `VectorDoc` | | |
| `playing` | `boolean` | | `bind:playing` |
| `time` | `number` (ms) | | `bind:time` (written every frame while bound) |
| `speed` | `number` | `1` | |
| `loop` | `boolean` | the document's | |
| `segment` | marker name | | play only that stretch |
| `autoplay` | `boolean` | `true` | starts when it comes on screen (never under reduced motion) |
| `poster` | ms | the end (0 with loop) | the frame shown before playing and under reduced motion |
| `controls` | `boolean` | `false` | play / pause, a scrub bar and the time |
| `label` | `string` | | what the drawing shows (without it the drawing is decoration) |
| `onComplete` | `() => void` | | the end (not with loop) |
| `onMarker` | `(name) => void` | | the time entered a marker |
| `labels` | `{ play, pause, seek, invalid }` | translated | |
| `motion` | `boolean \| "none"` | `true` | `false`: the poster frame, no autoplay |

`sampleLayer(layer, t)` and `sampleKeys(keys, t)` are the pure sampling the player draws with.

## Accessibility

With a `label` the drawing is an image with that name; without one it is decoration (`aria-hidden`). The controls are
a named play / pause IconButton (its icon morphs) and a Slider that speaks the time ("1.2 s"). Under reduced motion it
shows the poster frame and plays only when someone presses play.

## Composed of

IconButton and MorphIcon (play / pause), Slider (scrub); the motion clock (`onFrame`), easings and path interpolation.
