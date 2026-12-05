# TeamGrid

The people behind a company. Team chips with their counts (and a search from nine people) on top, then a grid of
cards: a photo or initials, the name, the role, the team and the city. Pressing a card opens it in place — it spans the
row and shows the bio, skills, an e-mail button and links — and Escape closes it. The cards glide as the filter
changes. An about page, a school's staff page, a community's organisers.

```tsx
import { TeamGrid } from "march/company";

<TeamGrid members={people} />
<TeamGrid members={people} bind:team={$team} bind:open={$person} columns={4} onContact={(m) => openMessage(m)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `members` | `{ id, name, role, team, city, photo, bio, email, links: { label, href }[], skills }[]` | — | |
| `team` | `string` | `""` (everyone) | `bind:team` |
| `query` | `string` | `""` | `bind:query` |
| `open` | member id | | `bind:open` |
| `search` | `boolean` | from 9 people | |
| `columns` | `number` | as many as fit | |
| `onContact` | `(member) => void` | | the e-mail button calls it instead of `mailto:` |
| `labels` | `{ all, teams, search, open(name), email, count(n), none }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | cards glide, details fade in |
| `class` | | | |

## Accessibility

Each card's face is a button named with the name and role, with `aria-expanded`; Escape closes an open card. The team
chips are a named group of toggles; the number of people shown is announced as a status. Links are real links.

## Composed of

Avatar (photo), Chip (teams), SearchBox (search), Button (e-mail, links), Badge (skills).
