`removeDevice(id)` deletes one of the user's own devices, the ones made with **addDevice()** or DevicePicker's "Your
own device" form. It writes the shorter list to **customDevices** and to this browser's storage, so every picker and
list that reads the devices drops it at once. Built-in devices from **DEVICES** cannot be removed: the function only
looks in the user's own list.

## When to use

- You build your own "manage devices" screen and need a delete action. DevicePicker already shows a remove button on
  each own device and calls this for you; there it also clears the selection when the removed device was selected.
- Hiding a built-in device from a picker: pass a filtered list to DevicePicker's `devices` prop instead.

## Parameters

- `id` — the device's id (`"my-…"`). An id that is not in the list changes nothing (the same list is saved again).

## Returns

Nothing. Read **customDevices** or **allDevices()** to see the new list.

## Example

```tsx
import { customDevices, removeDevice, Button } from "march/ui";

function ClearMyDevices() {
  // a plain loop is fine here: each call saves the list once
  const clear = () => { for (const d of customDevices.peek()) removeDevice(d.id ?? ""); };
  return <Button variant="danger" disabled={customDevices().length === 0} on:click={clear}>
    Remove all my devices
  </Button>;
}
```

## Common mistakes

- Removing the device a DevicePreview is showing without changing its `device`: `deviceById` then finds nothing and the
  preview falls back to the iPhone 15. Switch the preview to another id first (or to `""` with a picker that has `fit`).
- Expecting an undo: the spec is gone from storage; keep a copy and call `addDevice` again if you need one (it gets a
  new id).
