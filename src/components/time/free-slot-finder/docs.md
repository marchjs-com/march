# FreeSlotFinder

When can everyone meet? Each attendee is a row on a shared timeline (one day or a few): their busy blocks, the hours
outside their working day (hatched, in their own time zone), and a last row with the stretches where everyone is free
for the chosen length. A Segmented switches the meeting length; the common free times are ranked and offered as Chips,
best first (when nobody-misses-out finds nothing, times where all but one are free, marked "5/6 free"). Picking one
lays a band over every row, glides it on later picks, shows the pick in each other zone's own time and calls `onPick`.

```tsx
<FreeSlotFinder attendees={team} duration={60} workHours={{ start: "09:00", end: "18:00" }} bind:value={$meeting}
  onPick={(slot) => invite(slot)} />
```

The ranking is a pure function you can use without the component:

```ts
import { findFreeSlots } from "march/time";
findFreeSlots([ayseBusy, mertBusy], { duration: 60, from: "2026-03-03T08:00", to: "2026-03-03T20:00",
  workHours: { start: "09:00", end: "18:00" }, step: 15 });
// → [{ start, end, free, total, who, score, rank }, …] best first, never overlapping
```

Options: `duration`, `from`, `to` (a date alone means its midnight / the end of that day), `workHours` (one for
everyone or one per person, each `{ start, end, days?, timeZone? }`), `step` (default 15), `timeZone` (the clock of the
busy times), `quorum` (default everyone), `limit` (default 6), `hours` (daily hours on the shared clock). The score
weighs how many are free, breathing room to the next busy block, round start times and earlier days. `freeAt` (who is
free at each step) and `atWork` are exported as well.

## Props

| Prop | |
|---|---|
| `attendees` | `{ name, busy: [{ start, end, title? }], workHours?, timeZone?, src?, color?, id? }`. |
| `duration` / `onDuration` | Meeting length in minutes (default 60) and the switch's callback. |
| `durations` | Lengths offered. Default `[30, 45, 60, 90]`; false hides the switch. |
| `date` / `days` | First day (default today) and number of days (default 1). |
| `dayStart` / `dayEnd` | Hours on the timeline. Default 8 and 20. |
| `step` | Minutes between candidate start times. Default 15. |
| `workHours` | Working hours of attendees without their own. Default none (any time). |
| `timeZone` | IANA zone of the timeline and the busy times. Default the viewer's. |
| `quorum` | How many must be free. Default everyone. |
| `fallback` | Suggest all-but-one times when nothing fits everyone. Default true. |
| `limit` | Most suggestions. Default 6. |
| `value` / `setValue` / `onChange` | The picked `{ start, end }` or null; `bind:value`. Picking the same chip again clears it. |
| `onPick` | Called with the suggestion picked (with `free`, `total`, `who`, `rank`). |
| `ruler` / `common` / `avatars` | The TimeRuler, the "everyone free" row, the avatars on top. Each default true. |
| `renderChip` | Content of a suggestion chip, `(slot) => node`. |
| `color` | Theme colour token of the free stretches and the band. Default the accent. |
| `locale` | Date locale. Default the app locale. |
| `labels` | Every text (see `FreeSlotFinderLabels`), including the length format `minutes(m)`. |
| `motion` | true (default), false, or `{ band, chips, free }` (band: false or your own keyframes). |
| `label` | Accessible name. Default "Find a time". |
| `class` | Extra classes on the root. |

## Accessibility

- The finder is a labelled section; each day is a labelled group. A row's track is an image whose name lists the busy
  times ("Ayşe: busy 9:00–10:00, 13:00–14:00"), so the picture is spoken too.
- The length switch is a Segmented (arrow keys). The suggestions are toggle Chips (`aria-pressed`) in a labelled list;
  arrow keys move between them, Tab leaves. Focusing a chip previews its band like hovering does.
- A pick is announced ("Picked: Tue 3 Mar, 10:00 – 11:00, Everyone free").

## Motion

On the engine (`play`), honouring reduced motion and global speed / pause; `motion={false}` turns everything off:
the band sweeps in on the first pick and glides (moves and stretches) to later ones; suggestion chips pop in one after
another when the length changes; the "everyone free" stretches grow in.
