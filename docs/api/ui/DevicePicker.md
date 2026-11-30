`DevicePicker` is a panel for choosing which device to preview on. It lists the whole **DevicePreview** catalog and the
user's own devices in sections (phones, tablets, desktop and screens, mine), each device a button with a small
silhouette in its real proportions, its CSS size and its pixel ratio. Above the list sit a search field, group tabs, an
optional portrait / landscape switch, an optional "Fit the panel" choice, and a button that opens a form for making a
device of your own, which is saved in this browser.

## When to use

- Next to a **DevicePreview**, so people can switch the device; share one value between them.
- In a toolbar: put it inside a **Popover** (it is a panel, not a drop-down; MarchIDE's preview does this).
- Only a short, fixed choice ("Phone / Tablet / Desktop"): a **Segmented** control with three ids is lighter.
- Making devices from code: **addDevice()**; listing them yourself: **allDevices()**.

## How it works

The value is a device id (`"iphone-15"`, `"my-kiosk"`), or `""` for "Fit the panel". It works like every March form
control: `bind:value={$id}` (two-way), a signal object as `value`, or `value` plus `onChange`. Pressing a device writes
its id and calls `onChange(id)`; the pressed one is shown as selected.

The list re-filters as you type: the query matches the name and the size (`"390"`, `"1920x1080"`, `"ipad"`), in a
Turkish-aware lower case. Group tabs show All, Phones, Tablets, Desktop, and Mine when the user has own devices.
Sections take the height they need; the list never scrolls by itself, so put the picker where its parent can scroll.

The "Your own device" form starts at 400 × 860 px, pixel ratio 3, kind Phone, touch on; choosing a kind resets the
touch switch (on for phone and tablet). Saving calls `addDevice` with a corner radius and camera that suit the kind,
switches to the Mine group and selects the new device. An own device has a remove button; removing the selected one
sets the value to `""`.

## Props

- `value` / `bind:value` — the selected device id; `""` means "Fit the panel". `onChange(id)` reports each choice.
- `landscape` — a value or `bind:landscape`. When given, a Portrait / Landscape switch appears and the silhouettes and
  sizes turn. A signal object is also written by the switch (pass the same signal object to DevicePreview); a plain value
  only drives the look.
- `fit` — `true` shows a "Fit the panel" button (value `""`) in the top row; a string is used as its text instead.
- `devices` — the list to show. Default: the catalog and the user's own devices (`allDevices()`). Reactive.
- `group` — the group shown first: `"all"` (default), `"phone"`, `"tablet"`, `"desktop"`, `"mine"`, or a signal of it
  to control the tabs from outside.
- `search` — `false` hides the search field. Default `true`.
- `create` — `false` hides the "Your own device" button and form. Default `true`.
- `label` — accessible name of the list. Default "Devices" (translated).
- `class` — extra class on the root (`.m-dpick`).

## Example

```tsx
import { DevicePicker, DevicePreview, Popover, Button } from "march/ui";
import { signal, If, Else } from "march";

function PreviewToolbar() {
  let $device = "iphone-15";
  // a signal object: the picker's switch and the preview's rail both write it
  const landscape = signal(false);
  return <div class="preview">
    <Popover trigger={<Button size="sm">Device</Button>} width="lg">
      <DevicePicker bind:value={$device} landscape={landscape} fit="Full width" />
    </Popover>
    {/* "" is "fit the panel": no device frame, the page fills the space */}
    <If when={$device}>{(id) => <DevicePreview device={id} landscape={landscape} controls><Site /></DevicePreview>}
      <Else><Site /></Else>
    </If>
  </div>;
}
```

## Accessibility and keyboard

Every device is a native button inside a list with an accessible name, and the chosen one is marked selected. The
groups and the orientation are Segmented controls: Tab reaches them, the arrow keys move the choice. The search field
is a labelled search box. In the form every field has a visible label, and the remove button of an own device is named
"Remove <name>".

## Common mistakes

- Writing `value={$device}` alone: the picker reads it but cannot write back. Use `bind:value={$device}`, or add
  `onChange={(id) => $device = id}`.
- Passing a plain `landscape={$land}` and expecting the switch to change `$land`: a plain value is only read. Use
  `bind:landscape={$land}` or a `signal(false)` object when the switch should write back.
- Looking for the kiosk under Desktop: the Desktop tab includes `kind: "screen"` devices too, next to
  `kind: "desktop"`; under All they sit in the "Desktop and screens" section.
