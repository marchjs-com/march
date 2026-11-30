`BatteryGauge` shows a charge level in the shape everyone recognises: a battery case with a terminal cap and a fill
(or lit cells) that springs to the level. Its colour tells the state: green when fine, amber when low, red when
critical. While charging a bolt appears, and a rolling percentage sits inside the case or beside it. You give it a
percentage (and, if you have it, whether the device is charging); the component draws, animates and announces it.

## When to use

- The battery of a device, a sensor, a drone, an electric car or a game character's energy: **BatteryGauge**.
- The progress of a task (upload, install): **Progress**, which reads as "how far along", not "how much is left".
- A value on a dial with zones: **Gauge**. Audio level segments: **LevelMeter**.
- A number with a trend for a dashboard card: **StatTile**.

## How it works

`BatteryGauge` runs once and returns a `<div class="m-battery">` with the case, the body, the cap and the readout.

- **The level.** `value` is clamped to 0–100; `null` or a non-number counts as 0. The fill follows on a spring of the
  motion engine (it is a CSS transform, so the spring never causes layout); `motion={false}` or reduced motion puts it
  on the level at once.
- **The state.** At or below `critical` (default 10) the state is `"critical"`; at or below `low` (default 20) it is
  `"low"`; otherwise `"ok"`. The root gets `is-ok`, `is-low` or `is-critical`.
- **The colour.** `success` for ok, `warning` for low, `danger` for critical; while charging an ok battery stays
  `success`. `color` replaces the state colours with your token.
- **Segments.** `variant="segments"` draws 2–10 cells (default 5); full cells are lit and the last one is lit by its
  share, so 50 % of 5 cells is two and a half cells.
- **Orientation.** Horizontal fills from the inline start (right in a right-to-left page); vertical fills from the
  bottom with the cap on top.
- All reactive props (value, charging, thresholds, variant, colour, size) can be signals.

## Props

- `value` — charge in percent, 0–100 (required; live).
- `charging` — shows the bolt and keeps the colour green while ok.
- `low` / `critical` — thresholds in percent. Default 20 / 10.
- `variant` — `"fill"` (default) or `"segments"`.
- `segments` — number of cells for `"segments"`, 2–10. Default 5.
- `orientation` — `"horizontal"` (default) or `"vertical"`.
- `readout` — the percentage `"inside"` (default), `"outside"` (beside the case) or `false`. It is formatted as a
  percentage in the page's language.
- `chargeIcon` — the charging icon (an icon from `march/icons`, a node or text); `false` for none. Default a bolt.
- `color` — a theme colour token for the fill instead of the state colours.
- `size` — length of the long side in px. Default 96.
- `parts` — turn parts off: `cap`, `bolt`, `readout`, `frame`. Live: a getter can change it later.
- `motion` — `false` / `"none"`: no animation.
- `label` — accessible name. Default "Battery".
- `class` — extra class on the root.

## Events

- `onStateChange(state, value)` — the state changed to `"ok"`, `"low"` or `"critical"`. Not called for the first
  state when the component appears.

## Example

```tsx
import { BatteryGauge } from "march/data";
import { For } from "march";
import { toast } from "march/ui";

function DeviceList(props: { devices: () => { id: string; name: string; battery: number; plugged: boolean }[] }) {
  return <ul class="devices">
    <For each={props.devices} key="id">{(d) => <li>
      <span>{d().name}</span>
      {/* warn once when a device drops into the critical state */}
      <BatteryGauge
        value={() => d().battery}
        charging={() => d().plugged}
        variant="segments"
        label={`${d().name} battery`}
        onStateChange={(s) => { if (s === "critical") toast(`${d().name} needs charging`, { kind: "warn" }); }}
      />
    </li>}</For>
  </ul>;
}
```

## Accessibility and keyboard

The root is a `role="meter"` from 0 to 100 named by `label`. Its value text says the state in words ("8%, charging,
critical"), so the state is never told by colour alone. The case, the bolt and the readout are hidden from screen
readers. It is not focusable and has no keyboard interaction.

## Common mistakes

- Passing a 0–1 fraction (`0.8`): the value is a percentage, so this shows 1 % and the critical state.
- Setting `low` below `critical`: the critical check runs first, so the low state disappears.
- Expecting `onStateChange` on mount: it fires only when the state changes.
- Using `color` and expecting low / critical colours to still show: your colour replaces them; the state is still in
  the classes and the spoken text.
