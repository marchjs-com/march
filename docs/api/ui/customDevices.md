`customDevices` is a signal holding the devices the user made for this browser: an array of `DeviceSpec` with
`own: true` and an id that starts with `"my-"`. **addDevice()** and **removeDevice()** write it, DevicePicker's
"Your own device" form calls `addDevice`, and **allDevices()** / **deviceById()** read it, so every list that shows
devices updates when one is added or removed.

## When to use

- Read it to show or count only the user's own devices (`customDevices().length`).
- Do not call `customDevices.set()` yourself for normal work: `addDevice` also cleans the size, builds a unique id and
  saves to storage; `set` alone changes the list only until the page reloads.
- For the catalog plus these devices, use **allDevices()**.

## How it works

At module load it reads the key `march:devices` from `localStorage` (a broken or missing value gives `[]`). It is an
ordinary March signal: call it (`customDevices()`) inside JSX, a computed or an effect and that code re-runs when the
list changes. `addDevice` / `removeDevice` replace the array (never mutate it) and write it back to storage. Storage is
per origin and per browser: another tab sees the new list only after it reloads, and a blocked storage (private mode)
keeps the list in memory only.

## Example

```tsx
import { customDevices, removeDevice, IconButton } from "march/ui";
import { For } from "march";
import { x } from "march/icons";

function MyDevices() {
  return <ul>
    {/* the row list follows the signal: adding or removing a device redraws only that row */}
    <For each={customDevices} key="id">{(d) =>
      <li>{d().name} ({d().width} × {d().height})
        <IconButton icon={x} label={`Remove ${d().name}`} on:click={() => removeDevice(d().id ?? "")} /></li>}
    </For>
  </ul>;
}
```

## Common mistakes

- Pushing into the array (`customDevices().push(spec)`): the signal does not change, nothing updates, nothing is saved.
- Expecting the devices on another computer or browser: they live in this browser's storage only.
