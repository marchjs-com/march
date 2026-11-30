`toCelsius(f)` converts a temperature from degrees Fahrenheit to degrees Celsius: `(f − 32) × 5 / 9`. It exists
because `Thermometer` always takes its `value`, `min`, `max` and `zones` in °C, even when it shows a Fahrenheit
scale; a sensor, an API or a user setting that gives you Fahrenheit has to be converted before it reaches the
component.

## When to use

- Feeding a Fahrenheit reading into `Thermometer` (or any March API that expects °C).
- Storing temperatures in one unit (°C) while people enter or import them in °F.
- The other direction (°C → °F, for your own text): `toFahrenheit`.

To only *show* Fahrenheit, you do not need this function at all: pass °C and set `unit="F"` on the Thermometer.

## Parameters

- `f` — a temperature in °F (`number`). Any finite number; negative values are fine.

## Returns

The same temperature in °C as a `number`, unrounded (`toCelsius(100)` is `37.777…`). Round it where you display it,
or let the Thermometer's `format` do it. `NaN` in gives `NaN` out; the function does no checking.

## Example

```tsx
import { Thermometer, toCelsius } from "march/data";

// the weather API reports Fahrenheit; the thermometer works in °C
function Forecast(props: { highF: number; lowF: number }) {
  return <div class="forecast">
    <Thermometer value={toCelsius(props.highF)} unit="F" label="High" />
    <p>Low: {toCelsius(props.lowF).toFixed(1)} °C</p>
  </div>;
}

toCelsius(32);   // 0
toCelsius(212);  // 100
toCelsius(-40);  // -40
```

## Common mistakes

- Converting twice: passing `toCelsius(f)` and also expecting `unit="F"` to convert again. `unit` changes only the
  display.
- Converting a temperature *difference* (a 10 °F rise) with this function: that gives −12.2. A difference converts by
  the factor alone: `diffF × 5 / 9`.
- Rounding before converting back and forth: round only for display, keep the raw number in your data.
