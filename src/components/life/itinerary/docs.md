# Itinerary

A trip, day by day. Each day is a Disclosure with its date, its title and how many stops it has; inside, the stops sit
on a Timeline: the time (or a range), an icon for the kind (flight, train, drive, stay, food, sight, event, or your
own), the title, the place, a note, and the way to the next stop ("35 min walk"). With `onPlace` the place is a button
(open it on a map). With `now`, stops that are over go quiet, the current one gets a pulsing "Now" and today's day
opens with a ring. The stops wave in when a day opens. A trip planner, a conference schedule, a school excursion.

```tsx
import { Itinerary } from "march/life";

<Itinerary title="Kapadokya" now={Date.now()} days={[
  { date: "2026-12-12", title: "Arrival", stops: [
    { time: "09:40", title: "Flight to Kayseri", kind: "flight", transfer: "1 h 10 min drive" },
    { time: "12:30", title: "Cave hotel", kind: "stay", place: "Göreme" },
  ] },
]} onPlace={(stop) => showOnMap(stop.place)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `days` | `{ date, title, stops: { time, end, title, kind, place, note, transfer }[] }[]` | — | `time` is "HH:MM" on that day or a full ISO time |
| `title` | `string` | | the trip's title |
| `now` | epoch ms · `Date` | | marks done / now / today |
| `open` | dates | today, else the first day | `bind:open` |
| `onPlace` | `(stop, day) => void` | | the place becomes a button |
| `kinds` | `{ [kind]: { icon, color } }` | flight, train, drive, stay, food, sight, event | own kinds or looks |
| `labels` | `{ stops(n), days(n), today, now, openPlace(place) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | stops wave in, the current dot pulses |
| `class` | | | |

`stopTime(day, time)` turns a stop's time into epoch ms.

## Accessibility

Days are native details / summary (Disclosure): keyboard and screen readers open them. The stops are an ordered list
(Timeline); the current stop says "Now" in words. Place buttons are named "Open Göreme on the map". Icons are
decoration; the kind is in the title you write.

## Composed of

Disclosure (days), Timeline (stops), Button (place), Badge (today, now).
