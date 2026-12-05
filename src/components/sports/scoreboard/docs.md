# Scoreboard

A match as a broadcast shows it. Both crests and names at the ends; the score big in the middle, its digits rolling
when a goal comes in (CountRoll) while the side that scored flashes; under it the clock (the minute with added time,
or a running clock from the kick-off on the shared second beat), the period and a pulsing "Live". The scorers sit under
each side and optional stat bars (possession, shots…) grow from the middle. `size="sm"` makes it a one-line ticker.
Short names replace long ones on a narrow screen.

```tsx
import { Scoreboard } from "march/sports";

<Scoreboard home="Aslanlar" away="Kartallar" score={[2, 1]} minute={67} status="live" period="2nd half"
  scorers={[{ side: "home", player: "Demir", minute: 12 }, { side: "away", player: "Kaya", minute: 40, note: "pen." }]}
  stats={[{ label: "Possession", home: 58, away: 42, unit: "%" }, { label: "Shots", home: 11, away: 6 }]} />
<Scoreboard home={home} away={away} score={$score} start={kickoffMs} size="sm" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `home` / `away` | name · `{ id, name, short, color, logo }` | — | |
| `score` | `[home, away]` | `[0, 0]` | a higher number rolls in and flashes its side |
| `status` | `upcoming` `live` `halftime` `finished` `postponed` | `live` | |
| `minute` / `added` | `number` | | "67' +3" |
| `start` | epoch ms | | a running clock while live (instead of `minute`) |
| `period` | `string` | | "2nd half", "Q3" |
| `kickoff` | `string` | | shown before the match |
| `scorers` | `{ side, player, minute, note }[]` | | |
| `stats` | `{ label, home, away, unit }[]` | | bars grow from the middle |
| `size` | `"md"` · `"sm"` | `"md"` | |
| `labels` | `{ live, halftime, finished, upcoming, postponed, score(h, hs, a, as), stats }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | digits roll, the scoring side flashes, live pulses |
| `class` | | | |

## Accessibility

The board is a region named by its score; the score is a status ("Aslanlar 2, Kartallar 1") so a goal is announced
once. The match state is a word (Live, Half-time, Full-time). Stat values are text beside decorative bars.

## Composed of

CountRoll (score), Avatar (crests), Badge (live, state), Progress (stat bars); secondBeat (ui/clock) for the clock.
