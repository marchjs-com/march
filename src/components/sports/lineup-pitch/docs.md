# LineupPitch

A team's lineup on the pitch. The formation ("4-3-3": outfield lines from the back) puts the goalkeeper at the back and
each line across the pitch; every player is a shirt with the number in the team's colour, the name under it, and a "C"
for the captain. Choosing another formation moves the players to their new places: they glide across the pitch. With
`editable`, pressing two players swaps them (the lineup is yours through `bind:players`). A pressed player is the
selected one. Match previews, a coach's board, fantasy teams.

```tsx
import { LineupPitch } from "march/sports";

<LineupPitch players={eleven} formation="4-3-3" color="brand-orange" />
<LineupPitch bind:players={$xi} bind:formation={$formation} editable onPlayer={(p) => showPlayer(p)} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `players` | `{ number, name, captain }[]` | a demo eleven | the goalkeeper first, then defence to attack, each line from the start side; `bind:players` |
| `formation` | `string` | `"4-3-3"` | `bind:formation` |
| `formations` | `string[]` | six common ones | `[]` hides the picker |
| `color` | theme token | `"brand-blue"` | shirts |
| `selected` | shirt number | | `bind:selected` |
| `editable` | `boolean` | | press two players to swap them |
| `onPlayer` | `(player) => void` | | |
| `labels` | `{ label, formation, captain, player(p, role), goalkeeper, defender, midfielder, forward }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | players glide to new places |
| `class` | | | |

`formationSpots(formation)` gives each place as `{ x, y, line }` (0–100 of the pitch, attack at the top).

## Accessibility

The pitch is a named group ("Lineup · 4-3-3"); every player is a button named "9 Santrfor, Forward, Captain" and is a
pressed toggle when selected. One player is in the Tab order; the arrow keys move between players (mirrored in RTL,
where the pitch mirrors too). The formation picker is a named radio group or chips.

## Composed of

Avatar (shirts), ChoicePicker (formation).
