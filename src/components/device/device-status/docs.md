# DeviceStatus

The battery and the connection at a glance, like the status bar of a phone. Signal bars show the connection: Wi-Fi
and wired full, 4G three, 3G two, 2G one, and empty bars with a slash when offline; its name sits beside them, with a
"Data saver" mark when the person asked to save data. A BatteryGauge shows the level (springing to it), charging and
the low and critical colours. Use it in a kiosk, a field app, a dashboard of devices, or to explain why a video starts
in low quality.

The values come from the device manager (`navigator.getBattery`, `navigator.connection`, the online / offline events)
or from your props (a native shell, a demo, another device). Where the browser does not tell (Safari and Firefox share
neither the battery nor the connection type), it says "unknown" and never guesses.

```tsx
import { DeviceStatus } from "march/device";

<DeviceStatus />
<DeviceStatus variant="detail" />
<DeviceStatus battery={{ level: 0.18, charging: false }} network={{ type: "cellular", effectiveType: "3g", saveData: true }} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `show` | `("network" \| "battery")[]` | both | |
| `battery` | `{ level, charging } \| null` | the device's | `null`: unknown |
| `network` | `{ type, effectiveType, downlink, rtt, saveData }` | the device's | |
| `online` | `boolean` | the browser's | |
| `variant` | `"pill"` · `"detail"` | `"pill"` | `detail`: a list with speed (Mbit/s) and latency (ms) too |
| `labels` | `{ wifi, wired, cellular, offline, online, unknown, saveData, battery, charging, speed, latency, connection }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the battery's spring |
| `class` | | | |

`signalBars(network, online)` gives the bar count (0–4) the same way.

## Accessibility

The whole is a group named "Device status" with one polite status line ("4G, Battery 82%, Charging") that speaks when
something changes; the drawn bars and gauge are hidden from screen readers to avoid saying it twice. Offline is written
in words and in the danger colour, never by colour alone.

## Composed of

BatteryGauge (march/data); the device manager for the values.
