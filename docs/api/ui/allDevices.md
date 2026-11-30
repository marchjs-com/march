`allDevices()` returns every device the preview tools know: first the built-in catalog (**DEVICES**, in its order:
phones, tablets, desktops, the kiosk), then the user's own devices from **customDevices**. It is what DevicePicker
lists when you give it no `devices` prop, and the natural source for your own device menu.

## When to use

- A list, a select or a search over all devices, including the ones the user saved.
- Only the built-in ones: `Object.values(DEVICES)`. Only the user's: `customDevices()`. One id: **deviceById()**.

## Returns

A new array of `DeviceSpec` on each call. Because it calls the `customDevices` signal, a call inside JSX, a computed or
an effect is tracked: when the user adds or removes a device, that code runs again and gets the new list. Calling it
outside any of those (at module level) gives a snapshot that never updates.

## Example

```tsx
import { allDevices, DevicePreview, Select } from "march/ui";

function PreviewWithSelect() {
  let $id = "iphone-15";
  // a function: read again when the user's own devices change
  const options = () => allDevices().map((d) => ({ value: d.id ?? "", label: `${d.name} · ${d.width} × ${d.height}` }));
  return <div>
    <Select aria-label="Device" placeholder={false} options={options} bind:value={$id} />
    <DevicePreview device={$id} />
  </div>;
}
```

## Common mistakes

- Storing the result in a plain `const` at module level and expecting new devices to show up: read it where it is used,
  or wrap it in a function as above (a `const $x = …` that reads no `$` signal is a plain signal, not a computed).
- Using array positions as ids: the order is the catalog's and new devices go to the end; always key by `id`.
