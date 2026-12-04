# TextOnPath

Text set along a curve: an arc over a heading, a wave, a circle badge that spins ("SCROLL • DOWN •"), a straight line,
or your own SVG path. It slides into place once, flows along the path like a ticker, or spins.

```tsx
import { TextOnPath } from "march/text";

<TextOnPath text="Yeni sezon geldi" shape="arc" bend={0.6} />
<TextOnPath text="MARCH • TEXT" shape="circle" repeat={2} animation="spin" fontSize={34} />
<TextOnPath text="Son dakika: kayıtlar açıldı" shape="wave" animation="flow" duration={12000} />
```

The drawing scales to its box (`inline-size: 100%`); a circle is at most 16 rem wide. `textPathD(shape, w, h, bend)`
gives the path data of a built-in shape.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `text` | `string` / accessor | | the text |
| `shape` | `arc` · `wave` · `circle` · `line` · path data | `arc` | your own path is in the box's units |
| `bend` | `-1`…`1` | `0.5` | how much an arc or a wave bends (negative: the other way) |
| `width`, `height` | SVG units | `400` × `160` (circle `400` × `400`) | the drawing box |
| `fontSize` | SVG units | `28` | |
| `align` | `start` · `middle` · `end` | `middle` (circle `start`) | where it sits |
| `repeat`, `separator` | `number`, `string` | `1`, `" • "` | fill a circle |
| `animation` | `enter` · `flow` · `spin` · `none` | `enter` | slide in, flow, turn, still |
| `duration` | ms | `1100` enter, `14000` flow / spin | |
| `reverse` | `boolean` | `false` | the other way |
| `showPath` | `boolean` | `false` | the path as a faint dashed guide |
| `label` | `string` | the text | accessible name |
| `motion` | `boolean` | `true` | `false` keeps it still |
| `class` | | | |

## Accessibility

The root is one image with the text as its name (`role="img"`, `aria-label`; `label` to change it): repeated text is
read once. The SVG is `aria-hidden`. With reduced motion or `motion={false}` it stays still at its place; a spinning
badge stops. Avoid fast endless motion near reading text (keep `duration` long).

## Composed of

SVG `textPath`; the motion engine (`animateValue` for the offset, `play` for the spin: transform only).
