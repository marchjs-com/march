# SeatPicker

Seats and tables on one SVG: a concert hall, a theatre, a cinema, a restaurant or a HADİ event. Price zones colour the
seats, availability changes live (a seat someone else just booked flashes and turns taken), `max`, `minTogether` and
the no-single-gap rule guide the pick, and the view zooms and pans with the wheel, a pinch, a drag or the buttons. A
press on a section glides to it; a minimap shows where you are while zoomed in. Thousands of seats stay fast: they are
drawn once, the SVG has one listener per event (delegation) and a change touches only the seats that changed.

```tsx
import { SeatPicker, seatRows, seatRow, seatTable } from "march/location";

const hall = {
  categories: [{ id: "vip", name: "Sahne önü", price: 1200, color: "brand-orange" }, { id: "std", name: "Salon", price: 650, color: "brand-blue" }],
  shapes: [{ kind: "stage", x: 400, y: 30, w: 360, h: 60, label: "Sahne", shape: "arc" }],
  sections: [
    { id: "front", name: "Sahne önü", category: "vip", rows: seatRows({ labels: "ABC", count: (i) => 14 + i * 2, x: 400, y: 120, curve: 520, gaps: [7], accessible: { A: [1] } }) },
    { id: "hall", name: "Salon", category: "std", rows: seatRows({ labels: "DEFGH", count: 22, x: 400, y: 240, curve: 640 }) },
  ],
};
<SeatPicker plan={hall} bind:value={$seats} status={$live} max={6} minTogether={2} gapRule="warn" />
<SeatPicker plan={{ categories, sections: [{ id: "s", name: "Teras", tables: [seatTable({ id: "t1", label: "1", x: 120, y: 120, chairs: 6, whole: true })] }] }} />
```

## Plan model (JSON)

| Part | Fields |
|---|---|
| `SeatPlan` | `categories`, `sections`, `shapes?`, `bounds?` (default: everything with a margin) |
| `SeatCategory` | `id`, `name`, `price`, `color?` (theme token; default cat-1, cat-2…) |
| `SeatSection` | `id`, `name`, `category?`, `rows?`, `tables?` |
| `SeatRow` | `label`, `seats`, `category?` |
| `SeatTable` | `id`, `label`, `shape` ("round" / "rect"), `x`, `y`, `r?` / `w?` `h?` (half sizes), `seats`, `category?`, `whole?` (only the whole table can be booked) |
| `Seat` | `id`, `label`, `x`, `y`, `category?`, `price?`, `status?` ("available" / "taken" / "held" / "blocked"), `kind?` ("standard" / "accessible" / "companion"), `slot?` (place in the row, aisles counted) |
| `PlanShape` | `kind` ("stage" / "screen" / "exit" / "bar" / "area" / "label"), `x`, `y` (centre), `w?`, `h?`, `label?`, `shape?` ("rect" / "round" / "arc") |

Helpers (plain functions, no DOM): `seatRow({ label, count, x, y, spacing, curve, start, numbering, gaps, aisle, skip,
accessible, companion, status, category, id })`, `seatRows({ labels, count, y, rowGap, curve, … })` (concentric arcs
around one centre), `seatTable({ id, label, x, y, chairs, shape, r, w, h, whole, status, accessible })`,
`planSeats(plan)`, `planBounds(plan)`, `boxOf(points)`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `plan` | `SeatPlan` or `() => SeatPlan` | — | required; redrawn only when the plan changes |
| `value` / `bind:value`, `onChange` | `string[]` | `[]` | picked seat ids |
| `status` | `{ [id]: SeatStatus }` (live) | — | overrides the plan; a seat that turns taken / held flashes, and leaves the pick |
| `max` | number | — | 1: a new pick replaces the old one; else a pick beyond it is refused with a note |
| `minTogether` | number | — | a hint when picked seats are not side by side in runs of this size |
| `gapRule` | `false` / "warn" / "block" | `false` | no single free seat between two occupied ones |
| `isDisabled` | `(seat) => boolean` | — | shown as blocked |
| `currency`, `locale`, `formatPrice` | | "TRY", app locale | Intl currency, or your own text |
| `legend` | boolean or `["categories", "states"]` | both | the states that occur in the plan |
| `summary` | boolean or `(s) => node` | built in | count, removable chips, total |
| `controls` | boolean or `["zoom", "fit"]` | both | IconButtons in the corner |
| `minimap` | boolean | `true` | shown while zoomed in; a press centres the view |
| `zoomOnSection` | boolean | `true` | a press on a section glides to it (again: back to the whole plan) |
| `maxZoom` | number | 6 | |
| `tooltip` | boolean or `(info) => node` | built in | name, category, price, state |
| `rowLabels` | boolean | `true` | row names at both ends |
| `seatShape` | "circle" / "square" | "circle" | |
| `height` | number / CSS length | from the plan's proportions | |
| `label`, `labels` | string, `SeatPickerLabels` | English, translated | every text (names, states, notes, buttons, summary) |
| `motion` | `false` / "none" / `SeatPickerMotion` | on | see Motion |
| `announce` | `false` / `(text) => void` | the announcer | spoken messages |
| `onReject` | `(info, reason) => void` | — | "unavailable", "max", "gap" |
| `disabled`, `readonly` | boolean | — | no picking; the plan can still be explored |
| `color`, `class` | | accent | `color` is a theme token for picked seats |

## Accessibility

The plan is a `role="listbox"` (`aria-multiselectable` unless `max` is 1); each row and table is a `group` named
"Ön, Sıra C"; each seat an `option` with its full name ("Sıra C, koltuk 12, Salon, 450 ₺", plus "tekerlekli sandalye
yeri" / "dolu"), `aria-selected`, and `aria-disabled` when it cannot be picked. One seat is in the Tab order. Arrows move
to the nearest seat in that direction (the drawing is a physical map, so arrows are not mirrored in right-to-left
pages), Home / End to the ends of the row, Page Up / Page Down to the previous / next section, Enter or Space picks, + / −
zoom, 0 shows the whole plan, Escape hides the tooltip. Each pick is announced ("Sıra C, koltuk 12, 450 ₺, seçildi");
notes (max, gap, a seat taken live) are in a status line. States are never colour alone: picked seats carry a tick,
held ones a dashed ring, wheelchair places a glyph.

Turkish texts: `./tr.ts`, registered with `messages("tr", …)` when the component loads.

## Motion

All on the motion engine (`play`, and the engine's `animateValue` loaded with the first zoom), each part replaceable
or off through `motion={{ … }}`; `motion={false}` turns everything off and reduced motion jumps to the end.

| Part | Default |
|---|---|
| `select` | a picked seat pops (scale 1 → 1.45 → 1); the total pops too |
| `enter` + `stagger` | rows and tables fade up one after another when the plan appears (under a second in all) |
| `taken` | a seat taken live: a danger ring grows and fades, the seat fades to taken |
| `reject` | a refused press shakes the seat |
| `glide` | zoom, fit and section changes glide (480 ms, expo); wheel, pinch and drag follow at once |

## Composed of

Tooltip (the popover engine and its look: one bubble moved to the seat under the pointer or the keyboard), IconButton
and Toolbar (zoom controls), Chip (removable seats in the summary); the drag behavior pans.
