# CursorTrail

A playful trail that follows the pointer over an area or over the whole page: dots in the four HADİ colours, a ribbon
line, or emoji. The head chases the pointer and every piece chases the one before it, on one loop of the motion clock
that writes only transforms and stops as soon as the trail has caught up. For hero sections, a game's lobby, a
celebration page: decoration, never on screens people work in.

```tsx
import { CursorTrail } from "march/animation";

<CursorTrail kind="dots" count={14}><Hero /></CursorTrail>
<CursorTrail kind="emoji" emoji={["🎉", "✨", "🎈"]} size={22} follow={0.25}><BirthdayCard /></CursorTrail>
<CursorTrail page kind="line" />
```

## Props

| Prop | Type | Default | |
|---|---|---|---|
| `kind` | `"dots"` · `"line"` · `"emoji"` | `"dots"` | |
| `count` | `number` | `12` | pieces (2–40) |
| `colors` | `"brand"` · colour tokens | `"brand"` | dots |
| `emoji` | `string[]` | ✨ 💫 ⭐ | kind `emoji` |
| `size` | `number` | `14` | the head's size, px (pieces get smaller toward the tail) |
| `follow` | `number` | `0.35` | how fast each piece catches up (0.05 loose … 0.9 tight) |
| `page` | `boolean` | | the whole page instead of the children's area (a layer in the fx band) |
| `motion` | `boolean \| "none"` | `true` | `false`: no trail |
| `children` | node | | the area |

## Accessibility

The trail is decoration (`aria-hidden`) and never takes the pointer, so everything under it works as usual. There is
no trail for touch (there is no cursor) and none under reduced motion; "Stop all" freezes it.

## Composed of

Portal (the page-wide layer); the motion clock (`onFrame`).
