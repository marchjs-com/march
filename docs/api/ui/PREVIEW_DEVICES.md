`PREVIEW_DEVICES` is the **default list of devices** that `AppPreview`'s device tool offers: phones, tablets and
desktop windows, each described by a `DeviceSpec`. It is simply every entry of `DevicePreview`'s catalog (`DEVICES`) as
an array, in catalog order.

## When to use

- You pass `devices` to `AppPreview` and want the standard catalog **plus your own** entries: spread it
  (`[...PREVIEW_DEVICES, kiosk]`).
- You want only some of them: filter it by `kind` (`"phone"`, `"tablet"`, `"desktop"`) or by `id`.
- You do not pass `devices` at all: `AppPreview` then offers this list by itself, and you do not need the constant.

## How it works

It is a constant array computed once when the module loads (`Object.values(DEVICES)`), so it does not include devices that
are added later with `addDevice`. Each entry has:

- `id` (for example `"iphone-15"`, `"pixel-8"`, `"ipad"`, `"laptop-1280"`) and `name`: the id is what the `device` signal of
  `AppPreview` holds;
- `width` and `height`: CSS pixels in portrait (a desktop: its usual landscape size);
- `dpr` (device pixel ratio), `radius` (corner radius of the screen), `kind`, `camera` (`"island"`, `"punch"`, `"notch"` or
  `"none"`, the cut-out drawn on the frame) and `touch`.

An item is a plain object. Do not mutate the array or its entries: they are shared by every preview on the page. Build a
new array for your own list.

## Example

```tsx
import { AppPreview, PREVIEW_DEVICES, type AppPreviewDevice } from "march/ui";
import { signal } from "march";

// Your own screen next to the standard devices; only phones and tablets from the catalog.
const kiosk: AppPreviewDevice = { id: "kiosk", name: "Kiosk", width: 1080, height: 1920, kind: "desktop" };
const mine = [...PREVIEW_DEVICES.filter((d) => d.kind !== "desktop"), kiosk];

function Preview() {
  const device = signal("kiosk"); // an id from the list
  return <AppPreview device={device} devices={mine} toolbar={{ device: true }}>
    <p>Hello on a kiosk</p>
  </AppPreview>;
}
```

## Common mistakes

- Pushing into `PREVIEW_DEVICES` to add a device: copy it first (`[...PREVIEW_DEVICES, x]`).
- Giving a custom device no `id`: the `device` signal selects by `id`, so the tool cannot keep the choice.
- Expecting devices added with `addDevice` after load to be in this array: use `allDevices()` from the device catalog for the
  live list.
