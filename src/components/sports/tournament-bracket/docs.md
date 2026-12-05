# TournamentBracket

A knockout bracket. Rounds stand as columns from the first round to the final; each match is a card with the two teams
(crest, name, score), the winner in bold and the loser faded, a live match marked; lines join every pair to the match
it feeds. Pointing at (or focusing) a team lights its road through the rounds; pressing a match calls `onMatch`.
`bracketFrom(teams)` builds the empty rounds of a single elimination with standard seeding, giving byes to the top
seeds when the count is not a power of two. When a slot gets its team, it pops in. Cups, school tournaments, esports
nights, office table tennis.

```tsx
import { TournamentBracket, bracketFrom } from "march/sports";

<TournamentBracket rounds={bracketFrom(["Aslanlar", "Kartallar", "Kanaryalar", "Fırtına"])} />
<TournamentBracket rounds={$rounds} bind:highlight={$team} onMatch={(m) => openMatch(m.id)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `rounds` | `{ name?, matches: { id, a: { team, score }, b: { team, score }, winner, status, time }[] }[]` | — | `team` is a name or `{ id, name, short, color, logo }` |
| `onMatch` | `(match, round) => void` | | |
| `highlight` | team id | | the lit road; `bind:highlight` |
| `labels` | `{ label, live, tbd, bye, final, semi, quarter, roundOf(n), match(a, b) }` | translated | round names and every text |
| `motion` | `boolean \| "none"` | `true` | a new slot pops in, live pulses |
| `class` | | | |

Also exported: `bracketFrom(teams)`, `matchWinner(match)`, `teamOf`, `shortName`.

## Accessibility

The bracket is a named group; each round is a region named by its title ("Semi-finals"). Every match is a button named
"Aslanlar against Kartallar"; scores and "Live" are text. The road highlight follows focus as well as the pointer. On
a narrow screen the bracket scrolls sideways and keeps its shape.

## Composed of

Avatar (crests), Badge (live).
