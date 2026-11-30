`toFahrenheit(c)` converts a temperature from degrees Celsius to degrees Fahrenheit: `c × 9 / 5 + 32`. March keeps
temperatures in °C (the `Thermometer` takes °C and converts for display with `unit="F"`); this helper is for the places
where you write a Fahrenheit number yourself: a caption, a tooltip, a CSV export, a sentence in a notification.

## When to use

- Showing a °F figure in your own text next to (or instead of) a Thermometer.
- Sending a temperature to a service that expects Fahrenheit.
- The other direction (°F → °C, for data going into March): `toCelsius`.

To make a Thermometer display Fahrenheit, do not convert the value: keep it in °C and set `unit="F"`. The
component uses this same function internally for its scale and readout.

## Parameters

- `c` — a temperature in °C (`number`). Any finite number.

## Returns

The same temperature in °F as a `number`, unrounded (`toFahrenheit(36.6)` is `97.88000000000001`). Format it for
display (`Intl.NumberFormat`, `toFixed`). `NaN` in gives `NaN` out.

## Example

```tsx
import { Thermometer, toFahrenheit } from "march/data";

function OvenStatus(props: { celsius: number; useImperial: boolean }) {
  // the thermometer converts its own display; the caption is our text, so we convert it here
  const caption = () => props.useImperial
    ? `${Math.round(toFahrenheit(props.celsius))} °F`
    : `${Math.round(props.celsius)} °C`;
  return <figure>
    <Thermometer value={props.celsius} min={0} max={300} unit={props.useImperial ? "F" : "C"} />
    <figcaption>Oven: {caption()}</figcaption>
  </figure>;
}

toFahrenheit(0);    // 32
toFahrenheit(100);  // 212
```

## Common mistakes

- Passing `toFahrenheit(c)` as the Thermometer `value`: the component expects °C, so the column lands far too high.
- Converting a temperature difference: a 5 °C rise is 9 °F more, not `toFahrenheit(5)` (41). Use `diffC × 9 / 5`.
- Showing the raw result: floating point gives `97.88000000000001`; round or format it first.
