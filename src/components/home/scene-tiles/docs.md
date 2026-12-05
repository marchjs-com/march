# SceneTiles

One-press scenes ("Good morning", "Movie night", "Away") as tiles in a grid. Each tile is a toggle with its icon in
the scene's colour, its name and a line (how many devices it sets). Pressing a tile runs `onActivate`: a Spinner sits
on the tile until the promise settles, a failure shakes the tile and shows the reason, and once done the tile fills
with its colour from the point you pressed. One scene at a time (the default) or several with `multiple`, where pressing
an active scene turns it off.

```tsx
import { SceneTiles } from "march/home";

<SceneTiles bind:active={$scene} onActivate={(s) => hub.run(s.id)} scenes={[
  { id: "morning", name: "Good morning", icon: "sun", color: "brand-gold", detail: "4 devices" },
  { id: "movie", name: "Movie night", icon: "film", color: "brand-purple" },
  { id: "away", name: "Away", icon: "lock", color: "brand-blue" },
]} />
<SceneTiles scenes={rooms} multiple columns={2} size="sm" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `scenes` | `{ id, name, icon, color, detail, disabled }[]` | — | `color` is a theme token |
| `active` | id · ids | `null` | `bind:active` (a list with `multiple`) |
| `multiple` | `boolean` | | several on at once |
| `columns` | `number` | as many as fit | |
| `size` | `"md"` · `"sm"` | `"md"` | |
| `onActivate` | `(scene, on) => unknown \| Promise` | | a rejection leaves the state as it was |
| `labels` | `{ label, running(name), failed(name, error) }` | translated | every text |
| `motion` | `boolean \| "none"` | `true` | the fill spreads, a failure shakes |
| `class` | | | |

## Accessibility

The tiles are a named group of toggle buttons (`aria-pressed`); one is in the Tab order and the arrow keys move
between them (mirrored in RTL). A running tile is `aria-busy` with a named Spinner; a failure is written on the tile.

## Composed of

IconTile (icon), Spinner (busy).
