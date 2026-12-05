# WorldClock

The time in several cities at once: analog dials (AnalogClock), flip cards (FlipClock) or big digits. Each city shows
its name, a sun or a moon for day and night (its card dims at night), the date, and how far it is from your own zone
("+3 h", "−8 h · Yesterday", "Same time"). With `editable`, people add a city with TimeZonePicker and remove one with
its ×; the list is yours through `bind:zones`. A team page, a support desk, a trip planner.

```tsx
import { WorldClock } from "march/time";

<WorldClock zones={["Europe/Istanbul", "America/New_York", "Asia/Tokyo"]} />
<WorldClock variant="digital" layout="list" hour12 bind:zones={$cities} editable />
<WorldClock variant="flip" zones={[{ zone: "Europe/Berlin", label: "Berlin office" }]} reference="Europe/Istanbul" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `zones` | `(string \| { zone, label })[]` | Istanbul, London, New York, Tokyo | `bind:zones` |
| `variant` | `"analog"` · `"digital"` · `"flip"` | `"analog"` | |
| `layout` | `"grid"` · `"list"` | `"grid"` | |
| `hour12` | `boolean` | | AM / PM |
| `seconds` | `boolean` | analog / flip: `true`, digital: `false` | |
| `reference` | time zone | the device's | the differences are counted from it |
| `time` | `Date \| number` | now | a fixed instant (a meeting planner) |
| `editable` | `boolean` | | add with TimeZonePicker, remove with × |
| `size` | `number` | `120` | dial size (analog) |
| `labels` | `{ same, tomorrow, yesterday, add, remove, day, night, label }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | hands spring, cities pop in |
| `class` | | | |

`zoneDiff(zone, reference, ms)` gives `{ hours, days }` the same way.

## Accessibility

The cities are a named list; every dial is an image named by its city (AnalogClock / FlipClock speak the time), and the
digital time is plain text. Day and night are words in the icon's title and the difference is written ("+3 h ·
Tomorrow"), never colour alone. Remove buttons are named "Remove Tokyo". The clocks tick only while on screen.

## Composed of

AnalogClock, FlipClock (the faces), TimeZonePicker (add a city), IconButton (remove); secondBeat (ui/clock) and the
zone maths of TimeZoneConverter.
