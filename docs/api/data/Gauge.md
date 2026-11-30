`Gauge` draws a dial with a needle, like the speedometer of a car, a studio VU meter or the face of a watch. You give
it a number (or a signal holding one) and a scale (`min` / `max`); it draws the arc, the ticks with their labels, the
needle, a hub and a digital readout under the needle, and moves the needle with spring physics whenever the value
changes. Coloured `zones`, a `redline`, a `peak` marker, extra `needles`, a full-circle scale that wraps and a scale that
turns under fixed needles make it the dial that March's other instruments (AnalogClock, Compass, Altimeter,
AttitudeIndicator) are built from.

## When to use

- One live number that has a sensible range and is read at a glance: CPU load, download speed, a speed, engine revs,
  a temperature: **Gauge**.
- The loudness of a microphone or an audio element as a needle: **Gauge** with `variant="vu"` and `source`.
- A loudness as LED segments with clip and peak lights: **LevelMeter**.
- A task that goes from 0 to done: **Progress** (a bar), not a dial.
- A battery's charge: **BatteryGauge**. A heading: **Compass**. The time: **AnalogClock**.
- Exact numbers that people compare or copy: a **StatTile** or a table reads better than a needle.

## How it works

`Gauge` runs once and returns a `<div class="m-gauge">` holding an SVG dial (200 viewBox units wide) and an HTML
readout. Almost every prop accepts a plain value or an accessor / signal, and only the affected path or attribute is
redrawn when it changes.

- **The value.** `value` is clamped to `min`…`max` (unless the scale wraps). `null` / `undefined` means `min`. If
  `max` is not above `min`, the scale becomes `min`…`min + 1`.
- **The needle** follows the value on the motion engine: `needle="spring"` (default, a little overshoot), `"vu"`
  (the 300 ms ballistics of a VU meter) or `"none"` (jumps). A change in the middle of a move retargets from where the
  needle is. `motion={false}` or the user's reduced-motion setting puts the needle on the value at once.
- **Looks** (`variant`, fixed at creation): `"speedometer"` (270°, 0–100, default), `"tachometer"` (0–8000, labels in
  thousands, caption "×1000 r/min", redline at 81.25 % of the scale), `"half"` (180°) and `"vu"` (−20…+3 dB on a scale
  that is linear in voltage, so the dB marks crowd towards the top; redline at 0 dB; no readout, no hub).
- **Ticks** default to a round step (1, 2, 2.5 or 5 × a power of ten, see `dialStep`) with 4 minor ticks between
  majors. Ticks and labels at or past the redline turn red; past it the root gets `is-redline` and the face glows.
- **Audio.** With `source`, the needle shows the source's loudness; `march/audio` is loaded only then (a gauge of a
  plain number never downloads it) and samples only while the gauge is on screen. Removing the source returns to
  `value`.
