# SpriteAnimation

Frame-by-frame animation from a sprite sheet: one image with the frames in a grid. A mascot waving, a loading
character, a button that comes alive on hover, a product turning on the spot from photos. The sheet is one `<img>`
inside a window the size of a frame; every frame moves it with a transform (the compositor's job, no repaint), on the
motion clock, so global speed, "Stop all" and off-screen pausing apply.

```tsx
import { SpriteAnimation } from "march/animation";

<SpriteAnimation src="/mascot.png" frameWidth={64} frameHeight={64} frames={8} fps={10} scale={2} label="Mascot waving" />
<SpriteAnimation src="/coin.png" frameWidth={16} frameHeight={16} frames={6} scale={4} pixelated mode="pingpong" trigger="hover" />
<SpriteAnimation src="/turn.jpg" frameWidth={320} frameHeight={240} frames={36} columns={6} trigger="manual" bind:frame={$angle} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `src` | `string` | | the sheet |
| `frameWidth`, `frameHeight` | `number` | | one frame in the sheet, px |
| `frames` | `number` | | how many |
| `columns` | `number` | all in one row | frames per row |
| `fps` | `number` | `12` | |
| `mode` | `"loop"` · `"pingpong"` · `"once"` | `"loop"` | |
| `trigger` | `"visible"` · `"hover"` · `"always"` · `"manual"` | `"visible"` | `manual`: `playing` decides |
| `playing` | `boolean` | | `bind:playing` (manual) |
| `frame` | `number` | `0` | `bind:frame`: the frame shown; set it to scrub |
| `scale` | `number` | `1` | display size per sheet pixel |
| `pixelated` | `boolean` | | crisp pixels when scaled (pixel art) |
| `label` | `string` | | what it shows (else decoration) |
| `onEnd` | `() => void` | | a `once` run ended |
| `motion` | `boolean \| "none"` | `true` | `false`: stays on its frame |

## Accessibility

With a `label` the animation is an image with that name; without one it is decoration. It moves only while on screen;
under reduced motion it stays on its frame unless `trigger="manual"` (the person asked for it). A sprite that carries
meaning (a status) should say it in text too.

## Composed of

No other component: one image in a window, moved on the motion clock (`onFrame`).
