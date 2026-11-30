`deviceById(id)` finds one device by its id, in the built-in catalog (**DEVICES**) first and then among the user's own
devices (**customDevices**). DevicePreview uses it to turn `device="pixel-8"` into the real screen size, pixel ratio,
corner radius and camera; you use it when you hold an id (from a picker, a URL, saved settings) and need the numbers.

## When to use

- You have an id and want the spec: its name for a label, its size for a caption, its `kind` to decide on touch.
- You want every device: **allDevices()**. You want to save a new one: **addDevice()**.

## Parameters

- `id` — a catalog key (`"iphone-15"`) or an own id (`"my-kiosk"`). `null`, `undefined` and `""` are accepted and give
  `undefined`, so you can pass a picker's value straight in (DevicePicker uses `""` for "fit the panel").

## Returns

The `DeviceSpec`, or `undefined` when no device has that id. A catalog id never reads the signal; an id that is not in
the catalog reads `customDevices`, so inside JSX or a computed it updates when the user's devices change (for example
it becomes `undefined` after **removeDevice()**).

## Example

```tsx
import { deviceById, DevicePicker, DevicePreview } from "march/ui";

function Preview() {
  let $id = "iphone-15";
  const $spec = deviceById($id);
  return <div>
    <DevicePicker bind:value={$id} fit />
    {/* "" (fit the panel) has no spec: show the content without a device */}
    <p>{$spec ? `${$spec.name}: ${$spec.width} × ${$spec.height}` : "Fits the panel"}</p>
    <DevicePreview device={$id || "iphone-15"} />
  </div>;
}
```

## Common mistakes

- Using the result without a check: an unknown id gives `undefined`, not a default. DevicePreview falls back to the
  iPhone 15 by itself; your own code must decide.
- Passing a spec object: it takes an id only; when you already hold a spec, use it directly.
