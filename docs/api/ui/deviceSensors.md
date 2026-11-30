`deviceSensors(win, options?)` makes a browser window behave like a phone's: it overrides the values page code reads
(`navigator.onLine`, `navigator.getBattery()`, `document.hidden` / `visibilityState`, `window.orientation`,
`devicePixelRatio`, `screen.orientation.type` / `angle`) and fires the matching events when you change the device's
state (`online` / `offline`, `visibilitychange` with `pagehide` / `pageshow`, `levelchange` / `chargingchange` on the
battery manager, `deviceorientation`, `devicemotion`, `orientationchange`). It is the part of **DevicePreview** behind
the control rail, exported for tool authors.

## When to use

- In an app, use **DevicePreview** with `controls`: it calls this for you, keeps the state across frame reloads and
  shows buttons for it.
- Use `deviceSensors` directly when you build your own emulator or a test that needs "go offline", "send to background"
  or "shake" without a device frame.

## Parameters

- `win` — the window to change: `window`, or an iframe's `contentWindow`.
- `options.scope` — a `CallScope`, `(stack) => boolean`: only calls whose stack matches see the device values; the rest
  of the page keeps the real ones. Default: every call in that window.
- `options.dpr` / `options.landscape` — functions giving the pixel ratio and the orientation.
- `options.onEvent(name, detail?)` — called for each event fired (for a log).
- `options.state` — your own signals for `online`, `battery`, `hidden`, `tilt`, so a reloaded frame keeps the state.

## Returns

A `DeviceSensors` object: the signals `online`, `battery` (`{ level: 0–1, charging }`), `hidden` and `tilt`
(`{ alpha, beta, gamma }` in degrees); writing one fires its event (the first value fires nothing). `shake(ms = 900)`
sends `devicemotion` events every 16 ms; `orient(landscape)` fires `orientationchange`, the `screen.orientation`
`change` and `resize`; `dispose()` stops everything and restores every original getter. It runs in its own reactive
root, so you must call `dispose()` yourself.

## Example

```tsx
import { deviceSensors } from "march/ui";

// a test: the sync code must pause while the app is in the background
const device = deviceSensors(window, { onEvent: (name, detail) => console.log(name, detail ?? "") });
device.hidden.set(true);    // document.hidden is true, "visibilitychange" fired
device.online.set(false);   // navigator.onLine is false, "offline" fired
device.dispose();           // the real values are back
```

## Common mistakes

- Forgetting `dispose()`: the overrides stay on the window for good.
- Overriding the main window of a real app without `scope`: every part of the page then believes it is offline.
