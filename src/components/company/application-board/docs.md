# ApplicationBoard

The hiring pipeline on a Kanban. Columns are the stages — applied, screening, interview, offer, hired, not moving on,
or your own list — each counting its cards. A candidate card shows an Avatar, the name, the position, a star rating,
how many days the card has waited in its stage (in red after two weeks) and tags. Drag a card (or press Alt + arrow) to
move it to another stage: that writes `bind:candidates` (with a new `since`) and calls `onMove`, your hook to save it
or send a mail. A search and a position filter narrow the board.

```tsx
import { ApplicationBoard } from "march/company";

<ApplicationBoard bind:candidates={$people} onMove={(c, from, to) => api.move(c.id, to)} onOpen={(c) => openProfile(c.id)} />
<ApplicationBoard candidates={people} stages={[{ id: "new", title: "New" }, { id: "call", title: "Call" }, { id: "done", title: "Done" }]} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `candidates` | `{ id, name, position, stage, rating, since, tags, photo }[]` | — | `bind:candidates` |
| `stages` | `{ id, title, color }[]` | six hiring stages | `hiringStages()` |
| `query` | `string` | `""` | `bind:query` |
| `position` | `string` | `""` (all) | `bind:position` |
| `now` | epoch ms | now | for days in stage |
| `onMove` | `(candidate, from, to) => void` | | |
| `onOpen` | `(candidate) => void` | | the name becomes a button |
| `labels` | `{ search, allPositions, position, days(n), rating(n), stages: { id: title } }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | cards come in |
| `class` | | | |

## Accessibility

Kanban gives the board its keyboard model (Alt + ← / → moves the focused card) and announces moves. Ratings are read
only and named "Rated 4 of 5"; days in stage are text. The search is labelled; the position filter is a named choice.

## Composed of

Kanban (the board), Avatar, Rating, Badge (cards), SearchBox, ChoicePicker (filters).
