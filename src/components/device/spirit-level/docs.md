# SpiritLevel

A bubble level for shelves, frames and tables. `variant="bubble"` is a round bullseye for a phone lying flat (the
bubble runs to the high side on both axes); `variant="bar"` is a tube for a phone held on its edge. Within the
tolerance the bubble snaps to the centre, the rings take the accent colour, a glow passes once and the phone gives a
short buzz.

The angles come from one of three places:

- `source="device"`: the device's motion sensors (`deviceTilt` from march/capture). iOS asks for permission from a
  tap, so a "Use motion sensors" button starts them. A page whose Permissions-Policy does not allow `accelerometer` /
  `gyroscope`, a browser without sensors or a refused permission shows the reason in words and offers the demo.
- `source="demo"`: a stand-in you tilt by dragging (or with the arrow keys; Home levels it). Until it is touched it
  sways slowly on the motion clock.
- no source: your own `roll` / `pitch` in degrees.

```tsx
import { SpiritLevel } from "march/device";

<SpiritLevel source="device" />
<SpiritLevel variant="bar" roll={$roll} tolerance={0.5} onLevel={(ok) => ok && save()} />
<SpiritLevel source="demo" color="brand-green" range={10} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `variant` | `"bubble"` · `"bar"` | `"bubble"` | |
| `source` | `"device"` · `"demo"` | | none: `roll` / `pitch` |
| `roll` | `number` | `0` | side to side, degrees (+: the right side is lower) |
| `pitch` | `number` | `0` | front to back, degrees (bubble only; +: the top edge is lower) |
| `tolerance` | `number` | `1` | degrees that count as level |
| `range` | `number` | `15` | degrees at the edge of the vial |
| `readout` | `boolean` | `true` | the degrees under it ("Level" when level) |
| `haptic` | `boolean` | `true` | a short buzz when it becomes level (march/behaviors/haptic) |
| `color` | colour token | accent | when level |
| `onLevel` | `(level) => void` | | when it becomes level and when it leaves it |
| `labels` | `{ reading, level, hint, start, demo }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the glide, the glow and the idle sway |

## Accessibility

The level is an image with a spoken reading ("Level", "Tilted 2.5° side to side, 0.8° front to back"), updated at
most four times a second. In the demo it takes focus and the arrow keys tilt it (Shift: bigger steps), Home levels it,
and a hint says so. Colour is never the only sign: the reading says "Level" too. Motion honours reduced motion; the
bubble then jumps instead of gliding.

## Composed of

Button (start the sensors, use the demo); deviceTilt (march/capture), the drag and haptic behaviors and the motion
engine.
