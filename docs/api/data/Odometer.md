`Odometer` shows a number on a row of number drums, like the mileage counter of a car, a water or electricity meter,
or a visitor counter. Every drum holds one digit; when the value changes only the drums whose digit changed roll,
upwards when the number grows and downwards when it shrinks. The integer part is padded with leading zeros to a fixed
number of drums and rolls over past the last one (999999 → 000000), fraction drums follow the decimal mark (the
classic red drum), and three looks are built in: metal drums, a lit digital display and flip-clock cards.

## When to use

- A total that only ever grows and should feel physical: distance, energy, visitors, downloads: **Odometer**.
- A number inside a sentence or a card that should animate when it changes, without drums: **CountRoll** (Odometer is
  CountRoll in a drum frame).
- The time on flip cards: **FlipClock** (built on Odometer's `"flip"` look). Letters on a flap board: **SplitFlap**.
- A number people compare at a glance with a target: **StatTile** or **Gauge**.

## How it works

`Odometer` runs once and returns a `<span class="m-odo">` with the drums and an optional unit.

- **The digits.** `drumText` turns the value into the drum text: the absolute value, `digits` integer drums with
  leading zeros (higher digits are dropped, as on a real counter), the locale's decimal mark, then `decimals` fraction
  drums. The fraction is truncated, never rounded up: 12.99 on one decimal drum shows 12.9, because a drum shows a
  tenth only once it has passed.
- **The sign.** A negative number gets a "−" before the drums; it is not a drum.
- **The motion.** The drums are a CountRoll on the motion engine. Each changed drum rolls for `duration` ms, drums
  start `stagger` ms apart, and a change in the middle of a roll continues from the digit that is showing.
  `motion={false}` or reduced motion swaps the digits at once.
- **Live props.** `value`, `digits`, `decimals`, `unit`, `variant`, `size`, `frame`, `color` and `label` may all be
  signals. A new drum count redraws the same value without rolling.

## Props

- `value` — the number (required; live). `null` or a non-finite number shows 0.
- `digits` — integer drums, up to 15. Default 6.
- `decimals` — fraction drums after the decimal mark, 0–6. Default 0. They are drawn in red (the default), like a
  mileage counter's tenths; a `color` gives them that colour.
- `unit` — text or a node after the drums (`"km"`, `"kWh"`); `false`, `null` or `""` for none.
- `variant` — `"mechanical"` (default, metal drums), `"digital"` (a lit display) or `"flip"` (split cards).
- `size` — `"sm"`, `"md"` (default), `"lg"`, or the drum height in px.
- `color` — theme colour token of the lit digits on the `"digital"` look, and of the fraction drums on every look. Default:
  the accent for the digits, red for the fraction drums.
- `frame` — the bezel around the drums. Default true; `false` shows the bare drums.
- `duration` — roll time of one drum in ms. Default 600 (mechanical), 260 (digital), 420 (flip).
- `stagger` — delay between neighbouring drums in ms. Default 40.
- `spoken` — `(n) => text` for screen readers ("12,345.6 kilometres"). Default: the number in the page's language,
  truncated to `decimals`, plus the unit.
- `motion` — `false` / `"none"`: no rolling.
- `label` — accessible name. Default "Odometer".
- `class` — extra classes on the root.

## Example

```tsx
import { Odometer } from "march/data";
import { onCleanup } from "march";

function EnergyMeter(props: { readKwh: () => Promise<number> }) {
  let $kwh = 0;
  // poll the meter every 5 seconds; the drums roll to each new reading
  const timer = setInterval(async () => { $kwh = await props.readKwh(); }, 5000);
  onCleanup(() => clearInterval(timer));

  return <Odometer
    value={$kwh}
    digits={5}
    decimals={2}
    unit="kWh"
    variant="digital"
    color="success"
    label="Energy used"
    spoken={(n) => `${n.toFixed(2)} kilowatt hours`}
  />;
}
```

## Accessibility and keyboard

The counter is a `role="img"` named "<label>: <value> <unit>" in the page's language, for example "Odometer: 12,345.6
km". The drums, the sign and the unit are hidden from screen readers, so the number is read once and never digit by
digit. It is not focusable and has no keyboard interaction. Under reduced motion the digits change without rolling.

## Common mistakes

- Too few `digits` for the value: the high digits are dropped (1,234,567 on 6 drums shows 234567), as on a real
  counter. Give enough drums.
- Expecting rounding: 9.96 with one decimal drum shows 9.9, not 10.0.
- Expecting `color` to leave the fraction drums red: a given colour reaches them too; without `color` they stay red.
- Updating the value many times a second: each change starts a roll. Throttle fast sources, or turn `motion` off.
