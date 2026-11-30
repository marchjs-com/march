`touchSim(options)` turns the mouse into one to three fingers on a surface (an element, or the document of a framed
page). While it is on, the mouse's own events over that surface are stopped; the code there receives real
`TouchEvent`s (`touches`, `targetTouches`, `changedTouches`) and `PointerEvent`s with `pointerType: "touch"`, one
pointer per finger, implicitly captured like a real touch (`setPointerCapture` works on them). It is the finger engine
of **DevicePreview**, exported for tool authors.

## When to use

- In an app, use **DevicePreview**: it creates the surface, the finger dots, the rail's finger count and gestures, and
  disposes everything.
- Use `touchSim` directly only when you build your own touch emulator around a custom frame.

## How it works

A press adds the fingers and sends `pointerdown` and `touchstart`; a move of more than 6 px moves them and sends
`pointermove` / `touchmove`; release sends `pointerup` / `touchend`. A drag scrolls the nearest scrollable element under
it, on the axes `touch-action` allows, unless `touchstart` or `touchmove` was prevented, and flings when released fast.
Holding still for 550 ms with one finger fires `contextmenu`. A drag that moved, a multi-finger press or a prevented
touch swallows the click that follows. Shift + drag places a second finger mirrored around a pivot (pinch and rotate).

## Parameters

`options` is a `TouchSimOptions`: `surface` (where the mouse is listened to), `layer` (a positioned element where the
finger dots are drawn), `toLayer(x, y)` / `fromLayer(x, y)` (convert between the surface's client pixels and the
layer's pixels, which matters when the device is scaled), `root()` (the page's scrolling element), `on()` (touch on
now), `fingers()` (1–3), and the optional callbacks `onHover`, `onPress(down)`, `onGesture(name)` and `skip(target)`
(elements that keep the real mouse, such as an on-screen keyboard).

## Returns

`{ play(gesture, at?), dispose() }`. `play` performs one of **GESTURES** around the middle of the layer, or at `at` in
layer pixels, and resolves when the fingers lift. `dispose` lifts any finger with `pointercancel` / `touchcancel` and
removes every listener and the pivot dot.

## Example

```tsx
import { touchSim } from "march/ui";
import { onCleanup } from "march";

function TouchPad(props: { children?: unknown }) {
  const pad = <div class="touch-pad">{props.children}</div> as HTMLElement;
  // the dots are drawn on the pad itself, which is not scaled: the conversions only subtract its offset
  const sim = touchSim({ surface: pad, layer: pad, root: () => pad, on: () => true, fingers: () => 1,
    toLayer: (x, y) => { const r = pad.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; },
    fromLayer: (x, y) => { const r = pad.getBoundingClientRect(); return { x: x + r.left, y: y + r.top }; } });
  onCleanup(() => sim.dispose());
  return pad;
}
```

## Common mistakes

- Forgetting `dispose()`: the capturing listeners keep eating mouse events.
- A `layer` that is not positioned (`position: relative` or similar): the finger dots land in the wrong place.
