# BentoGrid

A grid of tiles of different sizes — 1×1, 2×1, 1×2, 2×2 or any span — packed densely: smaller tiles fill the holes
big ones leave, and the grid has as many columns as its width holds (`minWidth`, or a fixed `columns`). A span wider
than the grid is narrowed to it, so a phone gets one column without any extra code.

Each tile is a Card: an optional `media` layer that fills the tile behind its text (with a scrim for contrast), an
`icon`, a `title`, a `sub` line and a `body`, or your own `render`. A tile with `href` or `onClick` is one big link or
button (its title's hit area covers the tile). `color` tints it with a theme token.

When the grid is first seen the tiles rise in one after another; under the pointer they lift (or tilt in 3D toward
it). In **edit mode** tiles are reordered by drag (touch: after a long press) or keyboard (Space lifts, the arrows move,
Space drops: `march/behaviors/sortable`, axis "grid") and resized by the handle in their corner (drag by whole cells,
or the arrow keys on it) or Shift + arrow keys on the tile. `onChange(tiles)` gets the new layout; without it the grid
keeps the change itself.

```tsx
import { BentoGrid } from "march/workspace";

let $tiles = [
  { id: "sales", span: "2x2", title: "Satışlar", sub: "Bu ay", body: <Sparkline data={sales} />, color: "brand-orange" },
  { id: "users", title: "Kullanıcılar", body: "12.400", icon: "lucide:users" },
  { id: "story", span: "2x1", title: "Yeni sezon", media: <Picture src="/sezon.jpg" alt="" />, href: "/sezon" },
]
let $edit = false
<BentoGrid tiles={$tiles} editable={$edit} onChange={(t) => $tiles = t} />
```

Helpers: `parseSpan(span)`, `bentoColumns(width, min, gap)`.

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `tiles` | `BentoTile[]` | | `{ id, span, title, sub, body, media, icon, color, href, onClick }` |
| `render` | `(tile, index) => node` | | your own tile content (inside its card) |
| `columns` | `number` · `"auto"` | `"auto"` | column count |
| `minWidth` | `number` | `180` | narrowest column with `"auto"` |
| `rowHeight`, `gap` | `number` | `150`, `12` | px |
| `dense` | `boolean` | `true` | fill holes with later tiles; `false` keeps the order strictly |
| `editable` | `boolean` / accessor | `false` | reorder and resize |
| `maxSpan` | `{ cols, rows }` | `4 × 3` | largest size in edit mode |
| `onChange` | `(tiles) => void` | | the new order and sizes |
| `reveal` | `rise` · `fade` · `pop` · `none` · `false` · `(el, i) => playback` | `rise` | entrance when first seen |
| `stagger` | `number` | `60` | ms between two tiles' entrances |
| `hover` | `lift` · `tilt` · `none` · `false` · `(el) => cleanup` | `lift` | under the pointer |
| `motion` | `boolean` | `true` | `false`: nothing moves |
| `resizeIcon` | icon | maximize | the resize handle's icon |
| `labels` | `{ grid, resize(title), size(cols, rows), hint }` | translated | every text |
| `class` | | | |

## Accessibility

The grid is a group named "Tiles" (`labels.grid`); each tile is an `article` with its title as its heading, so a
screen reader can move from tile to tile. Link and button tiles are real links and buttons. In edit mode every tile is
focusable and described ("Space and the arrow keys move this tile; Shift and the arrow keys resize it."); a keyboard
move is announced with the new position, a size change with the new size ("2 columns × 1 rows") in a polite live
region. The resize handle is a named button ("Resize Sales") that takes the arrow keys; in right-to-left layouts the
arrows and the handle's drag are mirrored. Media is decorative (`aria-hidden`); give the tile a title. With reduced
motion or `motion={false}` there is no entrance, no lift and no glide.

## Composed of

Card (each tile), IconButton (resize handle); march/behaviors/sortable (reorder), the drag behavior (resize), the
motion engine (entrance, glide; tilt from march/motion, loaded only when asked for).
