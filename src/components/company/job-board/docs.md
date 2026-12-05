# JobBoard

Open positions with filters. A search box (title, team, place, tags), filter chips for the team, the work type and
on-site / hybrid / remote — each chip counts what you would get with it — the number of positions found, then the jobs
as cards: title, team, place, badges, a "New" mark for the last days, the pay when given, tags, and Apply / Details
buttons for your own flow. Cards glide as the filters change; when nothing matches, it says so and offers to clear the
filters. A careers page, a school's internship board, a community job list.

```tsx
import { JobBoard } from "march/company";

<JobBoard jobs={jobs} onApply={(job) => openApplication(job)} onOpen={(job) => navigate(`/jobs/${job.id}`)} />
<JobBoard jobs={jobs} bind:query={$q} bind:filters={$filters} newDays={14} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `jobs` | `{ id, title, team, location, type, remote, posted, salary, summary, tags }[]` | — | `type`: full-time, part-time, contract, internship; `remote`: onsite, hybrid, remote |
| `query` | `string` | `""` | `bind:query` |
| `filters` | `{ team?, type?, remote? }` (lists) | `{}` | `bind:filters` |
| `newDays` | `number` | `7` | |
| `now` | epoch ms | now | for "New" and "Posted" |
| `onApply` / `onOpen` | `(job) => void` | | show the buttons |
| `labels` | `{ search, found(n), none, noneHint, clear, apply, details, isNew, posted(when), type: { … }, remote: { … }, teams, types, places }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | cards glide |
| `class` | | | |

## Accessibility

Each job is an article headed by its title; the count is a status, so a filter change is announced once. The chips
are FilterChipBar toggle buttons with their counts; the search box is labelled. The empty state says what to do next.

## Composed of

SearchBox, FilterChipBar (filters), Badge (New, type, place), Button (apply, details, clear), Empty (nothing found).
