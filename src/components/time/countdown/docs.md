# Countdown

Counts down to a moment: an event that starts soon, a sale that ends, a launch. `to` takes an ISO time with its
offset (`"2026-12-31T21:00:00+03:00"`), epoch ms or a Date. Choose the units (a missing unit's time moves into the next
smaller one) and the look: split-flap cards, rolling digits, a ring per unit or plain text. Leading units that are 0
collapse. When the time comes the units give way to an end slot with a short celebration; `onEnd` fires once.

```tsx
<Countdown to="2026-12-31T21:00:00+03:00" onEnd={() => $live = true} />
<Countdown to={$start} variant="roll" units={["hours", "minutes", "seconds"]} size="lg" />
<Countdown to={$start} variant="ring" labels={{ name: "Kapıların açılmasına" }} end={<Badge tone="success">Kapılar açık</Badge>} />
<Countdown to={$start} variant="plain" now={() => Date.now() + serverOffset} motion={false} />
```

## Props

| Prop | |
|---|---|
| `to` | The moment counted down to: ISO time with offset, epoch ms or a Date (it may be live). |
| `variant` | "flip" (default), "roll", "ring" or "plain". |
| `units` | The units shown, from `["days", "hours", "minutes", "seconds"]` (default all). |
| `collapse` | Hide leading units that are 0. Default true. |
| `size` | sm, md (default), lg or xl. |
| `showLabels` | Unit words under the numbers. Default true. |
| `labels` | Your own texts: `days` / `hours` / `minutes` / `seconds` (a word or `(n) => word`), `name` (accessible name, default "Time left"), `ended` (default "It's time!"). Turkish built in: gün / saat / dakika / saniye. |
| `separator` | Between units: text or a node. Default ":" for flip and roll, none for ring and plain; `false` none. |
| `format` | `(n, unit) => text` for a number. Default two digits (plain: as is). |
| `end` | Shown when the time comes: a node, `() => node`, or `false` to keep the zeros. Default the `ended` text with a glow. |
| `onEnd` | Called once when the time comes (also at mount when it is already past). |
| `now` | The clock, `() => epoch ms` (default Date.now): server time or a test clock. |
| `motion` | `false` / "none": no motion. An object: `digits` (false: no flip / roll), `duration` (ms of one change, default 600), `end` (false, or your own `(el) => …`). |
| `class` | Extra classes on the root. |

Class hooks: `m-cd`, `m-cd-<variant>`, `m-cd-<size>`, `is-ended`, `m-cd-units`, `m-cd-unit`, `m-cd-<unit>`, `m-cd-value`,
`m-cd-label`, `m-cd-sep`, `m-cd-card`, `m-cd-half`, `m-cd-end`, `m-cd-glow`, `m-cd-end-text`. The flip card colors:
`--m-cd-card`, `--m-cd-card-text`.

## Accessibility

- The root is `role="timer"`, named "<name>: 3 days, 4 hours, 5 minutes, 6 seconds". The moving digits are hidden from
  screen readers.
- A polite live region says the time once a minute (and "Less than a minute" once in the last minute), never every
  second; at the end it says the end text.
- The timer pauses while the page is hidden and catches up from the clock on return.

## Motion

- flip: the old upper half folds down and the new lower half folds in; roll: only the changed digits roll (CountRoll);
  ring: the ring arc eases (ProgressRing).
- The end: the end slot springs in and a glow ring spreads twice (`celebrateEnd`, exported). Replace it with
  `motion={{ end: (el) => … }}` or turn it off with `motion={{ end: false }}`.
- All on the motion engine (global speed, pause all); reduced motion or `motion={false}` swaps at once.
