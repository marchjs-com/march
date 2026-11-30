`GESTURES` is the read-only list of every gesture DevicePreview can play by itself with visible fingers: `"tap"`,
`"double-tap"`, `"long-press"`, `"swipe-left"`, `"swipe-right"`, `"swipe-up"`, `"swipe-down"`, `"pinch-in"`,
`"pinch-out"`, `"rotate"`, `"pan-2"` (two-finger scroll), `"swipe-3-left"`, `"swipe-3-right"` and `"swipe-3-up"`. Each
value is a `Gesture` you can pass to `play()` on the API DevicePreview hands to `ref`, or on a **touchSim()**.

## When to use

- Build your own gesture menu or a demo that walks through them all; DevicePreview's rail already has a "Gestures"
  menu with the same list.
- Validate a gesture name that comes from outside (a URL, a script) before calling `play()`.

## How it works

`play(g)` runs the gesture around the middle of the screen. Taps press and release (a `click` follows; a double tap
also fires `dblclick`); a long press holds 600 ms and fires `contextmenu`. Swipes move one finger over about a third of
the screen in 380 ms and scroll what is under it; pinch and rotate move two mirrored fingers for 750 ms; `pan-2` moves
two fingers side by side; the `swipe-3-*` gestures move three fingers and do not scroll. The content receives real
touch and pointer events throughout. A `play()` while another gesture or a drag is running does nothing.

## Example

```tsx
import { GESTURES, DevicePreview, Button, type DeviceApi } from "march/ui";

function GestureTour() {
  let device: DeviceApi | undefined;
  // each gesture after the other; play() resolves when the fingers lift
  const tour = async () => { for (const g of GESTURES) await device?.play(g); };
  return <div>
    <DevicePreview device="pixel-8" ref={(api) => { device = api; }}><Gallery /></DevicePreview>
    <Button on:click={tour}>Play every gesture</Button>
  </div>;
}
```

## Common mistakes

- Expecting `touch={false}` to stop `play()`: it only turns the mouse back into a mouse. A played gesture still sends
  touch and pointer events to the content.
- Starting the next gesture without awaiting the previous one: the second call is ignored.
