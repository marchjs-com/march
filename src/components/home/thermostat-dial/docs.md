# ThermostatDial

A thermostat on the Gauge dial. The main needle is the target: drag around the dial, use the arrow keys, or press − and
+ (half degrees in Celsius, whole ones in Fahrenheit). A second, short needle shows the room's temperature now, and the
arc between the two glows orange while heating and blue while cooling. The target sits big in the middle; a line under
it says what the thermostat does ("Heating to 22.5°", "Holding at 21°"); a switch picks heat, cool, auto or off. The
needles spring to new values; `onCommit` fires once a change is finished.

```tsx
import { ThermostatDial } from "march/home";

<ThermostatDial bind:value={$target} current={$roomTemp} bind:mode={$mode} />
<ThermostatDial unit="F" value={70} current={66} modes={["heat", "off"]} onCommit={(s) => hvac.set(s)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` | `number` | `21` | the target; `bind:value` |
| `current` | `number` | | the room now (the short needle) |
| `mode` | `heat` `cool` `auto` `off` | `heat` | `bind:mode` |
| `modes` | modes | all four | `[]` hides the switch |
| `unit` | `"C"` · `"F"` | `"C"` | |
| `min` / `max` / `step` | `number` | 10 / 30 / 0.5 (°F: 50 / 86 / 1) | |
| `size` | `number` | `240` | dial width in px |
| `disabled` | `boolean` | | |
| `onCommit` | `({ value, mode }) => void` | | a change is finished |
| `labels` | `{ label, now, warmer, cooler, mode, heat, cool, auto, off, heating(t), cooling(t), holding(t), isOff }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | needles spring |
| `class` | | | |

`thermostatAction(mode, target, current)` gives "heating", "cooling", "holding" or "off".

## Accessibility

The dial is a slider named "Thermostat" that speaks "22.5°, Now 20°". Arrow keys move one step, Page Up / Down four,
Home / End to the ends; in "off" it is disabled. The status line is a polite live region and says the action in words.
The − / + buttons are named "Cooler" / "Warmer"; the mode switch is a named radio group.

## Composed of

Gauge (the dial and both needles), IconButton (− / +), Segmented (mode).
