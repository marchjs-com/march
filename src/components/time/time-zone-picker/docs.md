# TimeZonePicker

Choose an IANA time zone. A Combobox over every zone Intl knows (and UTC), grouped by region; each row shows the city,
the country with its flag, the current UTC offset and the local time now, and the recent picks come first. The search
finds a city ("Tokyo"), a country ("Almanya", "Brazil"), an abbreviation ("CET", "PST", "TRT") or an offset ("+3",
"GMT+3", "-03:30"). Detect takes the device's zone. Offsets come from Intl at the `now` instant, so summer time is
always right; the zone arithmetic is TimeZoneConverter's.

```tsx
import { TimeZonePicker } from "march/time";

let $zone = "Europe/Istanbul"
<Field label="Time zone"><TimeZonePicker bind:value={$zone} /></Field>
<TimeZonePicker bind:value={$zone} zones={["Europe/Istanbul", "Europe/Berlin", "America/New_York"]} detect={false} remember={false} />
```

`zoneOptions({ zones, recent, ms, locale })` builds the rows for your own list.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `value` / `bind:value` | IANA id \| `null` | `null` | also `onChange` |
| `locale` | string | app locale | names, countries, times |
| `now` | `() => ms \| Date` | `Date.now` | the instant of offsets and local times; tests pass a fixed date |
| `hour12` | boolean | from the locale | |
| `zones` | `string[]` | every zone | only these |
| `recent` | `string[]` | the remembered ones | recent picks to start with |
| `maxRecent` | number | `4` | `0` turns recent picks off |
| `remember` | storage key · `false` | `"m.time-zone-picker"` | where recent picks are kept on this device |
| `detect` | boolean · `() => zone` | `true` | the Detect button and where it reads the zone |
| `detectIcon` | icon | map pin | |
| `flags` | boolean | `true` | country flags in the rows |
| `showNow` | boolean | `true` | offset and time at the field's end |
| `cityName` | `(zone) => string` | the translated city | |
| `renderZone` | `(option) => node` | city · country · offset · time | a row |
| `placeholder` | string | "Search a city, country or UTC offset" | |
| `labels` | `{ placeholder, detect, recent, other, noResults }` | translated | every text |
| `onPick` | `(zone) => void` | — | a zone was chosen |
| `name`, `id`, `disabled`, `readonly`, `required`, `invalid`, `aria-label`, `class` | | | the props every control takes |

## Accessibility

The WAI-ARIA combobox of Combobox: focus stays in the field, arrows move through the options (announced with
`aria-activedescendant`), Enter picks, Escape closes; each option's name is its city, country, offset and time. The
offset at the field's end is decoration (`aria-hidden`); the Detect button is named "Use my time zone".

## Composed of

Combobox (the search and the list) and IconButton (Detect). Zone math: `../time-zone-converter/tz.ts`; countries and
abbreviations: `./zone-search.ts`, loaded the first time the picker is used.
