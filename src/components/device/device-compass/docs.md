# DeviceCompass

The Compass dial (march/data) driven by where the device points. `source="device"` reads the compass heading from the
motion sensors: iOS's own heading, else the absolute orientation where the browser gives it. iOS asks for permission
from a tap, so a "Use motion sensors" button starts them; a page whose Permissions-Policy does not allow
`accelerometer` / `gyroscope`, a browser without sensors or a refused permission says why in words and offers the
demo. `source="demo"` is a stand-in: drag around the dial or use the arrow keys to turn it (until it is touched it
drifts slowly). Without a source it shows your own `heading`.

With a `bearing` (a place to face: north, a landmark, a direction of prayer) it marks the target on the dial and
guides you: "Turn 40° right", then "On course" with a short buzz.

```tsx
import { DeviceCompass } from "march/device";

<DeviceCompass source="device" bearing={152} />
<DeviceCompass source="demo" mode="needle" points={4} />
<DeviceCompass heading={$heading} readout={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `source` | `"device"` · `"demo"` | | none: `heading` |
| `heading` | `number` | `0` | degrees from north, clockwise |
| `bearing` | `number \| null` | | a target to face |
| `tolerance` | `number` | `5` | degrees that count as on course |
| `mode` | `"rose"` · `"needle"` | `"rose"` | Compass's mode |
| `points` | `4` · `8` | `8` | |
| `size` | `number` | `220` | px |
| `color` | colour token | | |
| `readout` | `boolean` | `true` | the rolling "045° NE" |
| `haptic` | `boolean` | `true` | a buzz when you come on course |
| `onHeading` | `(heading) => void` | | |
| `labels` | `{ turn, onCourse, hint, start, demo }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the dial's spring and the demo's drift |

`turnTo(heading, bearing)` gives the shortest turn (−180 … 180, + is to the right).

## Accessibility

The dial is Compass's image with its spoken heading and bearing. The guide line is a polite status in steps of 5°, so
it speaks when the advice changes, not on every degree. In the demo the dial takes focus: arrows turn it 2° (Shift:
10°), Page Up / Down 45°, Home faces north. Colour is never the only sign: "On course" is written.

## Composed of

Compass (the dial), Button (start the sensors, use the demo); deviceTilt (march/capture), the drag and haptic
behaviors and the motion engine.
