`AnalogClock` draws a 12-hour clock face with hour, minute and second hands, like a wall clock or a watch. Without
props it shows the device's time and ticks once a second. You can show another city's time with an IANA `timeZone`,
or drive it from your own time source (a Date, a timestamp, or a signal of one) for a meeting time, a replay or a
simulation. The second hand either jumps once a second with a small spring, like a quartz watch, or sweeps smoothly.

## When to use

- A clock people read by the angle of the hands: a world-clock row, an office or booking dashboard, a decorative
  watch face: **AnalogClock**.
- A clock read as digits with flipping cards: **FlipClock**. Plain text time in a sentence: format a Date with `Intl`
  (or March's time pipes) instead of drawing a dial.
- A countdown or elapsed time with start / stop controls: a stopwatch or timer component, not a clock face.
- Any other value on a dial: **Gauge**, which AnalogClock is built on.

## How it works

AnalogClock is a Gauge with a 360° scale from 12 o'clock that wraps (0–60) and three Gauge `needles`. The clock turns
the time into hand values and keeps the beat.

- **The time.** On every beat it reads `time` (or `new Date()` when there is none) and splits it into hours, minutes
  and seconds in `timeZone` (through `Intl`). A plain function passed as `time` is read again on each beat; a signal
  also updates the clock when it changes.
- **The beat.** A shared timer fires on each whole second, only while the clock is on screen (an off-screen clock costs
  nothing). With `seconds="smooth"` it also redraws every animation frame while visible.
- **The hands.** Hour and minute hands move without a spring; the second hand springs on each tick (`"tick"`) or is
  redrawn every frame (`"smooth"`). Every hand is kept continuous, so passing 12 or setting the time back takes the
  short way round instead of spinning backwards.
- `motion={false}` or reduced motion: no spring, and a smooth second hand ticks instead.
- When the clock is removed, the timer and the frame loop stop with it.

## Props

- `time` — your time source: a Date, a timestamp in ms, or an accessor / signal of one. Default: the system clock.
- `timeZone` — IANA zone (`"Europe/Istanbul"`, `"Asia/Tokyo"`). Default: the device's zone.
- `seconds` — `"tick"` (default), `"smooth"` or `false` (no second hand).
- `numerals` — `"arabic"` (1–12, default), `"roman"` (I–XII), `"quarters"` (12, 3, 6, 9 only), `"none"`, or your own
  `(hour) => text` (hour is 1–12).
- `hands` — the look of each hand, or `false` to leave it out: `{ hour, minute, second }` with Gauge needle fields
  (`length`, `width`, `tip`, `tail`, `color`, `class`).
- `caption` — text on the dial (a city, a brand); `false` or nothing for none.
- `readout` — `(date) => node`: a small window under the hub (a date, a digital time). Default: none.
- `color` — theme colour token of the second hand. Default `"danger"`.
- `size` — width in px. Default 220.
- `parts` — turn parts off: `face`, `ticks`, `numbers`, `hub`, `glass`, `caption`. Read once.
- `motion` — `false` / `"none"`: hands jump.
- `label` — accessible name before the spoken time. Default "Clock".
- `class` — extra class on the root (`m-clock`, plus `m-clock-tick`, `m-clock-smooth` or `m-clock-none`).

## Events

- `onTick(date)` — called once a second, while the clock is on screen, with the time shown.

## Example

```tsx
import { AnalogClock } from "march/data";
import { For } from "march";

const cities = [
  { name: "Istanbul", zone: "Europe/Istanbul" },
  { name: "London", zone: "Europe/London" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
];

function WorldClocks() {
  return <div class="clock-row">
    <For each={cities} key="zone">{(c) =>
      // each clock shows its own zone; the label makes the spoken name "Tokyo: 9:41 PM"
      <AnalogClock timeZone={c().zone} caption={c().name} label={c().name} seconds="smooth" size={160} />
    }</For>
  </div>;
}
```

## Accessibility and keyboard

The root is a `role="img"` named "<label>: <time>", for example "Clock: 3:45 PM", in the page's language and the
clock's zone. The name changes once a minute, never every second; the dial and its hands are hidden from screen
readers. The clock is not focusable and has no keyboard interaction. With reduced motion the hands jump, but the time
stays correct.

## Common mistakes

- Passing `time={new Date()}` and expecting it to run: a fixed Date shows a fixed time. Leave `time` out for a live
  clock, or pass a function or a signal.
- Writing a city name in `timeZone` (`"Tokyo"`): it must be an IANA identifier (`"Asia/Tokyo"`).
- Expecting `numerals` to hide with `parts.numbers` changed later: `parts` is read once.
- Using `onTick` to drive your own state when the clock is off screen: it fires only while the clock is visible.