- **Full circles.** `sweep={360}` with `start` (degrees clockwise from 12 o'clock where `min` sits) turns on `wrap`:
  values are not clamped and go round, so 1250 on a 0–1000 dial is one turn plus 250. `turn` rotates the whole scale
  (track, zones, ticks, labels, peak mark) under fixed needles.
- **Cleanup.** The springs, the peak timer and the audio subscription belong to the gauge's owner and stop when it
  is removed.

## Props

- `value` — the number shown (live). Ignored while `source` is set.
- `source` — an audio source (`"mic"`, `"demo"`, a media element, a stream, or a 0–1 accessor). On `vu` the level is
  shown in dB, with level 0.5 as 0 dB.
- `min` / `max` — the scale. Default 0 / 100 (tachometer 0 / 8000, vu −20 / +3).
- `variant` — `"speedometer"` (default), `"tachometer"`, `"half"`, `"vu"`. Not reactive.
- `zones` — coloured bands `[{ from, to, color }]` with theme colour tokens (`"success"`, `"warning"`, `"brand-blue"`…);
  clamped to the scale.
- `redline` — where the red zone starts (a red band from there to `max` is added); `false` for none.
- `peak` — `true` keeps a marker at the highest value seen; a number puts the marker on that value. Default off.
- `peakHold` — ms a held peak stays before it falls back to the current value; `0` (default) keeps it.
- `ticks` — `{ step, values, minor, labels }` or `false`. `values` lists the exact majors; `labels` is `false` or a
  function `(v) => text`.
- `needle` — `"spring"` (default; `"vu"` on the vu look), `"vu"`, `"none"`.
- `needles` — more needles: `[{ value, label, color, length, width, tip, tail, move, silent, class }]`. A rebuilt
  array keeps the same needle nodes and their motion. Without `value` only these are drawn.
- `readout` — `true` (a rolling CountRoll number), `"odometer"` (number drums), a node, or `(value) => node`; `false`
  hides it. Default true (vu: false).
- `unit` — text under the readout and in the spoken value (`"km/h"`, `"%"`).
- `format` — `(v) => string` or `Intl.NumberFormat` options for the readout and the spoken value. Default: whole
  numbers in the page's language.
- `caption` — text printed on the dial; `false` for none.
- `size` — width in px. Default 220 (half 240, vu 260).
- `sweep` — angle of the scale, 90–360°. `start` — where `min` sits. `wrap` — circular scale (default on a 360° sweep).
- `turn` — degrees the scale turns clockwise (a compass rose: `turn={-heading}`).
- `inlay` — your own node or function drawn on the face, under the scale and the needles.
- `parts` — turn parts off: `face`, `track`, `arc`, `zones`, `ticks`, `labels`, `caption`, `needle`, `needles`, `hub`,
  `peak`, `readout`, `glass`, `inlay`. Live: a getter (or signal) can turn parts on and off later; a part is drawn
  anew only when its own switch flips.
- `color` — theme colour token of the needle and the value arc. Default: the accent.
- `motion` — `false` / `"none"`: no animation.
- `label` — accessible name. Default "Gauge".
- `class` — extra class on the root.

## Events

- `onPeak(value)` — a new highest value while `peak` is `true` (not for the very first value).
- `onRedline(on, value)` — the value entered (`true`) or left (`false`) the red zone.

## Example

```tsx
import { Gauge } from "march/data";

function ServerLoad(props: { cpu: () => number; avg: () => number }) {
  let $alarm = false;
  return <div class="panel">
    {/* a half dial: green / amber bands, red from 85 %, a needle for the 5-minute average */}
    <Gauge
      variant="half"
      value={props.cpu}
      unit="%"
      label="CPU load"
      zones={[{ from: 0, to: 60, color: "success" }, { from: 60, to: 85, color: "warning" }]}
      redline={85}
      peak
      peakHold={5000}
      needles={[{ value: props.avg, label: "Average", color: "info", length: 0.7 }]}
      onRedline={(on) => { $alarm = on; }}
    />
    <p class:alert={$alarm}>{$alarm ? "Load is in the red zone" : "Load is normal"}</p>
  </div>;
}
```

## Accessibility and keyboard

The root is a `role="meter"` with `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext` ("72 %,
Average 55 %"), named by `label`. The spoken value changes at most four times a second, so a live needle never floods
a screen reader; the SVG itself is hidden from assistive technology. The gauge is not focusable and has no keyboard
interaction: it only displays. The red zone is told by the value and the red ticks, not by colour alone.

## Common mistakes

- Passing `value={$speed.peek()}` or a plain number copied once: the needle never moves. Pass the signal or a function.
- Expecting `variant` to change later: it is read when the gauge is created (`parts` is live).
- Setting `value` and `source` together and wondering why `value` is ignored: the source wins while it is set.
- Forgetting `unit` and `label`: the screen reader then hears "Gauge: 72" with no meaning.
- Drawing a clock or a compass by hand on top of Gauge: use AnalogClock or Compass, which already set `sweep`,
  `wrap`, `needles` and `turn` for you.
