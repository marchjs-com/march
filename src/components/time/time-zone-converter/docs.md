# TimeZoneConverter

Several time zones on one shared 24-hour ruler, all aligned to one instant: the ruler is the home zone's day, and a
time cursor runs across every row. Drag it on any ruler, or focus its handle and use the arrow keys; every row shows
its local time, its offset, the difference to the home zone and "+1 day" / "−1 day" when its date is another one.
Night is shaded, working hours are a band, local midnight is marked with the new date. Zones are added with a search
over every zone Intl knows (by city, the zone's own name or region), removed and reordered by drag or the arrows.
Everything comes from Intl: summer time is always right and there is no time zone table to ship.

```tsx
let $at = Date.now()
let $zones = ["Europe/Istanbul", "Europe/London", "America/New_York", "Asia/Tokyo"]
<TimeZoneConverter bind:instant={$at} bind:zones={$zones} home="Europe/Istanbul" />
<TimeZoneConverter instant={meeting.start} zones={team.zones} editable={false} workHours={[10, 19]} step={30} />
```

The pure helpers are exported too: `wallTime(zone, ms)`, `zoneOffset(zone, ms)` (minutes, DST aware),
`zoneMidnight(zone, ms)`, `zoneDate`, `isZone`, `allZones()`, `cityOf`, `formatOffset(min)` ("UTC+5:30"), `isDst`.

## Props

| Prop | |
|---|---|
| `instant` / `bind:instant` | The instant shown: epoch ms, a Date or an ISO text (default now). Written back as epoch ms. |
| `onChange` | Called with the new instant (ms) on every cursor move. |
| `zones` / `bind:zones` | IANA zone ids in order (default: home, London, New York, Tokyo). Unknown ids are skipped. |
| `onZonesChange` | Called with the new list after an add, remove or move. |
| `home` | The reference zone: the ruler is its day; differences and "+1 day" are against it. Default "Europe/Istanbul". |
| `workHours` | Working hours `[from, to)` in each zone's local hours, a band (default `[9, 18]`); `false` hides it. |
| `dayHours` | Daylight hours `[from, to)`; the rest is shaded as night (default `[7, 19]`); `false`: no shading. |
| `step` | Minutes one arrow key or drag step moves (default 15). Shift+arrow: an hour, PageUp / PageDown: 6 hours. |
| `hour12` | 12-hour clock (default: from the locale). |
| `locale` | Locale of times, dates and names (default: the app locale). |
| `editable` | Add, remove and reorder zones (default true). `false`: a read-only board. |
| `nav` | The day bar (previous day · now · next day, with the home date). `false` hides it. |
| `cityName` | `(zone) => name`: your own names (default: the city of the id, translated where March knows it). |
| `labels` | `{ group, add, cursor, home, dst, now, previousDay, nextDay, dayShift(days), difference(minutes) }`. |
| `motion` | `false` / "none" off, or `{ glide, easing, enter, exit, duration }` (see Motion). |
| `color` | Theme colour token of the cursor and the working-hours band (default: the accent). |
| `class` | Extra classes on the root. |

Class hooks: `m-tzc`, `m-tzc-nav`, `m-tzc-scale`, `m-tzc-handle`, `m-tzc-rows`, `m-tzc-row` (`is-home`, `is-night`),
`m-tzc-city`, `m-tzc-time`, `m-tzc-date`, `m-tzc-offset`, `m-tzc-diff`, `m-tzc-shift`, `m-tzc-dst`, `m-tzc-track`,
`m-tzc-hour` (`is-night`, `is-work`, `is-midnight`), `m-tzc-mark`, `m-tzc-tools`, `m-tzc-add`.

## Accessibility

- The whole control is a named group; the rows are a list. The cursor's handle is a `slider` with the home zone's
  time and date as `aria-valuetext`; arrows move it by `step` (mirrored in right-to-left), Shift+arrows and ↑ ↓ by an
  hour, PageUp / PageDown by six hours, Home / End to the ends of the day.
- The rulers are pictures of what the rows already say in text (`aria-hidden`); the local time, offset, difference
  and day change are text in each row.
- Each row's tools are RowTools: move up, move down and remove are buttons with names; the grip is for pointers.
- The search is a Combobox: type a city, a country's time name ("Türkiye") or a region.

## Motion

On the motion engine and the reduced-motion preference: the cursor's handle and the marks on every ruler glide to a
new time after a key, a button or a value from outside (`glide` ms, `easing`); while you drag they follow the pointer.
Added rows come in (`enter`), removed ones leave (`exit`) and rows that change place glide there (`duration`)
through `animateList`. `motion={false}` turns everything off; reduced motion jumps to the end.
