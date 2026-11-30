`addDevice(spec)` saves a device of your own (a kiosk screen, a car display, a phone that is not in the catalog) so that
**DevicePreview** can show content at its size and **DevicePicker** lists it under "Mine" with a remove button. The
device is kept in this browser's `localStorage`, so it is still there after a reload. It returns the new device's id,
which you pass on as `device={id}` or store as the picker's value.

## When to use

- Your own tool lets people add a screen size: call `addDevice` with what they typed. DevicePicker's built-in form does
  exactly this, so you only need it when you build your own form or create devices from code.
- A one-off size you never want saved: skip `addDevice` and pass the spec straight to DevicePreview
  (`device={{ name: "Kiosk", width: 1080, height: 1920 }}`).

## Parameters

- `spec` — a `DeviceSpec`. Required: `name`, `width`, `height` (CSS pixels, portrait). Optional: `dpr`, `radius`,
  `kind` (`"phone"`, `"tablet"`, `"desktop"`, `"screen"`), `camera`, `touch`. Any `id` or `own` you pass is replaced.

## Returns

The id, `"my-"` plus the name in lower case with every run of other characters turned into `-` (Turkish letters are
kept; an empty result becomes `"my-cihaz"`). When that id is taken, `-2`, `-3` … is added. The width and height are
rounded and raised to at least 120 px; `own: true` is set. The new list is written to **customDevices** and to
storage under `march:devices`.

## Example

```tsx
import { addDevice, DevicePreview } from "march/ui";

// a fixed kiosk used by the shop: saved once, then shown by id
const kiosk = addDevice({ name: "Shop kiosk", width: 1080, height: 1920, kind: "screen", touch: true, radius: 0 });
// kiosk === "my-shop-kiosk"

<DevicePreview device={kiosk} controls />;
```

## Common mistakes

- Calling it on every page load: each call adds another copy (`my-shop-kiosk-2`, `-3` …). Check
  `customDevices().some((d) => d.name === …)` first, or keep the id you got.
- Expecting `dpr` or `radius` to be checked: only width and height are cleaned; leave them out to get the defaults by
  kind.
