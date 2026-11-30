`AttitudeIndicator` draws an artificial horizon, the instrument in the middle of every cockpit. A blue sky and a brown
ground meet at a horizon line; the line tilts with the bank (`roll`) and moves up and down with the pitch (`pitch`). A
pitch ladder marks every 5° and 10°, a roll scale on the rim marks 10, 20, 30, 45 and 60°, a small pointer on the rim
follows the bank, and a fixed aircraft symbol stays in the centre so you see the aircraft's attitude against the
horizon. You give it two numbers in degrees; it draws and animates the rest.

## When to use

- A flight simulator, drone or robot telemetry, a game HUD, or a phone's tilt from device-orientation events:
  **AttitudeIndicator**.
- A single angle (a heading, a wind direction): **Compass**. An altitude: **Altimeter**. Any other value on a dial:
  **Gauge**.
- When people need exact pitch and roll numbers (logs, calibration), show them as text too: the instrument is for a
  quick look.

## How it works

The case, bezel, glass and roll scale are a Gauge with a full-circle scale whose 0 is at the top
(`min={-180} max={180} sweep={360} start={-180}`), ticks only at the roll marks, and its peak marker used as the sky
pointer. The horizon card (sky, ground, horizon line, pitch ladder) and the aircraft symbol are an SVG drawn on the
Gauge's face through its `inlay`.

- `pitch` is clamped to −90…90 and `roll` to −180…180; `null` or a non-number counts as 0.
- The card is rotated by `-roll` around the centre and moved by `pitch × (88 / range)` viewBox units, so `range`
  degrees of pitch reach the rim.
- Pitch and roll follow on a gyro-like spring on the motion engine; a new value mid-move retargets.
  `motion={false}` or reduced motion puts the horizon in place at once.
- The springs belong to the component's owner and stop when it is removed.

## Props

- `pitch` — degrees, positive is nose up (required; live).
- `roll` — bank in degrees, positive is the right wing down (required; live).
- `range` — degrees of pitch from the horizon to the rim; sets the ladder's scale. Default 40, clamped to 10–90.
- `colors` — `{ sky, ground }` theme colour tokens. Default `{ sky: "info", ground: "brand-orange" }`. Live.
- `color` — theme colour token of the aircraft symbol. Default `"warning"`.
- `size` — width in px. Default 220.
- `parts` — turn parts off: `face`, `ladder`, `labels` (the ladder numbers), `rollScale`, `pointer`, `aircraft`,
  `glass`. Read once.
- `motion` — `false` / `"none"`: no animation.
- `label` — accessible name. Default "Attitude".
- `class` — extra class on the root (`m-att`).

## Example

```tsx
import { AttitudeIndicator } from "march/data";
import { onCleanup } from "march";

function TiltView() {
  let $pitch = 0;
  let $roll = 0;
  // a phone's tilt: beta is front / back, gamma is left / right
  const onTilt = (e: DeviceOrientationEvent) => {
    $pitch = -(e.beta ?? 0);
    $roll = e.gamma ?? 0;
  };
  window.addEventListener("deviceorientation", onTilt);
  onCleanup(() => window.removeEventListener("deviceorientation", onTilt));

  return <AttitudeIndicator pitch={$pitch} roll={$roll} range={30} label="Phone tilt" />;
}
```

## Accessibility and keyboard

The root is a `role="img"` named, for example, "Attitude: pitch 5° up, bank 10° right" ("level" at zero), updated at
most four times a second; the drawing itself is hidden from screen readers. It is not focusable and has no keyboard
interaction. Under reduced motion the horizon moves without the spring.

## Common mistakes

- Swapping the signs: positive `roll` is the right wing down, so the horizon tilts the other way on screen. Check the
  sign convention of your data source.
- Passing radians: both values are degrees.
- Expecting `color` to tint the sky pointer: it colours the aircraft symbol; the pointer uses the theme's warning
  colour.
- Expecting `parts` to change after mount: it is read once.
