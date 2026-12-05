# MatchTimeline

What happened in a match, minute by minute. A strip across the top shows the whole match (0 – 90, or your length) with
the half-time line and a mark for every goal and card. Below it the events stand on a centre line: home events on the
start side, away events on the end side, the minute in the middle (with added time, "45'+2"). Goals carry the running
score (own goals count for the other side) and the assist; yellow, second yellow and red cards are drawn as cards;
substitutions say who went off; VAR checks and missed penalties have their own marks; notes such as "Half-time" sit in
the middle. A filter keeps all, goals or cards, newest first or oldest first; a new live event slides in.

```tsx
import { MatchTimeline } from "march/sports";

<MatchTimeline home="Aslanlar" away="Kartallar" events={[
  { minute: 12, type: "goal", side: "home", player: "Demir", detail: "Şahin" },
  { minute: 33, type: "yellow", side: "away", player: "Kaya" },
  { minute: 45, added: 2, type: "note", detail: "Half-time" },
  { minute: 61, type: "sub", side: "away", player: "Yıldız", detail: "Kaya" },
]} />
<MatchTimeline events={$live} order="asc" filter="goals" strip={false} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `events` | `{ id, minute, added, type, side, player, detail }[]` | — | `type`: goal, own-goal, penalty, missed-penalty, yellow, second-yellow, red, sub, var, chance, note |
| `home` / `away` | name · team | | crests over the two sides |
| `length` | minutes | `90` | the strip's length |
| `order` | `"desc"` · `"asc"` | `"desc"` | `bind:order` |
| `filter` | `"all"` · `"goals"` · `"cards"` | `"all"` | `bind:filter` |
| `controls` / `strip` | `boolean` | `true` | the switches, the strip |
| `labels` | `{ label, strip, filter, all, goals, cards, newest, oldest, type: { … }, assist(name), off(name) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | new events slide in |
| `class` | | | |

`runningScore(events)` gives the score after each goal.

## Accessibility

The events are an ordered list named "Match events"; every row says the minute, the player and the event in words
("Yellow card", "Goal · 2–1"), never only an icon or a colour. The strip is an image with a name; its marks have titles.
The switches are named radio groups.

## Composed of

Segmented (filter, order), Avatar (crests); animateList (march/motion) for new events.
