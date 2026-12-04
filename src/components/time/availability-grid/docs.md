# AvailabilityGrid

Days across, time slots down: one grid for three jobs. In **paint** mode people mark when they are free by pressing and
dragging over the cells (a press on a painted cell erases instead); the value is a list of merged `{ start, end }`
ranges in local wall time ("YYYY-MM-DDTHH:mm"). In **group** mode it shows `people` as a heat map: the more people free,
the stronger the accent; hovering or focusing a cell lists who is free and who is busy, and the best runs glow. In
**book** mode it shows bookable `slots` with a capacity; full ones are struck through, picking one sets the value and
calls `onBook`. Dates and times are formatted with Intl; `timeZone` names the zone of the times and, when the viewer is
elsewhere, every row also shows the viewer's own time.

```tsx
<AvailabilityGrid bind:value={$free} from="2026-03-02" days={5} startHour={9} endHour={21} />
<AvailabilityGrid mode="group" people={organizers} from="2026-03-02" days={7} best={3} timeZone="Europe/Istanbul" />
<AvailabilityGrid mode="book" slots={coachSlots} bind:value={$booking} onBook={(slot) => api.book(slot.id)} />
```

The helpers it uses are exported too: `toWall` / `fromWall` (a local time as minutes and back), `shiftZone(wall, from,
to)`, `zoneName`, `localZone`, `rangeText` (zone offsets: TimeZoneConverter's `zoneOffset`).

## Props

| Prop | |
|---|---|
| `value` / `setValue` / `onChange` | The painted (paint) or booked (book) ranges; `bind:value`. |
| `mode` | "paint" (default), "group" or "book". |
| `from` / `days` | First day (default today) and number of days (default 7). |
| `dates` | Your own list of days; wins over `from` / `days`. |
| `weekdays` | Only these weekdays (0 = Sunday … 6 = Saturday). |
| `weekly` | A typical week: weekday names only, no dates in the header. |
| `slot` | Minutes per row. Default 30. |
| `startHour` / `endHour` | Hours shown. Default 9 and 18. |
| `timeZone` | IANA zone of the times (default the viewer's); its short name sits in the corner. |
| `viewerTimeZone` | The viewer's zone (default the browser's); rows show its time when it differs. |
| `people` | Group mode: `{ name, src?, color?, available: [{ start, end }] }`. |
| `best` | Group mode: how many best runs glow. Default 3; 0 or false: none. |
| `details` | Group mode: the who-is-free panel: true (default), false, or `(info) => node`. |
| `slots` | Book mode: `{ start, end, capacity?, taken?, label?, id?, data? }` (capacity default 1). |
| `onBook` | Book mode: called with the slot picked. |
| `renderSlot` | Book mode: content of a slot's first cell, `(slot, { left, picked }) => node`. |
| `disabled` / `readonly` | Nothing can be painted or booked. |
| `color` | Theme colour token of painted / free cells. Default the accent. |
| `legend` | The key under the grid. Default true. |
| `help` | The hint under the grid: true (the mode's text), false, or your own node. |
| `locale` | Date locale. Default the app locale. |
| `labels` | Every text (see `AvailabilityGridLabels`): names, counts, "Best time", "Full", the zone corner… |
| `motion` | true (default), false, or `{ paint, heat, glow, book }` (each false or your own keyframes where it takes them). |
| `label` | Accessible name of the grid. Default "Availability". |
| `class` | Extra classes on the root. |

## Accessibility

- The grid is a `role="grid"` with column headers (days), row headers (times) and `gridcell`s; one Tab stop, the arrow
  keys move (mirrored in right-to-left), Home / End go to the row's ends, PageUp / PageDown four rows.
- Paint: `aria-multiselectable`, each cell says its day, time and "Available" / "Unavailable" (`aria-selected`); Space
  or Enter toggles, Shift+arrows stretch a rectangle from where Shift went down. Changes are announced.
- Group: each cell says how many of how many are free; focus shows the panel with the names, so keyboard users get what
  the hover shows.
- Book: cells without a slot or with a full slot are `aria-disabled`; Enter / Space books; the booking is announced.
- Colour is never the only sign: counts are spoken and listed, full slots are struck through, best runs carry a label.

## Motion

On the engine (`play`), all honour reduced motion and global speed / pause; `motion={false}` turns them off:
paint washes the new cells in from the press outwards, erased cells shrink away; the group heat fades in column by
column and fades between levels when people change; the best runs glow in one after another and the first one
breathes; a booked slot pops. Pass `motion={{ paint: [...] }}` or `{ book: [...] }` for your own keyframes.
