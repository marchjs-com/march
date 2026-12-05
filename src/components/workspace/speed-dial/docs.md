# SpeedDial

A floating action button that fans out a few related actions — up, down, toward the inline start or end, or on an
arc around it — each with its label. The actions come out one after another and go back in reverse, the + turns into
×, and an optional scrim dims the page. Put it in the flow or pin it to a screen corner.

```tsx
import { SpeedDial } from "march/workspace";

<SpeedDial placement="bottom-end" scrim actions={[
  { id: "photo", label: "Fotoğraf", icon: "lucide:camera", onSelect: takePhoto },
  { id: "note", label: "Not", icon: "lucide:sticky-note", onSelect: newNote },
  { id: "event", label: "Etkinlik", icon: "lucide:calendar-plus", onSelect: newEvent },
]} />
<SpeedDial direction="radial" radius={96} arc={120} actions={tools} />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `actions` | `{ id, label, icon, onSelect, href, disabled, danger }[]` | | the actions (3–6 read best) |
| `open` / `bind:open`, `onOpenChange` | `boolean`, `(open) => void` | `false` | |
| `direction` | `up` · `down` · `start` · `end` · `radial` | `up` | where the actions go (start / end mirror in RTL) |
| `radius`, `arc` | px, degrees | `84`, `90` | radial: distance and span; the arc faces away from the corner |
| `placement` | `inline` · `bottom-end` · `bottom-start` · `top-end` · `top-start` | `inline` | in the flow or pinned to a corner |
| `showLabels` | `true` · `"hover"` · `false` | `true` | labels beside the actions (names stay for screen readers) |
| `scrim` | `boolean` | `false` | dim the page while open; a press on it closes |
| `hover` | `boolean` | `false` | a mouse opens it on hover |
| `closeOnSelect` | `boolean` | `true` | close after a pick |
| `icon`, `openIcon` | icon | + (turns 45°) | the button's icons |
| `label` | `string` | "Actions" | the button's and the menu's name |
| `size` | `md` · `lg` | `lg` | the button |
| `motion` | `pop` · `fade` · `none` · `false` · `(el, index, open) => playback` | `pop` | how actions appear |
| `stagger` | ms | `35` | between two actions |
| `class` | | | |

`arcPoint(i, n, radius, span, start)` gives the offset of action `i` of `n` on an arc (for your own layouts).

## Accessibility

The button has `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`; its name is "Actions" (translated). The
actions are a `menu` of `menuitem` buttons named by their labels (the visible labels are hidden from readers, so
nothing is read twice). Opening moves focus to the first action; the arrow keys move between actions; Escape closes
and puts focus back on the button; Tab or a press outside closes. ArrowUp / ArrowDown on the button open it. Disabled
actions are skipped. Keep the actions also reachable elsewhere for people who never open the dial. With reduced motion
or `motion={false}` the actions appear without movement.

## Composed of

IconButton (the button and each action), the dismiss and roving-focus behaviors, `play` on the motion engine.
