# TimeTracker

Track the time spent on tasks and projects. The bar on top takes what you work on and the project, shows the live
elapsed time and starts / stops; the week stands below it as seven bars that grow with each day's total; the entries
follow grouped by day (Today, Yesterday, then dates) with the day's total. An entry's description, start and end are
edited in place, an entry can be added by hand, and a deleted one comes back with the toast's Undo. The data is plain
JSON (epoch ms) in `bind:entries`: the app keeps it where it wants (localStorage, a server…).

```tsx
let $entries: TimeEntry[] = load("time", [])
<TimeTracker bind:entries={$entries} onChange={(l) => save("time", l)}
  projects={[{ id: "hadi", name: "HADİ", color: "brand-orange" }, { id: "site", name: "Site", color: "brand-blue" }]} />
```

`TimeEntry` is `{ id, description, project?, start, end }` (`end: null` while it runs); `TimeProject` is
`{ id, name, color? }` (a theme colour token; default the category colours in order).

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `entries` (`bind:entries`) | `TimeEntry[]` | `[]` | the data |
| `onChange` | `(entries) => void` | | every change (start, stop, edit, add, delete, undo) |
| `projects` | `TimeProject[]` / accessor | | the project picker (ChoicePicker: segmented, chips or a search by count) and the dots |
| `project` | project id | none | the project the next entry starts with |
| `week` | boolean | true | `false` hides the week bars |
| `firstDay` | 0–6 | from the locale | first day of the week (0 = Sunday) |
| `manual` | boolean | true | `false` hides "Add entry" |
| `manualMinutes` | number | 30 | length of a manual entry (it ends now) |
| `undo` | boolean | true | delete shows an undo toast; `false` deletes at once |
| `newId` | `() => string` | time + random | id of a new entry |
| `labels` | `TimeTrackerLabels` | translated | `placeholder`, `description`, `project`, `noProject`, `start`, `stop`, `add`, `delete`, `deleted`, `undo`, `startTime`, `endTime`, `week`, `today`, `yesterday`, `empty`, `elapsed` |
| `motion` | `false` / `{ enter, bars }` | on | a new row rises in (`enter`: on, off or your `play()` frames), the week bars grow (`bars`) |
| `onStart` / `onStop` | `(entry) => void` | | tracking started / stopped |
| `onDelete` | `(entry) => void` | | an entry was deleted (before an undo) |
| `class` | class value | | |

Enter in the description field starts tracking. While an entry runs, the field and the picker edit that entry. An end
before the start means the next day (past midnight). Parts: `m-time-tracker-*` (`bar`, `elapsed`, `go`, `week`, `bars`,
`day`, `fill`, `add`, `group`, `entry`, `desc`, `from`, `to`, `spent`, `delete`).

## Accessibility

- The elapsed time is a `role="timer"` (not announced every second) named "Elapsed: 12:04". Start, stop and delete are
  announced in a polite live region.
- The week is a labelled section with a list: each day reads "Mon: 2 h 10 min". Each day group is a section named by
  its day; each entry's dot is an image named by its project; inputs carry their names (Description, Start time, End
  time) and the delete button its own.
- Undo lives in the toast (a button), and the toast waits while it has the focus or the pointer.

## Motion

On the motion engine (`play`): a new row rises in, the week bars grow to a new total (only for a visible change, not
every running second); the running entry's dot breathes (StatusDot). `motion={false}` or reduced motion: no movement.
