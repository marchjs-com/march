`Altimeter` draws an aircraft's three-pointer altimeter. One dial numbered 0–9 carries three hands that turn at three
speeds: the long hand counts hundreds (one turn per 1,000), the short wide hand thousands (one turn per 10,000) and
the thin pointer with a wedge tip ten-thousands (one turn per 100,000). A small window at 3 o'clock (the Kollsman
window) shows the pressure setting with rolling digits. You give it an altitude; it works out where every hand points,
and a climb of 5,000 ft spins the long hand five full turns on a spring, as the real instrument does.

## When to use

- A flight simulator, drone or balloon telemetry, a game cockpit, or any screen where an altitude should look like
  the instrument pilots know: **Altimeter**.
- Elevation on a hiking or cycling dashboard where people want an exact number: a **StatTile** or an **Odometer**
  reads faster than three hands.
- A general value on a dial (speed, load): **Gauge**. A heading: **Compass**. Pitch and bank: **AttitudeIndicator**.

## How it works

Altimeter is a Gauge with a wrapping 0–1000 scale (`sweep={360}`, `start={0}`, `wrap`) and three Gauge `needles`. It
only adds the hand ratios, the pressure window and the spoken text.

- The altitude is read from `value` (live); `null`, `undefined` or a non-number counts as 0. The hundreds hand gets the
  altitude itself, the thousands hand the altitude ÷ 10 and the ten-thousands pointer the altitude ÷ 100. Because the
  scale wraps, 12,500 puts the long hand at 5 after twelve whole turns.
- Each hand springs to its value on the motion engine; a new altitude in the middle of a move retargets from where the
  hands are. `motion={false}` or reduced motion puts them on the value at once.
- The pressure window sits in Gauge's readout slot: a CountRoll whose digits roll, followed by the unit. `"hPa"` shows
  whole numbers, `"inHg"` two decimals, both without thousands separators.
- The inner Gauge is hidden from assistive technology; the root carries the spoken altitude.

## Props

- `value` — the altitude in `unit` (required; live).
- `unit` — the altitude unit printed on the dial and spoken. Default `"ft"`. It does not convert anything: give the
  altitude in this unit.
- `pressure` — the pressure setting in the window (`1013`, `29.92`); `null` or leaving it out hides the window.
- `pressureUnit` — `"hPa"` (default) or `"inHg"`.
- `caption` — text on the dial. Default `"ALT · <unit>"`; `false` for none.
- `hands` — the look of each hand: `{ hundreds, thousands, tenThousands }`, each with Gauge needle fields `length`,
  `width`, `tip`, `tail`, `color`, `class`. Your values override the built-in shapes.
- `color` — theme colour token of the ten-thousands pointer. Default `"warning"`.
- `size` — width in px. Default 220.
- `parts` — turn parts off: `face`, `ticks`, `labels`, `caption`, `hundreds`, `thousands`, `tenThousands`, `window`,
  `hub`, `glass`. The hands and the window follow later changes of `parts`; the dial parts are read once.
- `motion` — `false` / `"none"`: no animation.
- `label` — accessible name. Default "Altimeter".
- `class` — extra class on the root.

## Example

```tsx
import { Altimeter } from "march/data";
import { Button } from "march/ui";

function Cockpit(props: { altitudeFt: () => number; qnh: () => number }) {
  let $metric = false;
  // the component never converts: convert the value yourself and change the unit with it
  const shown = () => ($metric ? props.altitudeFt() * 0.3048 : props.altitudeFt());
  return <section class="cockpit">
    <Altimeter
      value={shown}
      unit={() => ($metric ? "m" : "ft")}
      pressure={props.qnh}
      hands={{ hundreds: { color: "warning" } }}
      size={240}
    />
    <Button on:click={() => { $metric = !$metric; }}>{$metric ? "Show feet" : "Show metres"}</Button>
  </section>;
}
```

## Accessibility and keyboard

The root is a `role="img"` named, for example, "Altimeter: 12,500 ft, 1013 hPa". The name is updated at most four
times a second, so a climbing aircraft does not flood a screen reader, and the three hands are never read as three
separate numbers. It is not focusable and has no keyboard interaction. Motion stops under reduced motion.

## Common mistakes

- Changing `unit` and expecting the hands to convert: `unit` is only a label. Convert `value` yourself.
- Using `hands.hundreds.value`: hands take only a look; their values always come from `value`.
- Passing the pressure as text (`"1013 hPa"`): pass the number and set `pressureUnit`.
- Hiding the window with `pressure={0}`: zero is shown as "0". Use `null` or `parts={{ window: false }}`.
