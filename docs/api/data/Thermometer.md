`Thermometer` draws a glass thermometer: a liquid column that rises and falls on a spring, a scale beside the tube in
°C or °F (or both, one on each side), coloured zones that also tint the liquid, and a rolling readout under the bulb.
It suits weather cards, smart-home rooms, server or engine temperatures and a fever chart. Values are always given in
°C; `unit="F"` changes only what is shown (scale, readout, spoken value), with round Fahrenheit ticks.

## When to use

- A temperature shown as a physical reading: **Thermometer**.
- A temperature over time: a **LineChart**.
- A value on a round dial (speed, pressure): **Gauge**.
- A fast-moving level (audio, load): **LevelMeter**.
- Just the number in a sentence or a card: format it and use **StatTile**.

## How it works

`Thermometer` runs once and renders an SVG (`viewBox 0 0 100 240`, hidden from screen readers) plus a readout, inside
a `role="meter"` root.

- `value` is read live. It is clamped to 5 degrees beyond `min`…`max`, so an out-of-range reading shows a column a
  little past the end instead of disappearing. `null` / `undefined` puts the column at `min`.
- The column follows the value on a spring of the motion engine; a new value retargets the spring mid-move. With
  `motion={false}` / `"none"` or reduced motion it stands on the value at once.
- The scale is computed in the unit it shows: on a °F scale the ticks are round Fahrenheit numbers (0, 20, 40…), then
  placed at their °C position. Major ticks get labels; a minor tick sits halfway between. `step` sets the major step
  of the main scale; without it a round step for about 8 ticks is chosen.
- `zones` are drawn as thin coloured bands beside the tube. Unless `color` is set, the liquid takes the colour of the
  zone the value is in, else the `danger` red.
- The readout is a `CountRoll` that rolls its digits to the new value (no rolling under still motion).
- The spoken value is throttled to four updates a second, so a live sensor does not flood a screen reader.

## Props

- `value` — the temperature in °C. Required. A number, signal or accessor.
- `unit` — `"C"` (default) or `"F"`: the unit of the scale, the readout and the spoken value.
- `secondary` — `true` adds a second scale in the other unit on the right. Default `false`.
- `min` / `max` — the scale range in °C. Default −30 and 50. A `max` not above `min` becomes `min + 1`.
- `zones` — coloured bands in °C: `[{ from, to, color }]`, `color` a theme colour token. Clamped to the scale.
- `color` — theme colour token of the liquid, instead of the zone colour.
- `step` — major tick step in the shown unit. Default: about 8 round ticks.
- `format` — `Intl.NumberFormat` options for the readout and the spoken value. Default: at most one decimal.
- `label` — accessible name. Default "Temperature" (translated).
- `size` — height in px. Default 220.
- `parts` — turn parts off: `tube`, `ticks`, `labels`, `zones`, `secondary`, `readout`, `glass` (the shine line).
  Read once.
- `motion` — `false` or `"none"`: no spring, the column jumps.
- `class` — extra classes on the root (`m-thermo`).

The helpers `toFahrenheit(c)` and `toCelsius(f)` are exported for converting your own values.

## Example

```tsx
import { Thermometer, toCelsius } from "march/data";

function RoomCard(props: { name: string; reading: number }) {
  return <article class="room">
    <h3>{props.name}</h3>
    <Thermometer
      value={props.reading}
      min={-10} max={40}
      // the liquid turns blue when freezing and red when hot
      zones={[
        { from: -10, to: 0, color: "info" },
        { from: 18, to: 24, color: "success" },
        { from: 28, to: 40, color: "danger" },
      ]}
      label={`${props.name} temperature`}
      size={180}
    />
  </article>;
}

// a sensor that reports Fahrenheit: convert to °C, show °F with a °C scale on the other side
function Greenhouse(props: { fahrenheit: number }) {
  return <Thermometer value={toCelsius(props.fahrenheit)} unit="F" secondary format={{ maximumFractionDigits: 0 }} />;
}
```

## Accessibility and keyboard

The root is a `role="meter"` named by `label`, with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and
`aria-valuetext` ("23.5 °C") in the shown unit. The drawing and the rolling digits are hidden from assistive
technology; the meter says the same. It is not focusable and has no keyboard interaction. Zones are colour only: if a
zone carries meaning ("too hot"), say it in text next to the thermometer as well.

## Common mistakes

- Passing Fahrenheit to `value` with `unit="F"`: `value` is always °C. Convert with `toCelsius` first.
- Setting `min` / `max` in Fahrenheit for a °F display: the range is in °C too.
- Expecting `step` to apply to the secondary scale: it sets only the main scale; the other unit picks its own step.
- Giving `color` or a zone's `color` a CSS colour: they take theme colour tokens (`"info"`, `"brand-orange"`).
- Changing `parts` after the first render: it is read once.
