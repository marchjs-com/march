# Dimmer

A light's control as a tall pill, the way phones draw it. The fill rises with the brightness; drag up or down (or use
the arrow keys) to set it; a press turns the light on and off and remembers the last level. The pill glows in the
light's colour temperature, which an optional Slider moves from warm to cool white. The light's name and room sit
under it. The fill glides on a spring; `onCommit` says when a change is finished, so a lamp gets one command per drag.

```tsx
import { Dimmer } from "march/home";

<Dimmer bind:value={$level} bind:on={$on} label="Ceiling" room="Living room" />
<Dimmer warmthControl bind:warmth={$warmth} size="lg" onCommit={(s) => lamp.send(s)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `0–100` | `70` | brightness; `bind:value` |
| `on` | `boolean` | `true` | `bind:on` |
| `warmth` | `0–100` | `30` | 0 warm, 100 cool; `bind:warmth` |
| `warmthControl` | `boolean` | `false` | the warmth slider |
| `label` / `room` | `string` | "Light" / — | |
| `min` / `step` | `number` | `1` / `5` | lowest level when on, key step |
| `size` | `"md"` · `"lg"` | `"md"` | |
| `disabled` | `boolean` | | |
| `onCommit` | `({ on, value, warmth }) => void` | | a change is finished |
| `labels` | `{ label, off, warmth, warm, cool, value(percent) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the fill springs |
| `class` | | | |

`warmthColor(w)` gives the glow colour as a mix of the theme's gold and blue.

## Accessibility

The pill is a vertical slider named by the light's name and room; it speaks "70% brightness" or "Off". Arrow keys move
by `step`, Page Up / Down by 25, Home turns it off, End to full; Enter or Space turns it on and off. The warmth slider
speaks "Warm", "Neutral" or "Cool". Disabled keeps it out of the Tab order.

## Composed of

Slider (warmth); the pill is the drag behavior's `track` with the slider keyboard model.
