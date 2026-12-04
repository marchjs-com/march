# RecurrenceEditor

Edit how something repeats, as an RRULE (RFC 5545): presets (every day, every weekday, weekly on the start's
weekday, monthly on its n-th weekday, yearly), a custom part (every N days / weeks / months / years, weekday chips,
the day of the month or the n-th / last weekday), the end (never, after N times, on a date), the rule as a sentence
in the locale ("Her 2 haftada bir Salı ve Perşembe, 10 kez") and the next dates. The value is the RRULE string.

```tsx
let $rule = "FREQ=WEEKLY;BYDAY=TU,TH;COUNT=10"
<RecurrenceEditor bind:value={$rule} dtstart="2026-03-10T19:00" />
<RecurrenceEditor bind:value={$rule} presets={["weekly", "monthly", { value: "FREQ=WEEKLY;BYDAY=SA,SU", label: "Hafta sonları" }]} previewCount={4} />
```

The rule logic is pure and exported (no DOM):

```ts
parseRRule("FREQ=MONTHLY;BYDAY=-1FR")            // { freq: "MONTHLY", byDay: [{ day: "FR", n: -1 }] }
formatRRule({ freq: "WEEKLY", interval: 2, byDay: [{ day: "TU" }] })  // "FREQ=WEEKLY;INTERVAL=2;BYDAY=TU"
expandRRule("FREQ=MONTHLY;BYMONTHDAY=-1", "2028-01-15", { from, to, limit: 3 })  // ["2028-01-31", "2028-02-29", "2028-03-31"]
describeRRule("FREQ=MONTHLY;BYDAY=2TU", "tr")    // "Her ayın 2. Salı günü"
```

Supported: FREQ DAILY / WEEKLY / MONTHLY / YEARLY, INTERVAL, BYDAY (ordinals 2TU, -1FR inside the month, or the year
for YEARLY without BYMONTH), BYMONTHDAY (negative from the end; a 31st skips shorter months), BYMONTH, COUNT, UNTIL
(date or UTC date-time), WKST. Other parts are kept and written back but not expanded. Dates are floating (the start's
time of day on every date, no time zone shift). The start counts only when it matches the rule; COUNT counts from it.
Sentences are written in Turkish and English (other locales get English; `describe` writes your own).

## Props

| Prop | |
|---|---|
| `value` / `bind:value` | The RRULE string ("RRULE:" prefix allowed when read). A rule that cannot be read is said so. |
| `onChange` | Called with the new RRULE. |
| `dtstart` | The series' first date ("2026-03-14" or "2026-03-14T19:00", default today); presets and modes come from it. |
| `locale` | Locale of the sentence and the names (default: the app locale). |
| `firstDay` | First weekday of the chips, 0 = Sunday (default: from the locale). |
| `presets` | Which presets in order ("daily", "weekdays", "weekly", "monthly", "yearly", "custom"), your own `{ value, label }`, or `false`. |
| `custom` | The custom part: `false` hides it, `true` keeps it open (default: open when the rule is not a preset or "custom" is picked). |
| `ends` | The end part: `false` hides it. |
| `sentence` | The sentence: `false` hides it. |
| `describe` | `(rule, locale, dtstart) => text`: your own sentence (also the preset and mode labels). |
| `previewCount` | How many next dates (default 6); 0 hides the preview. |
| `previewFrom` | The preview starts here (default: today or the start, whichever is later). |
| `renderOccurrence` | `(iso, index) => node`: your own date tile. |
| `labels` | `{ presets, custom, every, day, week, month, year, weekdays, monthMode, ends, never, after, onDate, times, next, none, invalid }`. |
| `motion` | `false` / "none" off, or `{ enter, exit, duration, stagger, reveal }`. |
| `color` | Theme colour token of the chips and dates (default: the accent). |
| `disabled` / `readonly` | Nothing can be changed. |
| `aria-label` / `labelledby` / `id` / `class` | As every control. |

Class hooks: `m-rrule`, `m-rrule-presets`, `m-rrule-custom`, `m-rrule-interval`, `m-rrule-freq`, `m-rrule-days`,
`m-rrule-mode`, `m-rrule-ends`, `m-rrule-end`, `m-rrule-count`, `m-rrule-until`, `m-rrule-sentence` (`is-invalid`),
`m-rrule-preview`, `m-rrule-list`, `m-rrule-date` (`data-date`), `m-rrule-none`.

## Accessibility

- A named group of labelled controls: presets and month modes are radio groups, the frequency and the end are
  Segmented radios, the weekdays a checkbox group (each with the full weekday name as its title), numbers are number
  fields and the end date a DatePicker; all keyboard as those controls are.
- The sentence is a polite live region: a change of the rule is read out. The next dates are a list; each date has
  its full spoken form (`aria-label`).

## Motion

On the motion engine and the reduced-motion preference: a section that opens (the custom part, weekdays, the count
or the date) and the sentence when it changes rise in (`reveal`, or your own `(el) => void`); the next dates come in
(`enter`, `stagger`), leave (`exit`) and glide to their new place (`duration`) through `animateList`.
`motion={false}` turns everything off.
