`deviceSilhouette(spec, landscape?)` draws a tiny picture of a device: a box in the device's real proportions with
corners that follow its screen radius, styled as a phone, tablet, desktop or screen by its `kind`. **DevicePicker**
puts one at the start of every device row; you can use it anywhere you name a device and want people to recognise its
shape at a glance (a status bar entry, a recent-devices list, a tab).

## When to use

- Next to a device name in your own lists or buttons.
- To choose a device, use the whole **DevicePicker**; to show content on the device, **DevicePreview**.

## Parameters

- `spec` — a `DeviceSpec` (from **DEVICES**, **deviceById()** or your own object). Its `width`, `height`, `radius`
  and `kind` are used.
- `landscape` — `true` swaps width and height and adds `is-landscape`. Default `false`.

## Returns

A `<span class="m-dpick-shape is-<kind>">` with `aria-hidden="true"`. Its longer side is 30 px; the shorter side
follows the ratio but never drops below 8 px, and the corner radius is scaled down from the device's and capped at
6 px. The sizes are written as the CSS variables `--w`, `--h` and `--r`. It is drawn once: to follow a changing device
or orientation, call it inside a reactive expression so a new one replaces it. The styles come with DevicePicker's
CSS, which is loaded when you import from `march/ui`.

## Example

```tsx
import { deviceSilhouette, deviceById, Button } from "march/ui";

function CurrentDevice(props: { id: string; landscape: boolean; onOpen: () => void }) {
  return <Button variant="ghost" on:click={props.onOpen}
    icon={() => { const d = deviceById(props.id); return d ? deviceSilhouette(d, props.landscape) : null; }}>
    {deviceById(props.id)?.name ?? "Fit the panel"}
  </Button>;
}
```

## Common mistakes

- Expecting it to be announced: it is decoration. Always keep the device's name in text next to it.
- Setting its size with `width` / `height` in CSS: override `--w` / `--h` instead, or scale the parent.
