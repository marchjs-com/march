`DEVICES` is the built-in device catalog that **DevicePreview** and **DevicePicker** draw from: an object keyed by a
short id (`"iphone-15"`, `"pixel-8"`, `"ipad-pro-11"`, `"desktop-1920"`, `"kiosk"` …) whose values are `DeviceSpec`
records. About 35 entries cover current iPhones, Pixels, Galaxy phones (including the Z Flip and the Z Fold folded and
open), Xiaomi, OnePlus and Nothing phones, iPads and Android tablets, laptop and desktop screens from 1280 × 800 to 4K,
and a portrait kiosk.

## When to use

- Read it when you need the real numbers of a device: to list ids in your own menu, to size a screenshot, or to show
  "390 × 844 · 3x" next to a name.
- To pass a device to DevicePreview you usually do not touch `DEVICES` at all: `device="iphone-15"` looks the id up.
- For "the catalog plus the devices the user made", use **allDevices()**; for one id that may be either, use
  **deviceById()**. `DEVICES` holds only the built-in ones.

## How it works

Each `DeviceSpec` has `id` (the key, filled in at load), `name`, `width` and `height` in CSS pixels **in portrait** (a
desktop: its usual landscape size), `dpr` (device pixel ratio), `radius` (screen corner radius in px), `kind`
(`"phone"`, `"tablet"`, `"desktop"` or `"screen"`) and `camera` (`"island"`, `"punch"`, `"notch"` or `"none"`).
Desktops set `touch: false`; the kiosk sets `touch: true`; phones and tablets count as touch screens by their kind.
It is a plain object, not a signal: nothing re-renders if you change it.

## Example

```tsx
import { DEVICES, DevicePreview } from "march/ui";

// the built-in phones, with their real size
const phones = Object.values(DEVICES).filter((d) => d.kind === "phone");

function PhoneSizes() {
  return <ul>
    {phones.map((d) => <li>{d.name}: {d.width} × {d.height} @ {d.dpr}x</li>)}
  </ul>;
}

// the same spec can be passed directly instead of its id
<DevicePreview device={DEVICES["galaxy-s24"]} />;
```

## Common mistakes

- Adding your own entries by writing into `DEVICES`: they are not saved and DevicePicker's "Mine" group does not see
  them. Use **addDevice()**.
- Swapping `width` and `height` for landscape: keep the portrait size and set `landscape` on DevicePreview.
