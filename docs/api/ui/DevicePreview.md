`DevicePreview` shows your content the way it looks and feels on a real device. It draws a phone or tablet body with
its camera (Dynamic Island, punch hole or notch), status bar and home indicator, or a desktop browser window with its
title bar and address, at the device's real screen size in CSS pixels, upright or turned sideways. On a touch device
the mouse becomes a finger: the content receives real touch and pointer events, a drag scrolls with a fling, a long
press opens the context menu. An optional control rail lets you shake and tilt the device, take it offline, drain the
battery, send the app to the background or open the on-screen keyboard, and the content receives the same browser
events a real phone would send.

## When to use

- A site builder, a component gallery or an IDE preview where people must see the mobile layout without a phone.
- Testing touch code (swipe lists, pull to refresh, pinch to zoom) or device events (`online`/`offline`,
  `visibilitychange`, `devicemotion`) with a mouse.
- Letting the user choose the device: put a **DevicePicker** next to it and share the id.
- Only a box whose drawers and dialogs stay inside it, with no device look: use **OverlayScope** (DevicePreview's
  screen is one).
- The size alone, for your own drawing: read **DEVICES** / **deviceById()**.

## How it works

The component runs once. Every reactive prop (`device`, `landscape`, `touch`, `src`, `label`, `time`, `controls` …) is
read inside bindings, so changing it updates the body in place: a new `device` changes the size, corners and camera,
and turning animates the body into the new orientation.

- **The screen** is an `OverlayScope`: drawers, dialogs, menus and toasts that your content opens appear inside the
  device, not over the page.
- **Children or `src`.** Without `src` the children are drawn into the screen in the same document. With `src` the
  screen holds an `<iframe>` of that address (only addresses of the same origin; any other gives `about:blank`): the
  page there gets a real viewport, real scrolling and real media queries, and the fingers and device events are wired
  into it again after each load.
- **Fingers.** When touch is on, mouse events over the screen are stopped and replaced by `TouchEvent`s and
  `PointerEvent`s with `pointerType: "touch"`. Shift + drag uses two mirrored fingers (pinch, rotate); `fingers` (1–3)
  moves that many fingers side by side. A drag that moved does not also click.
- **Device values.** `navigator.onLine`, `document.hidden` / `visibilityState`, `navigator.getBattery()`,
  `devicePixelRatio`, `screen.orientation.type` / `angle` and `window.orientation` answer with the device's state.
  Without `src` they are overridden in the page itself, for every caller unless you give `scope`.
- **Fit.** With `fit` (default `true`) the device is scaled down (never up) to the width of its place and a sensible
  height, and re-fitted when that place resizes.
- **Cleanup.** The clock timer, the event ticker's timers, the finger listeners and every value override are removed
  when the preview leaves the page.

## Props

- `device` — a catalog id (`"iphone-15"`, the default; see **DEVICES**), an id from **addDevice()**, or a `DeviceSpec`
  object. An unknown id falls back to the iPhone 15. Reactive.
- `landscape` — `true` turns the device sideways. Pass a signal object (from `signal()`) for two-way use: the rail's
  turn button writes into it. A function (`() => $land`) follows your value one way.
- `touch` — the mouse acts as fingers. Default: the device's own (phones, tablets and devices with `touch: true`).
- `fingers` — a `Signal<number>` (1–3) for how many fingers a drag uses; the rail's hand button cycles it.
- `fit` — `true` (default): fit the width and at most `fitHeight`; `"contain"`: fit both the width and the height of
  the container; `false`: always real size. Read once.
- `fitHeight` — the largest height in px a fitted device may take. Default: window height − 160, at least 480.
- `src` — a same-origin address shown in an iframe instead of the children.
- `controls` — `true` shows the control rail: turn, fingers, gestures, shake, tilt, offline, battery, background,
  keyboard (shake, tilt and keyboard are hidden for a desktop). Default `false`.
- `events` — show each fired event for a moment under the device. Default: on when `controls` is on.
- `keyboard` — `"auto"` (default: opens when a text field gets focus on a touch device), `true` (always open) or
  `false`. The keyboard has a Turkish Q layout and a digits page; it types into the focused field and fires `input`
  events; ↵ submits a form or adds a line in a textarea.
- `statusBar` — `true` (default), `false`, or your own node in its place. Not shown on a desktop.
- `time` — the clock text of the status bar (`"9:41"`). Default: the current time, refreshed every 30 seconds.
- `homeIndicator` — `false` hides the line at the bottom. `camera` — `false` hides the camera cut-out.
- `address` — the text in a desktop window's address bar. Default: the page's host.
- `label` — accessible name of the device. Default: "<device name> preview" (translated).
- `scope` — a `CallScope` (`(stack) => boolean`) limiting which callers see the device's values when the content shares
  the page (no `src`): `(stack) => /blob:/.test(stack)` affects only code loaded from blob: modules.
- `ref` — receives `{ play(gesture), shake(), sensors() }` once, at setup. `sensors()` is `null` for an `src` page
  until it has loaded.
- `class` — extra class on the device body (`.m-device`).

## Events

`onEvent(name, detail?)` is called for every event the device fires: `"touch"` (with the gesture, e.g. `"swipe"`,
`"long press"`), `"online"`, `"offline"`, `"visibilitychange"`, `"levelchange"`, `"chargingchange"`,
`"deviceorientation"`, `"devicemotion"` and `"orientationchange"`. The content itself gets the real DOM events.

## Example

```tsx
import { DevicePreview, DevicePicker, Button, type DeviceApi } from "march/ui";
import { signal, For } from "march";

function CheckoutPreview() {
  let $device = "iphone-15";
  // a signal object, so the rail's turn button and the picker can both write it
  const landscape = signal(false);
  let $log: string[] = [];
  let device: DeviceApi | undefined;
  return <div class="preview-page">
    <DevicePicker bind:value={$device} landscape={landscape} />
    <DevicePreview device={$device || "iphone-15"} landscape={landscape} controls time="9:41"
      ref={(api) => { device = api; }}
      onEvent={(name, detail) => { $log = [...$log.slice(-9), detail ? `${name}: ${detail}` : name]; }}>
      <Checkout />
    </DevicePreview>
    {/* plays a gesture with visible fingers, as if a person did it */}
    <Button on:click={() => device?.play("swipe-up")}>Play a swipe up</Button>
    <ul><For each={$log}>{(line) => <li>{line()}</li>}</For></ul>
  </div>;
}
```

## Accessibility and keyboard

The device is a `group` named by `label`. The status bar, the window bar, the keyboard, the camera and the finger dots
are decoration and hidden from assistive technology. The rail is a vertical `toolbar` of labelled icon buttons (turn,
fingers, gestures menu, shake, tilt and battery popovers, offline, background, keyboard), reachable with Tab. The event
ticker is a polite live region. Keyboard use inside the screen is unchanged: Tab and typing reach the content directly.
The turn, the shake and the fling run on the motion engine, so reduced motion and the global speed apply.

## Common mistakes

- Writing `landscape={$land}` and expecting it to follow `$land`: today the prop is read once at setup, so only the
  first value counts. Pass a `signal()` object, or `landscape={() => $land}` for a one-way live value.
- Pointing `src` at another site: cross-origin addresses are replaced by `about:blank`. Show your own pages, or render
  the content as children.
- Expecting mouse events in the content on a touch device: they are stopped. Listen to `pointer*` or `touch*` events,
  as on a real phone, or set `touch={false}`.
- Leaving `scope` empty when the preview sits inside a larger app without `src`: `navigator.onLine` and the other
  values change for the whole page while the device is offline or in the background.
