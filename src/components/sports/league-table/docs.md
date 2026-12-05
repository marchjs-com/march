# LeagueTable

The standings. Give each team's results (played, won, drawn, lost, goals for and against) and the table sorts them:
points (3 / 1 / 0, or your own), goal difference, goals for, then the name. It shows the last five results as small W
D L marks, an arrow where a team moved since `previous`, coloured zones at the edge of the rows they cover (title,
Europe, relegation) with a legend, and a marked team. When results change, the rows glide to their new places. On a
narrow screen the detail columns fold away and rank, team, played, difference and points stay.

```tsx
import { LeagueTable } from "march/sports";

<LeagueTable rows={rows} highlight="Kartallar"
  zones={[{ from: 1, to: 1, label: "Champion", color: "brand-gold" }, { from: 17, to: 18, label: "Relegation", color: "danger" }]} />
<LeagueTable rows={$rows} previous={lastWeek} compact onTeam={(s) => openTeam(s.teamInfo.id)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `rows` | `{ team, played, won, drawn, lost, goalsFor, goalsAgainst, points?, form? }[]` | — | `team` is a name or `{ id, name, short, color, logo }`; `form` is `["W", "D", "L", …]` |
| `points` | `[win, draw, loss]` | `[3, 1, 0]` | |
| `sort` | `(a, b) => number` | points, difference, goals for, name | |
| `zones` | `{ from, to, label, color }[]` | | |
| `highlight` | team id or name | | |
| `previous` | `{ teamId: rank }` | | arrows for moves |
| `form` | `boolean` | when rows have form | |
| `compact` | `boolean` | | rank, team, played, difference, points |
| `onTeam` | `(standing) => void` | | teams become buttons |
| `labels` | column names (also the abbreviations' titles), `caption`, `up(n)`, `down(n)`, `result(r)` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | rows glide to their new rank |
| `class` | | | |

`standings(rows, points, sort, previous)` gives the sorted rows with `rank`, `points`, `diff` and `move`.

## Accessibility

A real table with a caption ("Standings"), column headers with their full names on the abbreviations, and the team as
the row header. The marked team has `aria-current`. Moves and results are said in words ("Up 2", "Win"), not only
arrows and colours.

## Composed of

Avatar (crests), Badge (zone legend); animateList (march/motion) for the moves.
